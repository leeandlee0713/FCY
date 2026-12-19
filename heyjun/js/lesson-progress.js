import { $, bi, esc, safeUrl, submitWith, toast } from './util.js';
import { classroomFilters } from './classroom-notes.js';
import { store } from './store.js';

const statuses = {
  not_started: ['예정', 'Not started'], late: ['지각', 'Late'], absent: ['결석', 'Absent'],
  done: ['완료', 'Done'], review: ['복습', 'Review'],
};
const types = {
  vocabulary: ['어휘', 'Vocabulary'], writing: ['쓰기', 'Writing'], reading: ['읽기', 'Reading'],
  speaking: ['말하기', 'Speaking'], listening: ['듣기', 'Listening'],
};
const options = (labels) => Object.entries(labels).map(([value, [ko, en]]) =>
  `<option value="${value}">${ko} · ${en}</option>`).join('');
const columns = [
  ['날짜', 'Date (KST)'], ['상태', 'Status'], ['수업', 'Lesson'],
  ['숙제', 'Homework'], ['메모', 'Note'], ['질문', 'Question'],
];

function progressRow(row, teacher) {
  const url = safeUrl(row.lesson_url);
  const lesson = url
    ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(row.lesson)} ↗</a>`
    : esc(row.lesson);
  const type = row.homework_type
    ? `<span class="tag hw-${esc(row.homework_type)}">${bi(...types[row.homework_type])}</span>` : '';
  const cell = (i, value) => `<td${value ? '' : ' class="progress-blank"'}>
    <span class="progress-label" aria-hidden="true">${bi(...columns[i])}</span><div>${value || '—'}</div></td>`;
  return `<tr class="progress-entry">
    <th scope="row"><time datetime="${esc(row.lesson_date)}">${esc(row.lesson_date.replaceAll('-', '.'))}</time></th>
    <td><span class="tag status-${esc(row.status)}">${bi(...statuses[row.status])}</span></td>
    ${cell(2, lesson)}
    ${cell(3, type + (row.homework ? `<div>${esc(row.homework)}</div>` : ''))}
    ${cell(4, esc(row.note))}
    ${cell(5, esc(row.question))}
    ${teacher ? `<td><button type="button" class="btn btn-sm btn-secondary" data-progress-edit="${esc(row.id)}">${bi('수정', 'Edit')}</button></td>` : ''}
  </tr>`;
}

function editor(name) {
  const field = (key, ko, en, control) => `<div class="field">
    <label for="entry-${key}">${bi(ko, en)}</label>
    ${control(`id="entry-${key}" name="${key}"`)}</div>`;
  const area = (key, ko, en, required = '') =>
    field(key, ko, en, attrs => `<textarea ${attrs} rows="2" maxlength="3000" ${required}></textarea>`);
  return `<dialog id="progress-dialog" aria-labelledby="entry-title">
    <form class="form" id="progress-form">
      <h2 id="entry-title"></h2>
      <div class="notice small">${esc(name)} · ${bi('저장하면 이 학생에게 바로 보입니다.', 'This student can see the entry as soon as you save.')}</div>
      <div class="entry-pair">
        ${field('lesson_date', '수업일 (한국 시간)', 'Date (KST)', attrs => `<input ${attrs} type="date" required max="9999-12-31">`)}
        ${field('status', '상태', 'Status', attrs => `<select ${attrs} required>${options(statuses)}</select>`)}
      </div>
      ${area('lesson', '수업 내용', 'Lesson', 'required')}
      ${field('lesson_url', '수업 자료 링크 (선택)', 'Lesson link (optional)', attrs => `<input ${attrs} type="url" placeholder="https://" maxlength="2048">`)}
      <div class="entry-pair entry-homework">
        ${field('homework_type', '숙제 유형', 'Type', attrs => `<select ${attrs}><option value="">선택 안 함 · None</option>${options(types)}</select>`)}
        ${area('homework', '숙제 내용', 'Homework')}
      </div>
      <div class="entry-pair">${area('note', '메모', 'Note')}${area('question', '질문', 'Question')}</div>
      <p class="form-status" role="alert" tabindex="-1" hidden></p>
      <div class="btn-row">
        <button class="btn btn-danger btn-sm" type="button" id="entry-delete">${bi('삭제', 'Delete')}</button>
        <button class="btn btn-ghost" type="button" id="entry-cancel">${bi('취소', 'Cancel')}</button>
        <button class="btn btn-primary" type="submit">${bi('저장', 'Save')}</button>
      </div>
    </form>
  </dialog>`;
}

function bindEditor(root, student, rows, redraw) {
  const dialog = $('#progress-dialog', root);
  const form = $('#progress-form', dialog);
  const remove = $('#entry-delete', dialog);
  const cancel = $('#entry-cancel', dialog);
  let current;
  function open(row) {
    current = row;
    form.reset();
    $('.form-status', form).hidden = true;
    $('#entry-title', form).innerHTML = row ? bi('진도 수정', 'Edit entry') : bi('진도 추가', 'Add entry');
    remove.hidden = !row;
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
    for (const input of form.querySelectorAll('[name]')) {
      input.value = (row || { lesson_date: today, status: 'done' })[input.name] || '';
    }
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  $('#progress-add', root).onclick = () => open();
  $('#progress-body', root).onclick = (event) => {
    const button = event.target.closest('[data-progress-edit]');
    if (button) open(rows.find(row => row.id === button.dataset.progressEdit));
  };
  cancel.onclick = () => dialog.close();
  dialog.oncancel = (event) => { if (cancel.disabled) event.preventDefault(); };
  async function commit(deleting) {
    if (cancel.disabled) return;
    cancel.disabled = remove.disabled = true;
    const result = await submitWith(form, async (fields) => {
      if (deleting) {
        await store.deleteLessonProgress(student.id, current.id);
        return true;
      }
      for (const key of Object.keys(fields)) fields[key] = fields[key].trim();
      if (!fields.lesson) throw new Error('수업 내용을 입력해 주세요. Enter a lesson.');
      if (fields.lesson_url && !safeUrl(fields.lesson_url)) throw new Error('http 또는 https 링크를 입력해 주세요. Use an HTTP or HTTPS link.');
      return store.saveLessonProgress(student.id, { ...fields, id: current?.id });
    });
    cancel.disabled = remove.disabled = false;
    if (!result || !dialog.isConnected) return;
    if (current) rows.splice(rows.indexOf(current), 1);
    if (!deleting) rows.push(result);
    dialog.close();
    redraw(deleting ? null : result);
    toast(deleting ? '삭제했습니다. Deleted.' : '저장했습니다. Saved.');
  }
  form.onsubmit = (event) => { event.preventDefault(); commit(false); };
  remove.onclick = () => {
    if (confirm(`${current.lesson_date} 진도 기록을 삭제할까요? Delete this entry?`)) commit(true);
  };
}

export function lessonProgress(student, rows, teacher) {
  return {
    html: `<section id="progress" aria-label="수업진도 Lesson progress">
      ${classroomFilters(student.id, 'progress', teacher)}
      <div id="progress-tools" class="filters">
        <input type="search" id="progress-search" class="grow" aria-label="진도 검색 Search progress" placeholder="진도 검색  Search progress">
        <select id="progress-month" aria-label="월 Month"></select>
        <select id="progress-status" aria-label="상태 Status"><option value="">모든 상태 · All statuses</option>${options(statuses)}</select>
      </div>
      <div class="progress-heading"><h2>${bi('수업진도', 'Lesson progress')}</h2>
        <span class="meta" id="progress-count" aria-live="polite"></span></div>
      <div class="progress-sheet">
        <table aria-label="수업진도 Lesson progress">
          <thead><tr>${columns.map(col => `<th scope="col">${bi(...col)}</th>`).join('')}${teacher ? '<th scope="col"><span class="sr-only">관리 Manage</span></th>' : ''}</tr></thead>
          <tbody id="progress-body"></tbody>
        </table>
        <div id="progress-empty" hidden></div>
      </div>
      ${teacher ? editor(student.name) : ''}
    </section>`,
    mount(root) {
      const search = $('#progress-search', root);
      const month = $('#progress-month', root);
      const status = $('#progress-status', root);
      const empty = $('#progress-empty', root);
      const matches = row => {
        const term = search.value.trim().toLowerCase();
        return row.lesson_date.startsWith(month.value) && (!status.value || status.value === row.status)
          && (!term || [row.lesson, row.homework, row.note, row.question, row.lesson_date,
            ...(types[row.homework_type] || [])].join(' ').toLowerCase().includes(term));
      };
      function draw() {
        const shown = rows.filter(matches);
        const done = shown.filter(row => row.status === 'done').length;
        $('#progress-count', root).textContent = shown.length ? `수업 ${shown.length}회 중 ${done}회 완료 · ${done} of ${shown.length} done` : '';
        $('#progress-body', root).innerHTML = shown.map(row => progressRow(row, teacher)).join('');
        empty.hidden = shown.length > 0;
        if (!shown.length) {
          empty.innerHTML = rows.length
            ? bi('조건에 맞는 기록이 없습니다. 검색어나 필터를 바꿔 보세요.', 'No matches. Try another search or filter.')
            : `<strong>${bi('아직 진도 기록이 없습니다', 'No entries yet')}</strong>
              ${teacher ? bi('진도 추가를 눌러 첫 수업을 기록하세요.', 'Select Add entry to record the first lesson.')
                : bi('강사가 수업을 기록하면 여기에 표시됩니다.', 'Your teacher will add your lessons here.')}`;
        }
      }
      function refresh(saved) {
        rows.sort((a, b) => b.lesson_date.localeCompare(a.lesson_date) || b.created_at.localeCompare(a.created_at));
        const months = [...new Set(rows.map(row => row.lesson_date.slice(0, 7)))];
        const previous = month.value;
        month.innerHTML = '<option value="">전체 기간 · All months</option>' +
          months.map(m => `<option value="${esc(m)}">${esc(m.replace('-', '.'))}</option>`).join('');
        if (months.includes(previous)) month.value = previous;
        $('#progress-tools', root).hidden = !rows.length;
        if (!rows.length || (saved && !matches(saved))) search.value = month.value = status.value = '';
        draw();
      }
      search.oninput = month.onchange = status.onchange = draw;
      if (teacher) bindEditor(root, student, rows, refresh);
      refresh();
    },
  };
}
