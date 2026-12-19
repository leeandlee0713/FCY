// 학생 전용 수업실 › 수업내용정리 (#/lessons/<id>?cat=summary)
// 수업 원고(파일·폴더·끌어다 놓기·붙여넣기)를 Gemini로 정리해 일차별 4개 섹션 학습 노트로 저장·표시한다.
import { $, $$, bi, esc, fmtDate, fmtSize, toast } from './util.js';
import { classroomFilters } from './classroom-notes.js';
import { store } from './store.js';
import { GEMINI_MODEL, GEMINI_MODELS, GEMINI_PROXY } from './config.js';
import { summarizeLessonsWithGemini } from './gemini-summary.js';
import { ACCEPT, sourceKind, readSource, sortSources, buildBatches, filesFromDrop } from './lesson-sources.js';
import { SECTIONS, normalizeDays, countItems, toMarkdown, sectionToText, textToSection } from './summary-format.js';

// ── Gemini 설정(이 브라우저, 계정별) ──────────────────────────────
const settingsKey = () => `heyjun.gemini.${store.user?.id || 'guest'}`;
export function geminiSettings() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(settingsKey())) || {}; } catch { saved = {}; }
  return { key: String(saved.key || ''), model: String(saved.model || GEMINI_MODEL) };
}
function saveGeminiSettings(next) {
  if (!next.key && next.model === GEMINI_MODEL) localStorage.removeItem(settingsKey());
  else localStorage.setItem(settingsKey(), JSON.stringify(next));
}
const useProxy = () => GEMINI_PROXY && typeof store.functionUrl === 'function';

// ── 렌더링 ──────────────────────────────────────────────────────
const marks = (html) => html.replace(/\((X|O|x|o)\)/g, (m, k) => `<span class="mark mark-${/x/i.test(k) ? 'bad' : 'ok'}">${m}</span>`);
const text = (s) => marks(esc(s));
const exampleLine = (line) => {
  const m = String(line).match(/^([QA]|[가-힣A-Za-z][가-힣A-Za-z ]{0,11})\s*[:：]\s*(.+)$/);
  return m ? `<li class="example-line"><b class="speaker">${esc(m[1])}</b><span>${text(m[2])}</span></li>`
    : `<li class="example-line"><span>${text(line)}</span></li>`;
};
const none = `<p class="muted small summary-none">${bi('원고에 해당 내용이 없습니다.', 'Nothing in the source.')}</p>`;

function sectionBody(key, items) {
  if (!items.length) return none;
  if (key === 'grammar' || key === 'usageNotes') {
    const [a, b] = key === 'grammar' ? ['title', 'explanation'] : ['label', 'detail'];
    return `<dl class="summary-points">${items.map((it) => `<div><dt>${text(it[a])}</dt>${it[b] ? `<dd>${text(it[b])}</dd>` : ''}</div>`).join('')}</dl>`;
  }
  if (key === 'vocabulary') {
    const head = [['주제', 'Topic'], ['한국어', 'Korean'], ['뜻', 'Meaning'], ['참고', 'Notes']];
    return `<div class="vocab-wrap"><table class="vocab-table">
      <thead><tr>${head.map((h) => `<th scope="col">${bi(...h)}</th>`).join('')}</tr></thead>
      <tbody>${items.map((v, i) => `<tr${i && items[i - 1].category === v.category ? ' class="same-cat"' : ''}>
        <td class="vocab-cat" data-label="주제 Topic">${esc(v.category) || '—'}</td>
        <th scope="row" class="vocab-ko" lang="ko">${esc(v.korean)}</th>
        <td class="vocab-en" data-label="뜻 Meaning" lang="en">${esc(v.meaning)}</td>
        <td class="vocab-extra${v.extra ? '' : ' is-empty'}" data-label="참고 Notes">${text(v.extra) || '—'}</td></tr>`).join('')}</tbody>
    </table></div>`;
  }
  return items.map((e) => `<div class="example-group">${e.topic ? `<h5>${esc(e.topic)}</h5>` : ''}
    <ul class="example-lines">${e.lines.map(exampleLine).join('')}</ul></div>`).join('');
}

function dayCard(day, i) {
  const [g, v, x, n] = countItems(day);
  return `<details class="summary-day" open>
    <summary><span class="day-no" aria-hidden="true">${i + 1}</span><span class="day-title">${esc(day.dayTitle)}</span>
      <span class="day-counts">문법 ${g} · 어휘 ${v} · 예문 ${x} · 노트 ${n}</span></summary>
    <div class="day-body">${SECTIONS.map(([key, ko, en], k) => `<section class="summary-section sec-${key}">
      <h4><span class="sec-no">${k + 1}</span>${bi(ko, en)}</h4>${sectionBody(key, day[key])}</section>`).join('')}</div>
  </details>`;
}

const sourceText = (sources) => sources.length > 6
  ? `${sources.slice(0, 6).map(esc).join(', ')} 외 ${sources.length - 6}개`
  : sources.map(esc).join(', ');

function docHtml(doc, draft) {
  const meta = [draft ? bi('저장 전 미리보기', 'Preview — not saved yet') : fmtDate(doc.updated_at || doc.created_at),
    `${doc.days.length}일 차 · ${doc.days.length} days`, doc.model ? esc(doc.model) : ''].filter(Boolean).join(' · ');
  const act = (name, ko, en, cls = 'btn-secondary') => `<button type="button" class="btn ${cls} btn-sm" data-act="${name}">${bi(ko, en)}</button>`;
  return `<header class="summary-doc-head">
      <h2>${esc(doc.title)}</h2>
      <p class="meta">${meta}</p>
      ${doc.sources?.length ? `<p class="meta summary-sources">${bi('원고', 'Source')}: ${sourceText(doc.sources)}</p>` : ''}
    </header>
    ${doc.failures?.length ? `<div class="notice notice-bad no-print" role="alert"><strong>${bi('일부 원고를 정리하지 못했습니다', 'Some files failed')}</strong>
      <ul>${doc.failures.map((f) => `<li>${esc(f.names.join(', '))}: ${esc(f.message)}</li>`).join('')}</ul></div>` : ''}
    <div class="btn-row summary-toolbar no-print">
      ${draft ? act('save', '저장', 'Save', 'btn-primary') : ''}
      ${act('edit', '수정', 'Edit')}
      ${act('copy', '마크다운 복사', 'Copy Markdown')}
      ${act('print', '인쇄 · PDF', 'Print / PDF')}
      ${act('toggle', '모두 접기', 'Collapse all', 'btn-ghost')}
      ${draft ? act('discard', '버리기', 'Discard', 'btn-ghost') : act('delete', '삭제', 'Delete', 'btn-danger')}
    </div>
    <div class="summary-days">${doc.days.length ? doc.days.map(dayCard).join('')
      : `<div class="empty"><b>${bi('정리된 내용이 없습니다', 'Nothing was summarized')}</b>${bi('원고를 확인하고 다시 정리해 보세요.', 'Check the source and try again.')}</div>`}</div>`;
}

function editorHtml(doc) {
  const hints = {
    grammar: bi('항목은 빈 줄로 나눕니다. 첫 줄은 제목, 다음 줄부터 설명입니다.', 'Blank line between items. First line: title, then explanation.'),
    vocabulary: bi('한 줄에 하나: <code>주제 | 한국어 | 뜻 | 참고</code> (참고는 선택)', 'One per line: topic | Korean | meaning | notes'),
    examples: bi('주제는 빈 줄로 나눕니다. 첫 줄은 주제, 다음 줄부터 문장입니다.', 'Blank line between topics. First line: topic, then sentences.'),
    usageNotes: bi('항목은 빈 줄로 나눕니다. 첫 줄은 제목, 다음 줄부터 설명입니다.', 'Blank line between items. First line: label, then detail.'),
  };
  const day = (d, i) => `<fieldset class="edit-day card">
    <legend>${bi(`${i + 1}일 차`, `Day ${i + 1}`)}</legend>
    <div class="field"><label for="ed-${i}-title">${bi('일차 제목', 'Day title')}</label>
      <input id="ed-${i}-title" type="text" data-k="dayTitle" maxlength="200" value="${esc(d.dayTitle)}"></div>
    ${SECTIONS.map(([key, ko, en], k) => `<div class="field"><label for="ed-${i}-${key}">${k + 1}. ${bi(ko, en)}</label>
      <textarea id="ed-${i}-${key}" data-k="${key}" rows="${key === 'vocabulary' ? 8 : 6}">${esc(sectionToText(key, d[key]))}</textarea>
      <p class="hint">${hints[key]}</p></div>`).join('')}
    <div class="btn-row"><button type="button" class="btn btn-ghost btn-sm" data-remove-day>${bi('이 일차 삭제', 'Remove this day')}</button></div>
  </fieldset>`;
  return `<form class="form summary-editor" novalidate>
    <h2>${bi('정리본 수정', 'Edit summary')}</h2>
    <div class="field"><label for="ed-title">${bi('제목', 'Title')}</label><input id="ed-title" name="title" type="text" maxlength="200" required value="${esc(doc.title)}"></div>
    <div class="edit-days">${doc.days.map(day).join('')}</div>
    <div><button type="button" class="btn btn-secondary btn-sm" data-add-day>+ ${bi('일차 추가', 'Add a day')}</button></div>
    <p class="form-status" role="alert" tabindex="-1" hidden></p>
    <div class="btn-row"><button class="btn btn-primary" type="submit">${bi('저장', 'Save')}</button>
      <button class="btn btn-ghost" type="button" data-cancel>${bi('취소', 'Cancel')}</button></div>
  </form>`;
}

function readEditor(form, lenient = false) {
  const title = $('#ed-title', form).value.trim();
  if (!title && !lenient) throw new Error('제목을 입력해 주세요. Enter a title.');
  const days = $$('.edit-day', form).map((fs, i) => {
    const get = (k) => $(`[data-k="${k}"]`, fs).value;
    return { dayTitle: get('dayTitle').trim() || `${i + 1}일 차 수업 정리`,
      ...Object.fromEntries(SECTIONS.map(([key]) => [key, textToSection(key, get(key))])) };
  });
  return { title, days: normalizeDays(days) };
}

function composerHtml(open) {
  return `<section class="card summary-composer no-print" id="summary-composer" aria-labelledby="composer-title"${open ? '' : ' hidden'}>
    <div class="row-between composer-head"><h2 id="composer-title">${bi('새 수업내용정리', 'New lesson summary')}</h2>
      <button type="button" class="btn btn-secondary btn-sm" id="gemini-open">⚙ ${bi('Gemini 설정', 'Settings')}</button></div>
    <p class="notice small" id="gemini-status"></p>
    <div class="field"><label for="summary-title">${bi('정리 제목 (선택)', 'Title (optional)')}</label>
      <input id="summary-title" type="text" maxlength="200" placeholder="비워 두면 파일명으로 정합니다 · Uses the file name if empty"></div>
    <div class="chips summary-tabs" role="tablist" aria-label="원고 불러오기 방식 Source">
      <button type="button" class="chip" role="tab" id="tab-files" aria-controls="panel-files" aria-selected="true">📄 ${bi('파일', 'Files')}</button>
      <button type="button" class="chip" role="tab" id="tab-folder" aria-controls="panel-folder" aria-selected="false" tabindex="-1">📁 ${bi('폴더', 'Folder')}</button>
      <button type="button" class="chip" role="tab" id="tab-paste" aria-controls="panel-paste" aria-selected="false" tabindex="-1">📋 ${bi('붙여넣기', 'Paste')}</button>
    </div>
    <div id="panel-files" role="tabpanel" aria-labelledby="tab-files">
      <label class="dropzone" for="summary-files"><input id="summary-files" type="file" multiple accept="${ACCEPT}">
        <b>${bi('파일을 끌어다 놓거나 눌러서 고르세요', 'Drop files here or choose')}</b>
        <span>.txt · .md · .docx · .pdf — ${bi('여러 개를 한 번에 고를 수 있습니다', 'select several at once')}</span></label>
    </div>
    <div id="panel-folder" role="tabpanel" aria-labelledby="tab-folder" hidden>
      <label class="dropzone" for="summary-folder"><input id="summary-folder" type="file" webkitdirectory multiple>
        <b>${bi('폴더를 끌어다 놓거나 눌러서 고르세요', 'Drop a folder here or choose')}</b>
        <span>${bi('폴더 안(하위 폴더 포함)의 .txt · .md · .docx · .pdf를 모두 불러옵니다', 'Loads every supported file inside')}</span></label>
    </div>
    <div id="panel-paste" role="tabpanel" aria-labelledby="tab-paste" hidden>
      <label class="sr-only" for="summary-paste">수업 원고 붙여넣기 Paste lesson notes</label>
      <textarea id="summary-paste" rows="10" placeholder="수업 원고를 붙여 넣으세요. 날짜가 여러 개면 --- 줄로 나눕니다.&#10;Paste lesson notes. Separate days with a --- line."></textarea>
    </div>
    <div id="source-box" hidden>
      <div class="row-between source-head"><strong id="source-count" aria-live="polite"></strong>
        <div class="source-tools"><label for="source-sort" class="sr-only">정렬 Sort</label>
          <select id="source-sort"><option value="name">파일명순 · By name</option><option value="date">수정일순 · By date modified</option></select>
          <button type="button" class="btn btn-ghost btn-sm" id="source-clear">${bi('모두 지우기', 'Clear')}</button></div></div>
      <ol class="source-list" id="source-list"></ol>
    </div>
    <p class="form-status" id="composer-status" role="alert" tabindex="-1" hidden></p>
    <div class="summary-run" id="summary-run" hidden>
      <progress id="summary-progress" max="1" value="0"></progress>
      <span id="summary-run-text" aria-live="polite"></span>
      <button type="button" class="btn btn-ghost btn-sm" id="summary-stop">${bi('중지', 'Stop')}</button>
    </div>
    <div class="btn-row"><button type="button" class="btn btn-primary" id="summary-start">✨ ${bi('정리하기', 'Summarize')}</button>
      <button type="button" class="btn btn-ghost" id="composer-close">${bi('닫기', 'Close')}</button></div>
    <p class="hint small">${bi('원고는 정리를 위해 Google Gemini로 전송됩니다. 원본 파일은 저장하지 않고 정리 결과만 이 수업실에 저장합니다.', 'Your notes are sent to Google Gemini. Only the summary is saved, not the files.')}</p>
  </section>`;
}

function settingsHtml() {
  return `<dialog id="gemini-dialog" class="summary-dialog" aria-labelledby="gemini-title">
    <form class="form" id="gemini-form" method="dialog">
      <h2 id="gemini-title">${bi('Gemini 설정', 'Gemini settings')}</h2>
      ${useProxy() ? `<p class="notice notice-ok small">${bi('이 사이트는 서버에 저장된 강사 키로 Gemini를 호출합니다. 키를 입력할 필요가 없습니다.', 'This site uses the server key. No key needed.')}</p>` : `
      <div class="field"><label for="gemini-key">${bi('Gemini API 키', 'Gemini API key')}</label>
        <input id="gemini-key" name="key" type="password" autocomplete="off" spellcheck="false" placeholder="AIza…">
        <label class="check small"><input type="checkbox" id="gemini-show"> ${bi('키 보기', 'Show key')}</label>
        <p class="hint">${bi('키는 서버나 코드에 저장하지 않고 <strong>이 브라우저</strong>에만, 지금 로그인한 계정별로 저장합니다. 공용 컴퓨터에서는 사용 후 「키 삭제」를 누르세요.', 'Stored only in this browser, per account. Delete it on shared computers.')}
          <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">${bi('키 발급 (Google AI Studio)', 'Get a key')} ↗</a></p></div>`}
      <div class="field"><label for="gemini-model">${bi('모델', 'Model')}</label>
        <input id="gemini-model" name="model" type="text" list="gemini-models" spellcheck="false" maxlength="80">
        <datalist id="gemini-models">${GEMINI_MODELS.map((m) => `<option value="${esc(m)}">`).join('')}</datalist>
        <p class="hint">${bi(`기본값 ${esc(GEMINI_MODEL)}. 더 빠르고 저렴한 정리는 ${esc(GEMINI_MODELS[1] || GEMINI_MODEL)}.`, 'Pick from the list or type a model name.')}</p></div>
      <div class="btn-row">
        ${useProxy() ? '' : `<button type="button" class="btn btn-danger btn-sm" id="gemini-clear">${bi('키 삭제', 'Delete key')}</button>`}
        <button type="button" class="btn btn-ghost" id="gemini-cancel">${bi('취소', 'Cancel')}</button>
        <button type="submit" class="btn btn-primary">${bi('저장', 'Save')}</button></div>
    </form>
  </dialog>`;
}

function listHtml(rows, base) {
  return `<section class="summary-list-wrap no-print" aria-labelledby="summary-list-title">
    <div class="progress-heading"><h2 id="summary-list-title">${bi('저장한 정리본', 'Saved summaries')}</h2>
      <span class="meta">${rows.length ? `${rows.length}개 · ${rows.length} saved` : ''}</span></div>
    ${rows.length ? `<div class="grid g2 summary-list">${rows.map((r) => `<a class="card summary-card" href="${base}&s=${esc(r.id)}">
        <div class="tags"><span class="tag">${bi(`${r.days.length}일 차`, `${r.days.length} days`)}</span><span class="tag tag-lav">${esc(fmtDate(r.updated_at || r.created_at))}</span></div>
        <h3>${esc(r.title)}</h3>
        ${r.sources?.length ? `<p class="muted small">${sourceText(r.sources)}</p>` : ''}</a>`).join('')}</div>`
      : `<div class="empty"><b>${bi('아직 저장한 정리본이 없습니다', 'No summaries yet')}</b>${bi('위에서 수업 원고를 올리고 정리하기를 누르세요.', 'Upload lesson notes above and select Summarize.')}</div>`}
  </section>`;
}

// ── 복사 · 인쇄 ────────────────────────────────────────────────
async function copyText(value) {
  try { await navigator.clipboard.writeText(value); return true; } catch { /* 아래 방식으로 */ }
  const area = Object.assign(document.createElement('textarea'), { value });
  area.setAttribute('readonly', ''); area.style.position = 'fixed'; area.style.opacity = '0';
  document.body.append(area); area.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  area.remove();
  return ok;
}

let printTarget = null;
function preparePrint() {
  const target = printTarget?.isConnected ? printTarget : $('#summary-doc') || $('#summary-draft');
  if (!target || target.hidden) return;
  document.body.classList.add('print-summary');
  $$('.summary-doc').forEach((d) => d.classList.toggle('print-skip', d !== target));
  $$('details.summary-day', target).forEach((d) => { d.dataset.wasOpen = d.open ? '1' : ''; d.open = true; });
}
function finishPrint() {
  document.body.classList.remove('print-summary');
  $$('.summary-doc.print-skip').forEach((d) => d.classList.remove('print-skip'));
  $$('details.summary-day[data-was-open]').forEach((d) => { d.open = d.dataset.wasOpen === '1'; delete d.dataset.wasOpen; });
  printTarget = null;
}
window.addEventListener('beforeprint', preparePrint);
let hasUnsavedDraft = () => false;
window.addEventListener('beforeunload', (e) => { if (hasUnsavedDraft()) { e.preventDefault(); e.returnValue = ''; } });
window.addEventListener('afterprint', finishPrint);

// ── 화면 ────────────────────────────────────────────────────────
export function lessonSummary(student, rows, query = {}, loadError = '') {
  const base = `#/lessons/${student.id}?cat=summary`;
  rows.forEach((r) => { r.days = normalizeDays(r.days); r.sources = Array.isArray(r.sources) ? r.sources : []; });
  const selected = query.s ? rows.find((r) => r.id === query.s) : null;
  const html = `<section class="lesson-summary" aria-label="수업내용정리 Lesson Summary">
    ${classroomFilters(student.id, 'summary', store.user?.role === 'teacher')}
    ${loadError ? `<div class="notice notice-bad no-print" role="alert" style="margin-bottom:var(--s3)">${bi('저장한 정리본을 불러오지 못했습니다. 새로 정리해서 복사·인쇄할 수는 있지만 저장은 서버 준비 후에 됩니다.', 'Could not load saved summaries. You can still summarize, copy and print.')}<br><span class="small">${esc(loadError)}</span></div>` : ''}
    ${composerHtml(!query.s && (!rows.length || query.new === '1'))}
    <article class="summary-doc" id="summary-draft" aria-label="정리 미리보기 Preview" hidden></article>
    ${loadError ? '' : query.s ? (selected
      ? `<p class="no-print summary-back"><a href="${base}">← ${bi('정리본 목록', 'All summaries')}</a></p><article class="summary-doc" id="summary-doc">${docHtml(selected, false)}</article>`
      : `<div class="notice notice-bad" role="alert">${bi('정리본을 찾을 수 없습니다. 삭제되었을 수 있습니다.', 'Summary not found.')} <a href="${base}">${bi('목록으로', 'Back to list')}</a></div>`)
      : listHtml(rows, base)}
    ${settingsHtml()}
  </section>`;

  function mount(root) {
    const composer = $('#summary-composer', root);
    const draftEl = $('#summary-draft', root);
    const docEl = $('#summary-doc', root);
    const status = $('#composer-status', root);
    const dialog = $('#gemini-dialog', root);
    let sources = [];
    let tab = 'files';
    let draft = null;
    let controller = null;

    const showError = (el, message) => { el.hidden = false; el.className = 'form-status notice notice-bad'; el.textContent = message; el.focus(); };
    const hideError = (el) => { el.hidden = true; };

    // Gemini 상태 표시와 설정 창
    function drawStatus() {
      const s = geminiSettings();
      $('#gemini-status', root).innerHTML = useProxy()
        ? `${bi('서버 키로 정리합니다.', 'Using the server key.')} · ${bi('모델', 'Model')} <code>${esc(s.model)}</code>`
        : s.key ? `✅ ${bi('이 브라우저에 API 키가 저장되어 있습니다.', 'API key saved in this browser.')} · ${bi('모델', 'Model')} <code>${esc(s.model)}</code>`
        : `🔑 ${bi('먼저 「Gemini 설정」에서 API 키를 입력해 주세요.', 'Add your Gemini API key in Settings first.')}`;
    }
    function openSettings() {
      const s = geminiSettings();
      const key = $('#gemini-key', dialog);
      if (key) { key.value = s.key; key.type = 'password'; $('#gemini-show', dialog).checked = false; }
      $('#gemini-model', dialog).value = s.model;
      dialog.showModal();
      (key || $('#gemini-model', dialog)).focus();
    }
    $('#gemini-open', root).onclick = openSettings;
    $('#gemini-cancel', dialog).onclick = () => dialog.close();
    $('#gemini-show', dialog)?.addEventListener('change', (e) => { $('#gemini-key', dialog).type = e.target.checked ? 'text' : 'password'; });
    $('#gemini-clear', dialog)?.addEventListener('click', () => {
      saveGeminiSettings({ key: '', model: $('#gemini-model', dialog).value.trim() || GEMINI_MODEL });
      dialog.close(); drawStatus(); toast('API 키를 이 브라우저에서 삭제했습니다. Key deleted.');
    });
    $('#gemini-form', dialog).onsubmit = (e) => {
      e.preventDefault();
      const model = $('#gemini-model', dialog).value.trim().replace(/^models\//, '') || GEMINI_MODEL;
      if (!/^[\w.-]{1,80}$/.test(model)) { toast('모델 이름은 영문·숫자·-·.만 쓸 수 있습니다. Invalid model name.', 'bad'); return; }
      const key = $('#gemini-key', dialog)?.value.trim() ?? geminiSettings().key;
      saveGeminiSettings({ key, model });
      dialog.close(); drawStatus(); toast('Gemini 설정을 저장했습니다. Saved.');
    };
    drawStatus();

    // 작성 영역 열기/닫기
    $('#summary-new', root).onclick = () => {
      if (!composer) return;
      composer.hidden = false;
      composer.scrollIntoView({ block: 'start' });
      $('#summary-title', root).focus({ preventScroll: true });
    };
    $('#composer-close', root).onclick = () => { if (!controller) composer.hidden = true; };

    // 탭(파일 · 폴더 · 붙여넣기)
    const tabs = $$('[role=tab]', composer);
    function selectTab(name, focus) {
      tab = name;
      tabs.forEach((t) => {
        const on = t.id === `tab-${name}`;
        t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
        $(`#${t.getAttribute('aria-controls')}`, composer).hidden = !on;
        if (on && focus) t.focus();
      });
      $('#source-box', composer).hidden = name === 'paste' || !sources.length;
    }
    tabs.forEach((t, i) => {
      t.onclick = () => selectTab(t.id.slice(4));
      t.onkeydown = (e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (step) { e.preventDefault(); selectTab(tabs[(i + step + tabs.length) % tabs.length].id.slice(4), true); }
      };
    });

    // 원고 목록
    function drawSources() {
      sources = sortSources(sources, $('#source-sort', composer).value);
      $('#source-box', composer).hidden = tab === 'paste' || !sources.length;
      $('#source-count', composer).textContent = `원고 ${sources.length}개 · ${sources.length} file${sources.length === 1 ? '' : 's'}`;
      $('#source-list', composer).innerHTML = sources.map((s, i) => `<li>
        <span class="source-name" title="${esc(s.path)}"><span class="tag">${esc(s.kind.toUpperCase())}</span> ${esc(s.path)}</span>
        <span class="meta">${fmtSize(s.size)}${s.lastModified ? ` · ${fmtDate(s.lastModified)}` : ''}</span>
        <button type="button" class="btn btn-ghost btn-sm" data-remove="${i}" aria-label="${esc(s.path)} 빼기 Remove">✕</button></li>`).join('');
    }
    function addFiles(entries) {
      hideError(status);
      let skipped = 0;
      const seen = new Set(sources.map((s) => `${s.path}|${s.size}|${s.lastModified}`));
      for (const { file, path } of entries) {
        if (path.split('/').some((part) => part.startsWith('.') || part === '__MACOSX')) continue;
        const kind = sourceKind(file.name);
        if (!kind) { skipped++; continue; }
        const id = `${path}|${file.size}|${file.lastModified}`;
        if (seen.has(id)) continue;
        seen.add(id);
        sources.push({ file, path, name: file.name, size: file.size, lastModified: file.lastModified, kind });
      }
      if (skipped) toast(`지원하지 않는 파일 ${skipped}개는 건너뛰었습니다. Skipped ${skipped} unsupported file(s).`);
      drawSources();
      if (!sources.length && entries.length) showError(status, '정리할 수 있는 파일(.txt · .md · .docx · .pdf)이 없습니다. No supported files.');
    }
    const fromInput = (input) => () => {
      addFiles([...input.files].map((file) => ({ file, path: file.webkitRelativePath || file.name })));
      input.value = '';
    };
    $('#summary-files', composer).onchange = fromInput($('#summary-files', composer));
    $('#summary-folder', composer).onchange = fromInput($('#summary-folder', composer));
    $('#source-sort', composer).onchange = drawSources;
    $('#source-clear', composer).onclick = () => { sources = []; drawSources(); };
    $('#source-list', composer).onclick = (e) => {
      const b = e.target.closest('[data-remove]');
      if (b) { sources.splice(+b.dataset.remove, 1); drawSources(); }
    };
    composer.addEventListener('dragover', (e) => {
      if (![...(e.dataTransfer?.types || [])].includes('Files')) return;
      e.preventDefault(); composer.classList.add('is-dragging');
    });
    composer.addEventListener('dragleave', (e) => { if (!composer.contains(e.relatedTarget)) composer.classList.remove('is-dragging'); });
    composer.addEventListener('drop', async (e) => {
      if (![...(e.dataTransfer?.types || [])].includes('Files')) return;
      e.preventDefault(); composer.classList.remove('is-dragging');
      const entries = await filesFromDrop(e.dataTransfer);
      if (tab === 'paste') selectTab(entries.some((x) => x.path.includes('/')) ? 'folder' : 'files');
      addFiles(entries);
    });

    // 정리 실행
    const runBox = $('#summary-run', composer);
    const progress = (value, label) => { runBox.hidden = false; $('#summary-progress', composer).value = value; $('#summary-run-text', composer).textContent = label; };
    const startBtn = $('#summary-start', composer);
    $('#summary-stop', composer).onclick = () => controller?.abort();

    async function callGemini(parts, signal) {
      const s = geminiSettings();
      const options = useProxy()
        ? { proxyUrl: store.functionUrl('lesson-summary'), proxyHeaders: await store.functionHeaders(), model: s.model, signal }
        : { apiKey: s.key, model: s.model, signal };
      try { return await summarizeLessonsWithGemini(parts, options); }
      catch (e) {
        if (![500, 502, 503, 504].includes(e.status) || signal.aborted) throw e;
        await new Promise((r) => setTimeout(r, 3000));
        return summarizeLessonsWithGemini(parts, options);
      }
    }

    startBtn.onclick = async () => {
      hideError(status);
      if (!useProxy() && !geminiSettings().key) { showError(status, 'Gemini API 키가 없습니다. 「Gemini 설정」에서 입력해 주세요. Add your API key first.'); openSettings(); return; }
      const pasted = $('#summary-paste', composer).value.trim();
      if (tab === 'paste' ? !pasted : !sources.length) {
        showError(status, tab === 'paste' ? '붙여 넣은 원고가 없습니다. Paste your notes first.' : '정리할 파일을 먼저 골라 주세요. Choose files first.');
        return;
      }
      controller = new AbortController();
      const { signal } = controller;
      startBtn.disabled = true;
      const failures = [];
      const days = [];
      let names = [];
      let batches;
      try {
        if (tab === 'paste') {
          names = ['붙여넣은 원고'];
          batches = [{ names, parts: [{ text: pasted }] }];
        } else {
          const ready = [];
          for (const [i, s] of sources.entries()) {
            if (signal.aborted) throw new DOMException('aborted', 'AbortError');
            progress(i / sources.length * 0.1, `파일 읽는 중 ${i + 1}/${sources.length} · Reading files`);
            try { ready.push({ ...s, ...(await readSource(s.file)) }); }
            catch (e) { failures.push({ names: [s.path], message: e.message }); }
          }
          names = ready.map((s) => s.path);
          batches = buildBatches(ready);
        }
        for (const [i, batch] of batches.entries()) {
          if (signal.aborted) throw new DOMException('aborted', 'AbortError');
          progress(0.1 + i / batches.length * 0.9, `Gemini 정리 중 ${i + 1}/${batches.length} · Summarizing (${batch.names.length}개 원고)`);
          try { days.push(...normalizeDays((await callGemini(batch.parts, signal)).days)); }
          catch (e) {
            if (e.name === 'AbortError') throw e;
            failures.push({ names: batch.names, message: e.message });
            if ([400, 401, 403, 404].includes(e.status)) { // 키·모델 문제는 다음 묶음도 같은 이유로 실패한다
              batches.slice(i + 1).forEach((b) => failures.push({ names: b.names, message: '앞선 오류로 건너뜀 · Skipped' }));
              break;
            }
          }
        }
      } catch (e) {
        if (e.name !== 'AbortError') failures.push({ names: ['원고'], message: e.message });
        else toast('정리를 중지했습니다. Stopped.');
      } finally {
        controller = null;
        startBtn.disabled = false;
        runBox.hidden = true;
      }
      if (!days.length) {
        if (failures.length) showError(status, failures.map((f) => `${f.names.join(', ')}: ${f.message}`).join('\n'));
        return;
      }
      const typed = $('#summary-title', composer).value.trim();
      const stem = (n) => n.split('/').pop().replace(/\.[^.]+$/, '');
      const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date()).replaceAll('-', '.');
      const title = typed || (tab === 'paste' ? `수업 정리 ${today}` : names.length > 1 ? `${stem(names[0])} 외 ${names.length - 1}개` : stem(names[0]));
      draft = { title: title.slice(0, 200), sources: names, days, model: geminiSettings().model, failures };
      drawDraft();
      composer.hidden = true;
      draftEl.scrollIntoView({ block: 'start' });
      toast(`${days.length}일 차 정리를 만들었습니다. 저장을 눌러 보관하세요. Review and save.`);
    };

    // 결과 · 저장본 공통 동작
    function drawDraft() {
      draftEl.hidden = !draft;
      draftEl.innerHTML = draft ? docHtml(draft, true) : '';
    }
    async function persist(doc, id) {
      const saved = await store.saveLessonSummary(student.id, { id, title: doc.title, sources: doc.sources || [], days: doc.days, model: doc.model || '' });
      return saved;
    }
    function openEditor(el, doc, onSave) {
      el.innerHTML = editorHtml(doc);
      const form = $('form', el);
      const status2 = $('.form-status', form);
      form.onclick = (e) => {
        if (e.target.closest('[data-remove-day]')) {
          if ($$('.edit-day', form).length > 1 || confirm('마지막 일차를 지울까요? Remove the only day?')) e.target.closest('.edit-day').remove();
        }
        if (e.target.closest('[data-add-day]')) {
          const current = readEditor(form, true);
          current.days.push({ dayTitle: `${current.days.length + 1}일 차 수업 정리`, grammar: [], vocabulary: [], examples: [], usageNotes: [] });
          const scroll = window.scrollY;
          openEditor(el, { ...doc, ...current }, onSave);
          window.scrollTo(0, scroll);
          $$('.edit-day', el).pop()?.querySelector('input')?.focus();
        }
        if (e.target.closest('[data-cancel]')) { el.innerHTML = docHtml(doc, el === draftEl); el.scrollIntoView({ block: 'start' }); }
      };
      form.onsubmit = async (e) => {
        e.preventDefault();
        const btn = $('[type=submit]', form);
        btn.disabled = true;
        try { await onSave({ ...doc, ...readEditor(form) }); }
        catch (err) { showError(status2, err.message); }
        finally { if (btn.isConnected) btn.disabled = false; }
      };
      el.scrollIntoView({ block: 'start' });
      $('#ed-title', form).focus({ preventScroll: true });
    }

    async function onAction(e, el, getDoc, isDraft) {
      const button = e.target.closest('[data-act]');
      if (!button || !el.contains(button)) return;
      const doc = getDoc();
      const act = button.dataset.act;
      if (act === 'copy') {
        toast(await copyText(toMarkdown(doc)) ? '마크다운을 복사했습니다. Copied as Markdown.' : '복사하지 못했습니다. Could not copy.', 'ok');
      } else if (act === 'print') {
        printTarget = el;
        preparePrint(); window.print();
        if (!('onafterprint' in window)) finishPrint();
      } else if (act === 'toggle') {
        const days = $$('details.summary-day', el);
        const open = !days.every((d) => d.open);
        days.forEach((d) => { d.open = open; });
        button.innerHTML = open ? bi('모두 접기', 'Collapse all') : bi('모두 펼치기', 'Expand all');
      } else if (act === 'edit') {
        openEditor(el, doc, isDraft
          ? async (next) => { draft = next; drawDraft(); draftEl.scrollIntoView({ block: 'start' }); }
          : async (next) => {
            await persist(next, doc.id);
            toast('저장했습니다. Saved.');
            window.dispatchEvent(new Event('heyjun:refresh'));
          });
      } else if (act === 'save') {
        button.disabled = true;
        try {
          const saved = await persist(doc);
          draft = null;
          toast('정리본을 저장했습니다. Saved.');
          location.hash = `${base}&s=${saved.id}`;
        } catch (err) { toast(err.message, 'bad'); button.disabled = false; }
      } else if (act === 'discard') {
        if (confirm('저장하지 않은 정리를 버릴까요? Discard this summary?')) { draft = null; drawDraft(); composer.hidden = false; }
      } else if (act === 'delete') {
        if (!confirm(`「${doc.title}」 정리본을 삭제할까요? Delete this summary?`)) return;
        button.disabled = true;
        try {
          await store.deleteLessonSummary(student.id, doc.id);
          toast('삭제했습니다. Deleted.');
          location.hash = base;
        } catch (err) { toast(err.message, 'bad'); button.disabled = false; }
      }
    }
    draftEl.addEventListener('click', (e) => onAction(e, draftEl, () => draft, true));
    docEl?.addEventListener('click', (e) => onAction(e, docEl, () => selected, false));

    // 저장하지 않은 정리가 있으면 창을 닫기 전에 묻는다.
    hasUnsavedDraft = () => !!draft && draftEl.isConnected;
  }

  return { html, mount };
}
