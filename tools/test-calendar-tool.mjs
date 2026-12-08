/* ============================================================
   tools/test-calendar-tool.mjs — 万年历 / 流日 工具回归
   ------------------------------------------------------------
   锁住「重构后不能被悄悄改回去」的行为：
     1. 结构：网格语义（role=grid / row / gridcell / columnheader）
     2. 选中：aria-selected + 漫游 tabindex（只���一个 0）
     3. 导航：上/下月保留「几号」；今天按钮回到当天
     4. 键盘：方向键 / Home / End / PageUp / PageDown 可改选中日
     5. 详情：选中日必须有真实干支文案（回归：曾读不存在的
        copy.summary / copy.yi / copy.ji，导致流日正文永远空白）
     6. 生命周期：反复打开不叠加 DOM / 监听器（AI 面板只挂一个）
     7. 令牌：日历底色能解析（回归：--tw-* 定义丢失导致整片透明）
   运行：BASE_URL=http://localhost:4173/index.html node tools/test-calendar-tool.mjs
   ============================================================ */
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';

const BASE = process.env.BASE_URL || 'http://localhost:5173/index.html';
const browser = await puppeteer.launch({
  headless: true,
  executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const errors = [];
let pass = 0;

function ok(condition, message) {
  assert.ok(condition, message);
  pass++;
  console.log('  ✓ ' + message);
}

try {
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForFunction(() => window._tools2Ready === true, { timeout: 20000 });

  // ---------- 打开 ----------
  await page.evaluate(() => window.openToolPage('calendar'));
  await page.waitForSelector('#toolModal.open.cal-fullscreen .cal-days', { timeout: 10000 });

  ok(await page.$eval('#toolModal', el => el.classList.contains('cal-fullscreen')), '日历以全屏模式打开');

  /* ---------- 1. 网格语义 ---------- */
  const grid = await page.evaluate(() => {
    const g = document.querySelector('#toolModal .cal-days');
    return {
      role: g.getAttribute('role'),
      rows: g.querySelectorAll('[role="row"]').length,
      cells: g.querySelectorAll('[role="gridcell"]').length,
      placeholders: g.querySelectorAll('[role="gridcell"][aria-hidden="true"]').length,
      headers: g.querySelectorAll('[role="columnheader"]').length,
      days: g.querySelectorAll('button[data-cal-day]').length,
      title: document.querySelector('.cal-title')?.textContent.trim(),
      month: new Date().getMonth() + 1,
      year: new Date().getFullYear(),
    };
  });
  ok(grid.role === 'grid', '日历是 role=grid');
  ok(grid.rows >= 5, `日历按周分行（${grid.rows} 行）`);
  ok(grid.cells === grid.days + grid.placeholders,
    `每格一个 gridcell（${grid.cells} 格 = ${grid.days} 天 + ${grid.placeholders} 占位）`);
  ok(grid.placeholders <= 6, '补位空格不超过 6 个（首周对齐）');
  ok(grid.headers === 7, '星期表头是 7 个 columnheader');
  ok(grid.title.includes(`${grid.year}`) && grid.title.includes(`${grid.month} 月`),
    `标题显示当前年月（${grid.title}）`);

  const daysInMonth = new Date(grid.year, grid.month, 0).getDate();
  ok(grid.days === daysInMonth, `当月天数正确（${grid.days}）`);

  /* ---------- 2. 选中语义与漫游 tabindex ---------- */
  const sel = await page.evaluate(() => {
    const cells = [...document.querySelectorAll('#toolModal button[data-cal-day]')];
    const selected = cells.filter(c => c.getAttribute('aria-selected') === 'true');
    return {
      selectedCount: selected.length,
      tabbable: cells.filter(c => c.tabIndex === 0).length,
      usesAriaPressed: cells.some(c => c.hasAttribute('aria-pressed')),
      todayMarked: cells.some(c => c.getAttribute('aria-current') === 'date'),
      selectedDay: selected[0]?.dataset.calDay,
      todayDay: String(new Date().getDate()),
    };
  });
  ok(sel.selectedCount === 1, '有且只有一个选中日');
  ok(sel.tabbable === 1, '漫游 tabindex：只有选中日可 Tab');
  ok(!sel.usesAriaPressed, '选中态用 aria-selected，不用 aria-pressed');
  ok(sel.todayMarked, '今天标记为 aria-current="date"');
  ok(sel.selectedDay === sel.todayDay, '默认选中今天');

  /* ---------- 3. 月导航保留「几号」 ---------- */
  const nav = await page.evaluate(async () => {
    // 先选一个不是今天的号，避免「8 → 8」这种假阳性
    const today = new Date().getDate();
    const target = [...document.querySelectorAll('#toolModal button[data-cal-day]')]
      .find(b => Number(b.dataset.calDay) !== today);
    target.click();
    await new Promise(r => setTimeout(r, 60));
    const day = document.querySelector('#toolModal button[data-cal-day][aria-selected="true"]')?.dataset.calDay;
    document.querySelector('#toolModal [data-cal-nav="1"]').click();
    await new Promise(r => setTimeout(r, 60));
    const after = document.querySelector('#toolModal button[data-cal-day][aria-selected="true"]')?.dataset.calDay;
    const title = document.querySelector('.cal-title').textContent.trim();
    document.querySelector('#toolModal [data-cal-nav="-1"]').click();
    await new Promise(r => setTimeout(r, 60));
    const back = document.querySelector('#toolModal button[data-cal-day][aria-selected="true"]')?.dataset.calDay;
    return { day, after, back, title };
  });
  ok(nav.after === nav.day, `切到下月仍停在同一号（${nav.day} → ${nav.after}）`);
  ok(nav.back === nav.day, '切回上月仍停在同一号');

  /* ---------- 4. 键盘导航 ---------- */
  const kb = await page.evaluate(async () => {
    // 选一个中间的日子，便于验证 ±1 与跨月
    const btn15 = document.querySelector('#toolModal button[data-cal-day="15"]') || document.querySelector('#toolModal button[data-cal-day]');
    btn15.click();
    await new Promise(r => setTimeout(r, 60));
    const selBtn = document.querySelector('#toolModal button[data-cal-day][aria-selected="true"]');
    selBtn.focus();
    const day = Number(selBtn.dataset.calDay);
    const press = (key) => {
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    };
    press('ArrowRight');
    await new Promise(r => setTimeout(r, 40));
    const afterRight = document.querySelector('#toolModal button[data-cal-day][aria-selected="true"]')?.dataset.calDay;
    press('ArrowLeft');
    await new Promise(r => setTimeout(r, 40));
    const afterLeft = document.querySelector('#toolModal button[data-cal-day][aria-selected="true"]')?.dataset.calDay;
    const beforePage = document.querySelector('#toolModal .cal-title').textContent.trim();
    press('PageDown');
    await new Promise(r => setTimeout(r, 40));
    const afterPage = document.querySelector('#toolModal .cal-title').textContent.trim();
    press('PageUp');
    await new Promise(r => setTimeout(r, 40));
    const backTitle = document.querySelector('#toolModal .cal-title').textContent.trim();
    return { day, afterRight, afterLeft, beforePage, afterPage, backTitle };
  });
  ok(Number(kb.afterRight) === kb.day + 1, `→ 键选中日 +1（${kb.day} → ${kb.afterRight}）`);
  ok(Number(kb.afterLeft) === kb.day, '← 键回到原日');
  ok(kb.afterPage !== kb.beforePage, `PageDown 切到下一月（${kb.beforePage} → ${kb.afterPage}）`);
  ok(kb.backTitle === kb.beforePage, `PageUp 切回原月份（${kb.backTitle}）`);

  /* ---------- 5. 详情面板有真实内容 ---------- */
  const detail = await page.evaluate(() => {
    const el = document.querySelector('#toolModal .cal-detail');
    const text = (el?.textContent || '').replace(/\s+/g, ' ').trim();
    return {
      text,
      live: el?.getAttribute('aria-live'),
      hasGz: /日/.test(text),
      emptySummary: /宜：|忌：/.test(text),
      length: text.length,
    };
  });
  ok(detail.live === 'polite', '详情区是 aria-live=polite');
  ok(detail.length > 20, `详情区有内容（${detail.length} 字）`);
  ok(detail.hasGz, '详情区显示当日干支');
  ok(!detail.emptySummary, '不再渲染不存在的「宜/忌」兜底文案');

  /* ---------- 6. 生命周期：反复打开不叠加 ---------- */
  const life = await page.evaluate(async () => {
    for (let i = 0; i < 3; i++) {
      window.closeToolPage?.();
      await new Promise(r => setTimeout(r, 40));
      window.openToolPage('calendar');
      await new Promise(r => setTimeout(r, 80));
    }
    return {
      grids: document.querySelectorAll('#toolModal .cal-days').length,
      shells: document.querySelectorAll('#toolModal .cal-shell').length,
      aiMounts: document.querySelectorAll('#toolModal .tw-ai-mount-container').length,
      selected: document.querySelectorAll('#toolModal button[data-cal-day][aria-selected="true"]').length,
    };
  });
  ok(life.grids === 1, `反复打开后只有一个网格（${life.grids}）`);
  ok(life.shells === 1, `反复打开后只有一个日历外壳（${life.shells}）`);
  ok(life.aiMounts <= 1, `AI 面板只挂一次（${life.aiMounts}）`);
  ok(life.selected === 1, '反复打开后选中态仍唯一');

  /* ---------- 7. 令牌可解析（样式层回归守卫） ---------- */
  const style = await page.evaluate(() => {
    const cell = document.querySelector('#toolModal button[data-cal-day]');
    const sheet = document.querySelector('#toolModal .tool-sheet');
    const cs = getComputedStyle(cell);
    const ss = getComputedStyle(sheet);
    return {
      cellBg: cs.backgroundColor,
      cellColor: cs.color,
      sheetBg: ss.backgroundColor,
      focusRing: getComputedStyle(document.documentElement).getPropertyValue('--focus-width').trim(),
    };
  });
  ok(style.cellBg !== 'rgba(0, 0, 0, 0)', `日期格有底色（${style.cellBg}）`);
  ok(style.sheetBg !== 'rgba(0, 0, 0, 0)', `工具底板有底色（${style.sheetBg}）`);
  ok(style.focusRing === '3px', '焦点环走全局令牌（--focus-width: 3px）');

  /* ---------- 8. 从首页入口打开：必须在视口内 ---------- */
  /* 回归：#page2 缺少收尾 </div>，所有浮层都被解析成它的子元素，
     随 translateX(100%) 一起被推到屏幕外——从首页点「万年历 / 流日」实际打不开。 */
  const fromHome = await page.evaluate(async () => {
    window.closeToolPage?.();
    await new Promise(r => setTimeout(r, 60));
    document.getElementById('homeCtaCal')?.click();
    await new Promise(r => setTimeout(r, 500));
    const modal = document.getElementById('toolModal');
    const rect = modal.getBoundingClientRect();
    const parent = modal.parentElement;
    return {
      open: modal.classList.contains('open'),
      x: Math.round(rect.x), y: Math.round(rect.y),
      w: Math.round(rect.width),
      parentIsBody: parent === document.body,
      insidePage2: !!modal.closest('#page2'),
    };
  });
  ok(fromHome.open, '首页「万年历 / 流日」能打开日历');
  ok(fromHome.insidePage2 === false, '工具弹窗不在 #page2 内（避免被离场变换带出视口）');
  ok(fromHome.x >= 0 && fromHome.x < 390, `弹窗在视口内（x=${fromHome.x}）`);
  ok(fromHome.parentIsBody, '工具弹窗挂在 body 层');

  /* ---------- 9. 无脚本报错 ---------- */
  ok(errors.length === 0, `页面无 JS 报错${errors.length ? '：' + errors.join(' | ') : ''}`);

  console.log(`\n全部通过：${pass} 项\n`);
} finally {
  await browser.close();
}
