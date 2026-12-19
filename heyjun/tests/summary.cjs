// 수업내용정리 화면 검증(데모 저장소, Gemini 응답은 가짜로 대신한다).
// 로컬 서버: python3 -m http.server 8000 (저장소 루트) → node heyjun/tests/summary.cjs
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { deflateRawSync } = require('node:zlib');
const base = process.env.HEYJUN_BASE || 'http://localhost:8000/heyjun/';

function docx(xmlBody) {
  const files = { '[Content_Types].xml': '<Types/>', 'word/document.xml': `<w:document><w:body>${xmlBody}</w:body></w:document>` };
  const locals = [], centrals = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const n = Buffer.from(name), data = deflateRawSync(Buffer.from(text));
    const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(8, 8); l.writeUInt32LE(data.length, 18); l.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(data.length, 20); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(offset, 42);
    locals.push(l, n, data); centrals.push(c, n); offset += 30 + n.length + data.length;
  }
  const cd = Buffer.concat(centrals), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(2, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

// 원고의 [파일: 이름] 머리말마다 day 하나를 돌려주는 가짜 Gemini
function fakeDays(text) {
  const names = [...text.matchAll(/\[파일: ([^\]]+)\]/g)].map((m) => m[1]);
  return (names.length ? names : ['붙여넣은 원고']).map((name) => ({
    dayTitle: `${name} 수업 정리`,
    grammar: [{ title: '동사의 시제 변화 (주다 to give)', explanation: '현재: 줘요(주어요)\n과거: 줬어요\n미래: 줄 거예요' }],
    vocabulary: [
      { category: '감정·상태', korean: '졸려요', meaning: 'sleepy', extra: '과거형: 졸렸어요 (was sleepy)' },
      { category: '감정·상태', korean: '<img src=x onerror=alert(1)>', meaning: 'escape test' },
      { category: '방향·순서', korean: '먼저', meaning: 'first', extra: '' },
    ],
    examples: [{ topic: '일상 루틴', lines: ['Q: 오늘 몇 시에 일어났어요?', 'A: 9시에 일어났어요.'] }],
    usageNotes: [{ label: '자주 틀리는 문장 교정', detail: '저는 꽃을 사요 좋아해요. (X) → 저는 꽃을 사기(를) 좋아해요. (O)' }],
  }));
}

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'heyjun-summary-'));
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
    const p = await context.newPage();
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('dialog', (d) => d.accept());

    const calls = [];
    let failNext = 0;
    await context.route('https://generativelanguage.googleapis.com/**', async (route) => {
      const req = route.request();
      const body = req.postDataJSON();
      calls.push({ url: req.url(), key: req.headers()['x-goog-api-key'], body });
      if (failNext) { failNext--; return route.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: { message: 'Resource exhausted' } }) }); }
      const text = body.contents[0].parts.map((x) => x.text || '').join('\n');
      const days = fakeDays(text);
      return route.fulfill({ contentType: 'application/json',
        body: JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ days }) }] } }] }) });
    });

    let seq = 0;
    const go = async (route) => { await p.goto(`${base}?demo=1&qa=${++seq}#/${route}`); await p.waitForSelector('#app[data-ready]'); };
    const login = async (name) => { await go('login'); await p.click(`[data-demo="demo-${name}"]`); await p.waitForURL((u) => u.hash === '#/'); };
    const shot = (name, opts = {}) => p.screenshot({ path: path.join(os.tmpdir(), `heyjun-summary-${name}.png`), ...opts });
    const room = 'lessons/student-emma?cat=summary';
    const noOverflow = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `overflow at ${p.viewportSize().width}`);

    // 학생: 수업실 메뉴의 새 탭으로 들어간다.
    await login('emma');
    await go('lessons/student-emma');
    const tab = p.locator('.classroom-filters .chip', { hasText: '수업내용정리' });
    assert.match(await tab.innerText(), /Lesson Summary/);
    await tab.click();
    await p.waitForSelector('#summary-composer:not([hidden])');
    assert.equal(new URL(p.url()).hash, '#/lessons/student-emma?cat=summary');
    assert.match(await p.locator('#gemini-status').innerText(), /API 키를 입력/);
    await shot('empty', { fullPage: true });

    // 키 없이 누르면 안내 + 설정 창
    await p.click('#tab-paste');
    await p.fill('#summary-paste', '1일 차\n졸려요 sleepy');
    await p.click('#summary-start');
    await p.waitForSelector('#gemini-dialog[open]');
    assert.match(await p.locator('#composer-status').innerText(), /API 키가 없습니다/);
    assert.equal(await p.inputValue('#gemini-model'), 'gemini-3.8-flash');
    await p.fill('#gemini-key', 'test-key-123');
    await p.fill('#gemini-model', 'gemini-3.5-flash-lite');
    await p.click('#gemini-form [type=submit]');
    await p.waitForSelector('#gemini-dialog', { state: 'hidden' });
    assert.match(await p.locator('#gemini-status').innerText(), /gemini-3\.5-flash-lite/);
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('heyjun.gemini.demo-emma')).key), 'test-key-123');

    // 붙여넣기 정리 → 미리보기
    await p.click('#summary-start');
    await p.waitForSelector('#summary-draft:not([hidden]) .summary-day');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].key, 'test-key-123');
    assert.match(calls[0].url, /models\/gemini-3\.5-flash-lite:generateContent$/);
    assert.ok(!calls[0].url.includes('key='));
    assert.equal(calls[0].body.generationConfig.responseMimeType, 'application/json');
    assert.equal(await p.locator('#summary-draft .summary-day').count(), 1);
    assert.match(await p.locator('#summary-draft h2').first().innerText(), /^수업 정리 \d{4}\.\d{2}\.\d{2}$/);
    await p.click('#summary-draft [data-act=discard]');
    assert.ok(await p.isHidden('#summary-draft'));

    // 파일 여러 개(.txt · .md · .docx · 지원하지 않는 형식)
    await p.click('#tab-files');
    await p.setInputFiles('#summary-files', [
      { name: '2일차.txt', mimeType: 'text/plain', buffer: Buffer.from('2일 차 원고\n먼저 first') },
      { name: '10일차.md', mimeType: 'text/markdown', buffer: Buffer.from('# 10일 차') },
      { name: '1일차.docx', mimeType: 'application/octet-stream', buffer: docx('<w:p><w:r><w:t>1일 차 docx 원고</w:t></w:r></w:p>') },
      { name: 'memo.hwp', mimeType: 'application/octet-stream', buffer: Buffer.from('x') },
    ]);
    const names = () => p.locator('#source-list .source-name').allInnerTexts();
    assert.deepEqual((await names()).map((s) => s.replace(/^\w+\s+/, '')), ['1일차.docx', '2일차.txt', '10일차.md']);
    assert.match(await p.locator('#source-count').innerText(), /원고 3개/);
    // 폴더 업로드(하위 폴더, 숨김 파일 제외)
    // Playwright's folder upload hangs on non-ASCII folder names, so the fixture folder is ASCII.
    const dir = path.join(tmp, 'lesson-notes');
    fs.mkdirSync(path.join(dir, 'dec'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'dec', 'day3.txt'), '3일 차 원고');
    fs.writeFileSync(path.join(dir, '.DS_Store'), 'x');
    await p.click('#tab-folder');
    await p.setInputFiles('#summary-folder', dir);
    assert.deepEqual((await names()).map((s) => s.replace(/^\w+\s+/, '')), ['1일차.docx', '2일차.txt', '10일차.md', 'lesson-notes/dec/day3.txt']);
    // 끌어다 놓기
    await p.evaluate(() => {
      const dt = new DataTransfer();
      dt.items.add(new File(['드롭 원고'], '0일차.txt', { type: 'text/plain' }));
      const zone = document.querySelector('#summary-composer');
      zone.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true }));
      zone.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
    });
    await p.waitForFunction(() => document.querySelectorAll('#source-list li').length === 5);
    assert.match((await names())[0], /0일차\.txt/);
    await p.selectOption('#source-sort', 'date');
    await p.selectOption('#source-sort', 'name');
    await p.locator('#source-list li', { hasText: '10일차.md' }).locator('button').click();
    assert.equal(await p.locator('#source-list li').count(), 4);
    await shot('files', { fullPage: true });

    calls.length = 0;
    await p.fill('#summary-title', '12월 수업 모음');
    await p.click('#summary-start');
    await p.waitForSelector('#summary-draft:not([hidden]) .summary-day');
    assert.equal(calls.length, 1, 'small text files share one request');
    const sent = calls[0].body.contents[0].parts[0].text;
    assert.ok(sent.indexOf('[파일: 0일차.txt]') < sent.indexOf('[파일: 1일차.docx]'));
    assert.ok(sent.includes('1일 차 docx 원고'), 'docx text extracted');
    assert.ok(sent.includes('\n---\n'));
    const days = p.locator('#summary-draft .summary-day');
    assert.equal(await days.count(), 4);
    assert.match(await days.first().locator('summary').innerText(), /0일차\.txt 수업 정리/);
    for (const h of ['핵심 문법 및 문형', '주제별 어휘 및 표현', '실전 예문 및 회화', '표현 노트']) {
      assert.equal(await days.first().locator('h4', { hasText: h }).count(), 1, h);
    }
    assert.equal(await days.first().locator('.vocab-table tbody tr').count(), 3);
    assert.equal(await p.locator('#summary-draft img').count(), 0, 'Gemini text is escaped');
    assert.match(await days.first().locator('.vocab-table').innerText(), /<img src=x/);
    assert.equal(await days.first().locator('.mark-bad').count(), 1);
    assert.equal(await days.first().locator('.mark-ok').count(), 1);
    await shot('draft');

    // 미리보기 수정 후 저장
    await p.click('#summary-draft [data-act=toggle]');
    assert.equal(await p.locator('#summary-draft details[open]').count(), 0);
    await p.click('#summary-draft [data-act=toggle]');
    await p.click('#summary-draft [data-act=save]');
    await p.waitForURL(/&s=/);
    await p.waitForSelector('#summary-doc .summary-day');
    const savedUrl = p.url();
    await p.reload();
    await p.waitForSelector('#summary-doc .summary-day');
    assert.equal(await p.locator('#summary-doc h2').first().innerText(), '12월 수업 모음');
    assert.equal(await p.locator('#summary-doc .summary-day').count(), 4);

    // 수정
    await p.click('#summary-doc [data-act=edit]');
    await p.fill('#ed-title', '12월 수업 모음 (수정)');
    const vocab = p.locator('#ed-0-vocabulary');
    await vocab.fill(`${await vocab.inputValue()}\n신체·증상 | 아파요 | hurts | 과거형: 아팠어요`);
    await p.click('.summary-editor [data-add-day]');
    assert.equal(await p.locator('.edit-day').count(), 5);
    assert.equal(await p.inputValue('#ed-0-title'), '0일차.txt 수업 정리', 'add day keeps typed edits');
    await p.locator('.edit-day').nth(4).locator('[data-remove-day]').click();
    await p.click('.summary-editor [type=submit]');
    await p.waitForSelector('#summary-doc .summary-day');
    assert.equal(await p.locator('#summary-doc h2').first().innerText(), '12월 수업 모음 (수정)');
    assert.equal(await p.locator('#summary-doc .summary-day').first().locator('.vocab-table tbody tr').count(), 4);

    // 마크다운 복사 · 인쇄
    await p.click('#summary-doc [data-act=copy]');
    const md = await p.evaluate(() => navigator.clipboard.readText());
    assert.match(md, /^# 12월 수업 모음 \(수정\)/);
    assert.ok(md.includes('| 신체·증상 | 아파요 | hurts | 과거형: 아팠어요 |'));
    await p.evaluate(() => { document.querySelector('#summary-doc details').open = false; });
    await p.evaluate(() => { window.__printed = null; window.print = () => { window.__printed = { cls: document.body.className, closed: document.querySelectorAll('#summary-doc details:not([open])').length }; }; });
    await p.click('#summary-doc [data-act=print]');
    assert.deepEqual(await p.evaluate(() => window.__printed), { cls: 'print-summary', closed: 0 });
    await p.emulateMedia({ media: 'print' });
    await p.evaluate(() => { document.body.classList.add('print-summary'); });
    assert.ok(await p.isHidden('.site-header'));
    assert.ok(await p.isHidden('.summary-toolbar'));
    await p.pdf({ path: path.join(os.tmpdir(), 'heyjun-summary-print.pdf') }).catch(() => {});
    await p.evaluate(() => { document.body.classList.remove('print-summary'); });
    await p.emulateMedia({ media: 'screen' });

    // 목록
    await go(room);
    assert.equal(await p.locator('.summary-card').count(), 1);
    assert.ok(await p.isHidden('#summary-composer'));
    await p.click('#summary-new');
    assert.ok(await p.isVisible('#summary-composer'));

    // 오류: 요청 한도
    failNext = 1;
    await p.click('#tab-paste');
    await p.fill('#summary-paste', '원고');
    await p.click('#summary-start');
    await p.waitForSelector('#composer-status:not([hidden])');
    assert.match(await p.locator('#composer-status').innerText(), /요청 한도/);
    assert.ok(await p.isHidden('#summary-draft'));

    // 저장소를 읽지 못해도(예: 서버에 표가 아직 없음) 정리 화면은 열린다.
    await p.evaluate(async () => {
      const { store } = await import('./js/store.js');
      store.listLessonSummaries = async () => { throw new Error('relation "public.lesson_summaries" does not exist'); };
    });
    await p.evaluate(() => window.dispatchEvent(new Event('heyjun:refresh')));
    await p.waitForSelector('.lesson-summary .notice-bad');
    assert.match(await p.locator('.lesson-summary .notice-bad').innerText(), /불러오지 못했습니다/);
    assert.ok(await p.isVisible('#summary-composer'));

    // 반응형
    await go(savedUrl.split('#/')[1]);
    for (const width of [1440, 768, 390, 320]) {
      await p.setViewportSize({ width, height: 900 });
      await noOverflow();
      if (width === 390 || width === 1440) await shot(`doc-${width}`, { fullPage: true });
    }
    await go(room);
    await p.click('#summary-new');
    await noOverflow();
    await shot('composer-390', { fullPage: true });
    await p.setViewportSize({ width: 1440, height: 1000 });

    // 권한: 강사는 보고 지울 수 있고, 다른 학생·회원은 볼 수 없다.
    await login('liam');
    await go('lessons/student-liam?cat=summary');
    assert.equal(await p.locator('.summary-card').count(), 0);
    assert.equal(await p.evaluate(() => localStorage.getItem('heyjun.gemini.demo-liam')), null, 'API key is per account');
    await go(room);
    assert.match(await p.locator('h1').innerText(), /볼 수 없는/);
    assert.equal(await p.evaluate(async () => {
      const { store } = await import('./js/store.js');
      try { await store.saveLessonSummary('student-emma', { title: 'x', sources: [], days: [], model: '' }); } catch { return 'denied'; }
      return 'saved';
    }), 'denied');
    await login('member');
    await go(room);
    assert.match(await p.locator('h1').innerText(), /볼 수 없는/);
    await login('teacher');
    await go(room);
    assert.equal(await p.locator('.summary-card').count(), 1);
    await p.click('.summary-card');
    await p.waitForSelector('#summary-doc');
    await p.click('#summary-doc [data-act=delete]');
    await p.waitForURL((u) => !u.hash.includes('&s='));
    await p.waitForSelector('#app[data-ready]');
    assert.equal(await p.locator('.summary-card').count(), 0);

    assert.deepEqual(errors, []);
    console.log('PASS summary tab, key settings, paste/files/folder/drop sources, docx, sorting, Gemini request shape, preview, save, edit, markdown copy, print, errors, roles, responsive');
  } finally {
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
