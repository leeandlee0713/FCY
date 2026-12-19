const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const base = process.env.HEYJUN_BASE || 'http://localhost:8000/heyjun/';

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' });
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('dialog', d => d.accept());
    let seq = 0;
    const go = async route => {
      await p.goto(base + '?demo=1&qa=' + (++seq) + '#/' + route);
      await p.waitForSelector('#app[data-ready]');
    };
    const login = async name => {
      await go('login');
      await p.click('[data-demo="demo-' + name + '"]');
      await p.waitForURL(u => u.hash === '#/');
    };
    const capture = async (selector, file) => {
      await p.locator(selector).screenshot({ path: path.join(os.tmpdir(), 'heyjun-progress-' + file + '.png') });
    };
    const room = 'lessons/student-emma';
    const tracker = room + '?cat=progress';
    const entries = p.locator('.progress-entry');
    const save = async () => {
      await p.click('#progress-form [type=submit]');
      await p.waitForSelector('#progress-dialog', { state: 'hidden' });
    };
    const add = async fields => {
      await p.click('#progress-add');
      for (const [key, value] of Object.entries(fields)) {
        const field = p.locator('#entry-' + key);
        if (['status', 'homework_type'].includes(key)) await field.selectOption(value);
        else await field.fill(value);
      }
      await save();
    };
    await login('teacher');
    await go(room);
    const tabs = p.locator('.classroom-filters .chip');
    assert.match(await tabs.nth(1).innerText(), /수업내용/);
    assert.match(await tabs.nth(2).innerText(), /수업진도/);
    await tabs.nth(2).click();
    await p.waitForSelector('#progress-empty');
    await capture('#app .page', 'empty');
    await add({ lesson_date: '2026-11-26', status: 'done', lesson: '카페에서 주문하기', homework_type: 'speaking',
      homework: '메뉴를 보고 주문하는 대화 녹음하기', note: '수량 표현 다시 보기' });
    await add({ lesson_date: '2026-12-17', status: 'not_started', lesson: '길을 묻고 안내하기' });
    await add({ lesson_date: '2026-12-10', status: 'review', lesson: '지난 주말에 한 일', lesson_url: 'https://example.org/lesson',
      homework_type: 'writing', homework: '주말 일기 다섯 문장 쓰기', note: '과거 시제 복습', question: '‘갔어요’와 ‘다녀왔어요’의 차이는?' });
    await p.reload();
    await p.waitForSelector('.progress-entry');
    assert.deepEqual(await entries.locator('time').allTextContents(), ['2026.12.17', '2026.12.10', '2026.11.26']);
    assert.equal(await entries.locator('a').getAttribute('href'), 'https://example.org/lesson');
    await p.selectOption('#progress-month', '2026-12');
    assert.equal(await entries.count(), 2);
    await p.selectOption('#progress-status', 'review');
    assert.equal(await entries.count(), 1);
    await p.fill('#progress-search', '다녀왔어요');
    assert.equal(await entries.count(), 1);
    await p.fill('#progress-search', '카페');
    assert.equal(await entries.count(), 0);
    assert.ok(await p.isVisible('#progress-empty'));
    await go(tracker);
    const fit = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1
      && [...document.querySelectorAll('#progress-dialog, .progress-entry td, .progress-entry th')].every(el => el.scrollWidth <= el.clientWidth + 1)), 'horizontal overflow at ' + p.viewportSize().width);
    for (const width of [1440, 1025, 961, 768, 390, 320]) {
      await p.setViewportSize({ width, height: 950 });
      await fit();
      assert.equal((await tabs.nth(1).boundingBox()).y, (await tabs.nth(2).boundingBox()).y);
      await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await p.screenshot({ fullPage: true, path: path.join(os.tmpdir(), 'heyjun-progress-' + width + '.png') });
      await entries.nth(1).locator('button').click();
      await fit();
      if (width === 1440) await capture('#progress-dialog', 'edit');
      await p.keyboard.press('Escape');
    }
    await p.setViewportSize({ width: 1440, height: 1000 });
    await entries.nth(1).locator('button').click();
    await p.fill('#entry-lesson_url', 'javascript:alert(1)');
    await p.click('#progress-form [type=submit]');
    await p.waitForSelector('#progress-form .form-status');
    await p.fill('#entry-lesson_url', '');
    await p.fill('#entry-note', '<b>비공개 수업</b>');
    await p.selectOption('#entry-status', 'done');
    await save();
    assert.equal(await entries.locator('b, a').count(), 0);
    assert.match(await entries.nth(1).innerText(), /<b>비공개 수업<\/b>/);
    await go(room);
    assert.equal(await p.locator('#class-list .card').count(), 0);
    await login('emma');
    await go(tracker);
    assert.equal(await entries.count(), 3);
    assert.equal(await p.locator('#progress-add, #progress-dialog, [data-progress-edit]').count(), 0);
    assert.match(await entries.nth(1).innerText(), /비공개 수업/);
    assert.equal(await p.evaluate(async () => {
      const { store } = await import('./js/store.js');
      try { await store.saveLessonProgress('student-emma', { lesson: 'denied' }); } catch { return true; }
      return false;
    }), true);
    await login('liam');
    await go('lessons/student-liam?cat=progress');
    assert.equal(await entries.count(), 0);
    await go(tracker);
    assert.match(await p.locator('h1').innerText(), /볼 수 없는/);
    await login('member');
    await go(tracker);
    assert.match(await p.locator('h1').innerText(), /볼 수 없는/);
    await login('teacher');
    await go(tracker);
    await entries.first().locator('button').click();
    await p.click('#entry-delete');
    await go(tracker);
    assert.equal(await entries.count(), 2);
    await p.click('#progress-add');
    await p.fill('#entry-lesson', '보존 확인');
    await p.evaluate(async () => {
      const { store } = await import('./js/store.js');
      store.saveLessonProgress = async () => { throw Error('저장 오류'); };
    });
    await p.click('#progress-form [type=submit]');
    assert.match(await p.locator('#progress-form .form-status').innerText(), /저장 오류/);
    assert.equal(await p.inputValue('#entry-lesson'), '보존 확인');
    assert.deepEqual(errors, []);
    console.log('PASS private progress, role isolation, CRUD, filters, persistence, safe links, error handling, responsive layouts');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
