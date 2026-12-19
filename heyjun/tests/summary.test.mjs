// node --test heyjun/tests/summary.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { normalizeDays, toMarkdown, sectionToText, textToSection } from '../js/summary-format.js';
import { decodeText, docxText, docxXmlToText, buildBatches, sortSources, sourceKind } from '../js/lesson-sources.js';
import { summarizeLessonsWithGemini, endpointFor, RESPONSE_SCHEMA } from '../js/gemini-summary.js';

const sample = {
  dayTitle: '1일 차 수업 정리',
  grammar: [{ title: '동사의 시제 변화 (주다 to give)', explanation: '현재: 줘요(주어요)\n과거: 줬어요\n미래: 줄 거예요' }],
  vocabulary: [
    { category: '감정·상태', korean: '졸려요', meaning: 'sleepy', extra: '과거형: 졸렸어요 (was sleepy)' },
    { category: '감정·상태', korean: '슬퍼요', meaning: 'sad' },
  ],
  examples: [{ topic: '일상 루틴', lines: ['Q: 오늘 몇 시에 일어났어요?', 'A: 9시에 일어났어요.'] }],
  usageNotes: [{ label: '자주 틀리는 문장 교정', detail: '저는 꽃을 사요 좋아해요. (X) → 저는 꽃을 사기(를) 좋아해요. (O)' }],
};

test('normalizeDays fills missing fields and drops empty items', () => {
  const [day] = normalizeDays({ days: [{ grammar: [{ title: ' ' }], vocabulary: [{ korean: '가요' }], examples: null }] });
  assert.equal(day.dayTitle, '1일 차 수업 정리');
  assert.deepEqual(day.grammar, []);
  assert.deepEqual(day.vocabulary, [{ category: '', korean: '가요', meaning: '', extra: '' }]);
  assert.deepEqual(day.examples, []);
  assert.deepEqual(day.usageNotes, []);
  assert.deepEqual(normalizeDays(null), []);
});

test('edit text round-trips every section', () => {
  const [day] = normalizeDays([sample]);
  for (const key of ['grammar', 'vocabulary', 'examples', 'usageNotes']) {
    assert.deepEqual(textToSection(key, sectionToText(key, day[key])), day[key], key);
  }
  assert.equal(sectionToText('vocabulary', day.vocabulary).split('\n')[1], '감정·상태 | 슬퍼요 | sad');
  assert.deepEqual(textToSection('vocabulary', '가요 | to go\n\n주제 | 먹어요 | eat | 과거 | 먹었어요'), [
    { category: '', korean: '가요', meaning: 'to go', extra: '' },
    { category: '주제', korean: '먹어요', meaning: 'eat', extra: '과거 | 먹었어요' },
  ]);
});

test('markdown has the four sections and an escaped vocabulary table', () => {
  const md = toMarkdown({ title: '테스트', sources: ['a.txt'], days: [{ ...sample, vocabulary: [{ category: 'A|B', korean: '가', meaning: 'x' }] }] });
  assert.match(md, /^# 테스트\n\n> 원고 Source: a\.txt/);
  for (const h of ['### 1. 핵심 문법 및 문형', '### 2. 주제별 어휘 및 표현', '### 3. 실전 예문 및 회화', '### 4. 표현 노트']) assert.ok(md.includes(h), h);
  assert.ok(md.includes('| A\\|B | 가 | x |   |'));
  assert.ok(md.includes('- **동사의 시제 변화 (주다 to give)**: 현재: 줘요(주어요)\n  과거: 줬어요'));
  assert.ok(md.includes('**일상 루틴**\n- Q: 오늘 몇 시에 일어났어요?'));
});

test('text files decode as UTF-8, or EUC-KR from old Windows editors', () => {
  assert.equal(decodeText(new TextEncoder().encode('\uFEFF안녕\r\n하세요')), '안녕\n하세요');
  assert.equal(decodeText(new Uint8Array([0xbe, 0xc8, 0xb3, 0xe7])), '안녕');
  assert.equal(sourceKind('Day 1.MD'), 'text');
  assert.equal(sourceKind('a.hwp'), null);
});

function zip(files) {
  const locals = [], centrals = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const nameBuf = Buffer.from(name), data = deflateRawSync(Buffer.from(text));
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt32LE(data.length, 18);
    local.writeUInt16LE(nameBuf.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(8, 10); central.writeUInt32LE(data.length, 20);
    central.writeUInt16LE(nameBuf.length, 28); central.writeUInt32LE(offset, 42);
    locals.push(local, nameBuf, data); centrals.push(central, nameBuf);
    offset += 30 + nameBuf.length + data.length;
  }
  const cd = Buffer.concat(centrals), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

test('docx text comes out paragraph by paragraph', async () => {
  const xml = '<?xml version="1.0"?><w:document><w:body>'
    + '<w:p><w:pPr><w:tabs><w:tab w:val="left" w:pos="720"/></w:tabs></w:pPr><w:r><w:t>1일 차</w:t></w:r></w:p>'
    + '<w:p/><w:p><w:r><w:t xml:space="preserve">졸려요 </w:t></w:r><w:r><w:tab/><w:t>sleepy &amp; tired</w:t></w:r></w:p>'
    + '<w:p><w:r><w:t>Q: 몇 시?</w:t><w:br/><w:t>A: 9시.</w:t></w:r></w:p></w:body></w:document>';
  assert.equal(docxXmlToText(xml), '1일 차\n\n졸려요 \tsleepy & tired\nQ: 몇 시?\nA: 9시.');
  const buf = zip({ '[Content_Types].xml': '<Types/>', 'word/document.xml': xml });
  assert.equal(await docxText(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)), docxXmlToText(xml));
  await assert.rejects(docxText(new Uint8Array(40).buffer), /docx/);
});

test('sources sort naturally and batch with file headers', () => {
  const files = [
    { path: '수업/10일차.txt', lastModified: 1 }, { path: '수업/2일차.txt', lastModified: 3 }, { path: '수업/1일차.txt', lastModified: 2 },
  ];
  assert.deepEqual(sortSources(files, 'name').map((f) => f.path), ['수업/1일차.txt', '수업/2일차.txt', '수업/10일차.txt']);
  assert.deepEqual(sortSources(files, 'date').map((f) => f.lastModified), [1, 2, 3]);
  const batches = buildBatches([
    { path: 'a.txt', kind: 'text', text: 'A'.repeat(50) }, { path: 'b.md', kind: 'text', text: 'B' },
    { path: 'c.pdf', kind: 'pdf', data: 'JVBERi0=' }, { path: 'd.txt', kind: 'text', text: 'D'.repeat(90) },
  ], 100);
  assert.deepEqual(batches.map((b) => b.names), [['a.txt', 'b.md'], ['c.pdf'], ['d.txt']]);
  assert.equal(batches[0].parts[0].text, `[파일: a.txt]\n${'A'.repeat(50)}\n\n---\n\n[파일: b.md]\nB\n`);
  assert.deepEqual(batches[1].parts[1], { inlineData: { mimeType: 'application/pdf', data: 'JVBERi0=' } });
});

test('Gemini call uses the header key, JSON schema, and fixed endpoint', async () => {
  let seen;
  const fetchImpl = async (url, init) => {
    seen = { url, init, body: JSON.parse(init.body) };
    return new Response(JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ days: [sample] }) }] } }] }));
  };
  const out = await summarizeLessonsWithGemini('원고', { apiKey: 'test-key', model: 'gemini-3.5-flash-lite', fetchImpl });
  assert.equal(out.days[0].dayTitle, '1일 차 수업 정리');
  assert.equal(seen.url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
  assert.equal(seen.init.headers['x-goog-api-key'], 'test-key');
  assert.ok(!seen.url.includes('key='));
  assert.equal(seen.body.generationConfig.responseMimeType, 'application/json');
  assert.deepEqual(seen.body.generationConfig.responseSchema, RESPONSE_SCHEMA);
  assert.deepEqual(seen.body.contents, [{ role: 'user', parts: [{ text: '원고' }] }]);
  assert.equal(endpointFor('models/gemini-3.8-flash'), 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent');

  await summarizeLessonsWithGemini([{ text: 'x' }], { proxyUrl: 'https://p.example/fn', proxyHeaders: { Authorization: 'Bearer t' }, model: 'm', fetchImpl });
  assert.equal(seen.url, 'https://p.example/fn');
  assert.equal(seen.init.headers.Authorization, 'Bearer t');
  assert.equal(seen.init.headers['x-goog-api-key'], undefined);
  assert.equal(seen.body.model, 'm');
  assert.ok(seen.body.request.systemInstruction.parts[0].text.includes('grammar'));
});

test('Gemini errors become readable messages', async () => {
  await assert.rejects(summarizeLessonsWithGemini('x', {}), /API 키가 설정되지/);
  const reply = (status, body) => async () => new Response(JSON.stringify(body), { status });
  await assert.rejects(summarizeLessonsWithGemini('x', { apiKey: 'k', fetchImpl: reply(400, { error: { message: 'API key not valid. Please pass a valid API key.' } }) }),
    (e) => e.status === 400 && /키가 올바르지 않/.test(e.message));
  await assert.rejects(summarizeLessonsWithGemini('x', { apiKey: 'k', fetchImpl: reply(404, { error: { message: 'models/x is not found' } }) }), /모델 이름/);
  await assert.rejects(summarizeLessonsWithGemini('x', { apiKey: 'k', fetchImpl: reply(200, { candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: '{"days":[' }] } }] }) }), /잘렸습니다/);
  await assert.rejects(summarizeLessonsWithGemini('x', { apiKey: 'k', fetchImpl: reply(200, { candidates: [{ content: { parts: [{ text: 'not json' }] } }] }) }), /JSON/);
});
