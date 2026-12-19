// 수업내용정리: 정리본 데이터 정규화 · 마크다운 내보내기 · 편집용 텍스트 변환.
// 화면(DOM)에 의존하지 않으므로 node --test로 바로 검증한다.

export const SECTIONS = [
  ['grammar', '핵심 문법 및 문형', 'Key grammar & patterns'],
  ['vocabulary', '주제별 어휘 및 표현', 'Vocabulary & expressions'],
  ['examples', '실전 예문 및 회화', 'Example sentences & dialogue'],
  ['usageNotes', '표현 노트', 'Usage notes'],
];

const str = (v) => (v == null ? '' : String(v)).replace(/\r\n?/g, '\n').trim();
const list = (v) => (Array.isArray(v) ? v : []);

export function normalizeDay(d, i = 0) {
  d = d && typeof d === 'object' ? d : {};
  return {
    dayTitle: str(d.dayTitle) || `${i + 1}일 차 수업 정리`,
    grammar: list(d.grammar).map((g) => ({ title: str(g?.title), explanation: str(g?.explanation) }))
      .filter((g) => g.title || g.explanation),
    vocabulary: list(d.vocabulary).map((v) => ({
      category: str(v?.category), korean: str(v?.korean), meaning: str(v?.meaning), extra: str(v?.extra),
    })).filter((v) => v.korean || v.meaning),
    examples: list(d.examples).map((e) => ({ topic: str(e?.topic), lines: list(e?.lines).map(str).filter(Boolean) }))
      .filter((e) => e.topic || e.lines.length),
    usageNotes: list(d.usageNotes).map((n) => ({ label: str(n?.label), detail: str(n?.detail) }))
      .filter((n) => n.label || n.detail),
  };
}

/** Gemini 응답이나 저장된 값을 화면이 깨지지 않는 고정 구조로 맞춘다. */
export function normalizeDays(value) {
  const days = Array.isArray(value) ? value : list(value?.days);
  return days.map(normalizeDay);
}

export const countItems = (day) => SECTIONS.map(([key]) => day[key].length);

// ── 마크다운 ────────────────────────────────────────────────────
const cell = (s) => str(s).replace(/\|/g, '\\|').replace(/\n/g, '<br>') || ' ';
const indent = (s) => str(s).replace(/\n/g, '\n  ');

export function toMarkdown({ title, sources = [], days }) {
  const out = [`# ${str(title) || '수업내용정리'}`];
  if (sources.length) out.push('', `> 원고 Source: ${sources.map(str).join(', ')}`);
  normalizeDays(days).forEach((day) => {
    out.push('', `## ${day.dayTitle}`);
    SECTIONS.forEach(([key, ko, en], n) => {
      out.push('', `### ${n + 1}. ${ko} (${en})`, '');
      const items = day[key];
      if (!items.length) { out.push('- (없음 · None)'); return; }
      if (key === 'grammar') items.forEach((g) => out.push(`- **${g.title}**${g.explanation ? `: ${indent(g.explanation)}` : ''}`));
      if (key === 'usageNotes') items.forEach((g) => out.push(`- **${g.label}**${g.detail ? `: ${indent(g.detail)}` : ''}`));
      if (key === 'vocabulary') {
        out.push('| 주제 | 한국어 | 뜻 | 참고 |', '| --- | --- | --- | --- |');
        items.forEach((v) => out.push(`| ${cell(v.category)} | ${cell(v.korean)} | ${cell(v.meaning)} | ${cell(v.extra)} |`));
      }
      if (key === 'examples') {
        items.forEach((e, k) => {
          if (k) out.push('');
          if (e.topic) out.push(`**${e.topic}**`);
          e.lines.forEach((line) => out.push(`- ${line}`));
        });
      }
    });
  });
  return out.join('\n') + '\n';
}

// ── 편집용 텍스트 ────────────────────────────────────────────────
// 문법·예문·표현 노트: 항목마다 빈 줄로 나눈다. 첫 줄이 제목(주제), 다음 줄부터 설명(문장).
// 어휘: 한 줄에 하나, `주제 | 한국어 | 뜻 | 참고`.
const oneLine = (s) => str(s).replace(/\s*\n\s*/g, ' ');
const noBlank = (s) => str(s).replace(/\n\s*\n+/g, '\n');
const blocks = (text) => str(text).split(/\n\s*\n/).map((b) => b.split('\n').map((l) => l.trim()).filter(Boolean)).filter((b) => b.length);

export function sectionToText(key, items = []) {
  if (key === 'vocabulary') {
    return items.map((v) => [v.category, v.korean, v.meaning, v.extra]
      .map((x) => oneLine(x).replace(/\|/g, '/')).join(' | ').replace(/( \| )+$/, '')).join('\n');
  }
  const [a, b] = key === 'grammar' ? ['title', 'explanation'] : key === 'usageNotes' ? ['label', 'detail'] : ['topic', 'lines'];
  return items.map((it) => {
    const body = key === 'examples' ? it.lines.map(oneLine).join('\n') : noBlank(it[b]);
    return [oneLine(it[a]) || (key === 'examples' ? '-' : ''), body].filter((x, k) => k === 0 || x).join('\n');
  }).join('\n\n');
}

export function textToSection(key, text) {
  if (key === 'vocabulary') {
    return str(text).split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
      const p = line.split('|').map((x) => x.trim());
      if (p.length === 1) return { category: '', korean: p[0], meaning: '', extra: '' };
      if (p.length === 2) return { category: '', korean: p[0], meaning: p[1], extra: '' };
      return { category: p[0], korean: p[1], meaning: p[2], extra: p.slice(3).join(' | ') };
    }).filter((v) => v.korean || v.meaning);
  }
  return blocks(text).map(([head, ...rest]) => {
    if (key === 'examples') return { topic: head === '-' ? '' : head, lines: rest };
    const body = rest.join('\n');
    return key === 'grammar' ? { title: head, explanation: body } : { label: head, detail: body };
  });
}
