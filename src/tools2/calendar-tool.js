/**
 * 万年历 / 流日（Tools 2.0）
 * ------------------------------------------------------------
 * 与其他 Tools 2.0 工具的差别：日历是「长期停留、可反复交互」的一屏，
 * 所以实现上做了三件事，避免每次点击都把整页推倒重来：
 *
 *   1. 结构与状态分离：DOM 只建一次，月份切换才重建网格；
 *      选中日变化只更新格子状态与详情面板，AI 面板不重建、不丢答案。
 *   2. 事件委托：监听器挂在工具根节点上，切换工具时统一卸载，
 *      不会出现「打开一次多一个监听器」的泄漏。
 *   3. 无障碍按日历语义实现：role=grid + 漫游 tabindex + 方向键 /
 *      Home / End / PageUp / PageDown，选中用 aria-selected（不用 aria-pressed）。
 *
 * 数据来源与口径：
 *   农历     src/engines/lunar.js（按月缓存，避免逐日重复换算）
 *   干支     src/engines/liuri.js（getDayGZ / calcLiuRi）
 *   节气     src/engines/calendar.js（jqDate，12 节）
 *   个人流日 src/engines/liuri.js（buildDailyCopy：有命盘才解锁）
 */

import { getCtx } from '../state/context.js';
import { calcLiuRi, buildDailyCopy, dailyOneLiner, getDayGZ } from '../engines/liuri.js';
import { solarToLunar, lunarDateLabel } from '../engines/lunar.js';
import { jqDate } from '../engines/calendar.js';
import { attachToolAI } from './ai-insight.js';
import { esc } from './escape.js';

/** 星期表头（周日开头，与公历一致） */
const WEEK_HEADS = ['日', '一', '二', '三', '四', '五', '六'];
/** 12 节（每月一个，交节换月柱） */
const MONTH_TERMS = ['立春', '惊蛰', '清明', '立夏', '芒种', '小暑',
  '立秋', '白露', '寒露', '立冬', '大雪', '小寒'];

/** 跨次打开保留浏览位置：上次看到哪个月、选中的那天 */
const state = {
  cursor: new Date(),
  selected: new Date(),
};

/** 按月缓存农历换算结果 */
const lunarCache = new Map();
/** 按年缓存节气表 */
const termCache = new Map();

/** 卸载上一次打开时注册的监听器 */
let dispose = null;

function dateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 该月的农历信息（惰性算一次，之后直接取） */
function monthLunar(year, month) {
  const key = `${year}-${month}`;
  let list = lunarCache.get(key);
  if (!list) {
    const days = new Date(year, month + 1, 0).getDate();
    list = [];
    for (let d = 1; d <= days; d++) {
      const lun = solarToLunar(year, month + 1, d);
      list.push({
        text: !lun ? '' : lun.day === 1 ? `${lun.month}月` : lunarDateLabel(lun).slice(-2),
        label: lun ? lunarDateLabel(lun) : '',
        leap: !!(lun && lun.isLeap),
      });
    }
    lunarCache.set(key, list);
  }
  return list;
}

/** 该年 12 节的「公历日 → 节气名」映射 */
function yearTerms(year) {
  let map = termCache.get(year);
  if (!map) {
    map = new Map();
    for (let i = 0; i < 12; i++) {
      const j = jqDate(year, i);
      if (!j) continue;
      map.set(dateKey(new Date(year, j[0] - 1, j[1])), MONTH_TERMS[i]);
    }
    termCache.set(year, map);
  }
  return map;
}

/** 该日节气名（跨年边界查相邻年份） */
function termOf(date) {
  const y = date.getFullYear();
  const name = yearTerms(y).get(dateKey(date));
  if (name) return name;
  const prev = yearTerms(y - 1).get(dateKey(date));
  return prev || '';
}

/** 选中日详情：通用干支 + 个人流日 */
function selectedInfo(date) {
  const ctx = getCtx();
  const gz = getDayGZ(date);
  const lunars = monthLunar(date.getFullYear(), date.getMonth());
  const lunar = lunars[date.getDate() - 1] || null;
  const liuri = ctx && ctx.b ? calcLiuRi(ctx.b, ctx.wx && ctx.wx.ys, date) : null;
  const copy = liuri ? buildDailyCopy(liuri) : null;
  return { ctx, gz, lunar, liuri, copy, term: termOf(date) };
}

/** 详情面板（aria-live，读屏会播报变化） */
function detailHtml(info, date) {
  const { gz, lunar, copy, liuri, term } = info;
  const head = `
    <div class="cal-detail-head">
      <b class="cal-detail-date">${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 · ${esc(gz.gz)}日</b>
      <span class="tw-pill">农历 ${esc(lunar ? lunar.label : '—')}${lunar && lunar.leap ? '（闰月）' : ''}</span>
      ${term ? `<span class="tw-pill cal-detail-term">${esc(term)}</span>` : ''}
    </div>`;

  if (!copy) {
    return `${head}
      <p class="cal-detail-note">当日干支为 <b>${esc(gz.gz)}</b>。填写出生信息后，可解锁结合你个人日主与用神的专属流日宜忌。</p>`;
  }

  const sections = copy.sections.map(s =>
    `<div class="cal-detail-row"><b>${esc(s.k)}</b><span>${esc(s.v)}</span></div>`).join('');
  return `${head}
    <p class="cal-detail-headline">${esc(copy.headline || dailyOneLiner(liuri))}</p>
    <p class="cal-detail-meta">${esc(copy.role)} · ${esc(copy.domain)} · 能量 ${esc(String(copy.energy ?? '—'))}</p>
    <div class="cal-detail-rows">${sections}</div>`;
}

/**
 * 渲染万年历。
 * @param {HTMLElement} root 工具容器（#toolModalContent）
 */
export function renderCalendarTool(root) {
  // 上一次打开的监听器全部卸载，避免叠加
  if (dispose) { dispose(); dispose = null; }

  root.innerHTML = `
    <div class="tw-shell cal-shell">
      <div class="tw-head cal-head">
        <div class="cal-head-main">
          <span class="tw-kicker">PERPETUAL CALENDAR · 万年历与流日</span>
          <h2 class="tw-title cal-title" id="calTitle"></h2>
        </div>
        <div class="cal-toolbar">
          <button type="button" class="tw-btn tw-btn-ghost" data-cal-nav="-1" aria-label="上一个月">‹ 上月</button>
          <button type="button" class="tw-btn tw-btn-ghost" data-cal-nav="0" aria-label="回到今天">今天</button>
          <button type="button" class="tw-btn tw-btn-ghost" data-cal-nav="1" aria-label="下一个月">下月 ›</button>
          <button type="button" class="tw-btn" data-cal-fill></button>
        </div>
      </div>

      <div class="tw-card cal-card">
        <div class="cal-days" role="grid" aria-labelledby="calTitle"></div>
      </div>

      <div class="tw-card cal-detail" id="calDetail" aria-live="polite"></div>
      <div id="twCalAI"></div>
    </div>`;

  const grid = root.querySelector('.cal-days');
  const title = root.querySelector('.cal-title');
  const detail = root.querySelector('#calDetail');
  const fillBtn = root.querySelector('[data-cal-fill]');
  const ctx = getCtx();
  if (fillBtn) fillBtn.textContent = ctx ? '切换生辰' : '填写生辰';

  let renderedMonth = '';

  /** 重建月份网格 */
  function renderMonth() {
    const year = state.cursor.getFullYear();
    const month = state.cursor.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const lunars = monthLunar(year, month);
    const today = new Date();
    const todayK = dateKey(today);
    const selectedK = dateKey(state.selected);

    const cells = [];
    for (let i = 0; i < firstWeekday; i++) cells.push('<div class="cal-cell is-muted" role="gridcell" aria-hidden="true"></div>');
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, month, d);
      const k = dateKey(date);
      const lun = lunars[d - 1];
      const isToday = k === todayK;
      const isSelected = k === selectedK;
      const term = termOf(date);
      const label = `${year}年${month + 1}月${d}日，${lun ? `农历${lun.label}` : ''}${isToday ? '，今天' : ''}${term ? `，${term}` : ''}`;
      cells.push(
        `<div role="gridcell"><button type="button" class="cal-cell${isToday ? ' is-today' : ''}${isSelected ? ' is-selected' : ''}` +
        `${lun && lun.leap ? ' is-leap' : ''}${term ? ' has-term' : ''}" data-cal-day="${d}" data-date="${k}"` +
        ` aria-label="${esc(label)}" aria-selected="${isSelected ? 'true' : 'false'}"` +
        `${isToday ? ' aria-current="date"' : ''} tabindex="${isSelected ? '0' : '-1'}">` +
        `<b>${d}</b><small>${esc(lun ? lun.text : '')}</small></button></div>`);
    }

    grid.innerHTML =
      `<div class="cal-grid cal-dow" role="row">${WEEK_HEADS.map(h =>
        `<span role="columnheader" class="cal-dow-cell">${h}</span>`).join('')}</div>` +
      Array.from({ length: Math.ceil(cells.length / 7) }, (_, i) =>
        `<div class="cal-grid cal-week" role="row">${cells.slice(i * 7, i * 7 + 7).join('')}</div>`).join('');

    title.textContent = `${year} 年 ${month + 1} 月`;
    renderedMonth = `${year}-${month}`;
  }

  /** 只更新选中态（不重建 DOM） */
  function syncSelection() {
    const selectedK = dateKey(state.selected);
    grid.querySelectorAll('button.cal-cell').forEach(btn => {
      const on = btn.dataset.date === selectedK;
      btn.classList.toggle('is-selected', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      btn.tabIndex = on ? 0 : -1;
    });
  }

  /** 更新详情 */
  function renderDetail() {
    detail.innerHTML = detailHtml(selectedInfo(state.selected), state.selected);
  }

  /** 月份变化时同步一次 */
  function syncMonth() {
    const key = `${state.cursor.getFullYear()}-${state.cursor.getMonth()}`;
    if (key !== renderedMonth) renderMonth();
    else syncSelection();
  }

  /** 选中某天：同月只更新选中态与详情，跨月才重建网格 */
  function selectDate(date, { focus = true } = {}) {
    state.selected = date;
    state.cursor = new Date(date.getFullYear(), date.getMonth(), 1);
    syncMonth();
    renderDetail();
    if (focus) {
      const btn = grid.querySelector(`button[data-date="${dateKey(date)}"]`);
      if (btn) btn.focus({ preventScroll: true });
    }
  }

  /** 切换月份时保留「几号」；目标月没有该日则取当月最后一天 */
  function shiftMonth(step) {
    const day = state.selected.getDate();
    const target = new Date(state.cursor.getFullYear(), state.cursor.getMonth() + step, 1);
    const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    const date = new Date(target.getFullYear(), target.getMonth(), Math.min(day, maxDay));
    state.cursor = target;
    state.selected = date;
    syncMonth();
    renderDetail();
  }

  /** 回到今天 */
  function goToday() {
    const today = new Date();
    state.cursor = new Date(today.getFullYear(), today.getMonth(), 1);
    state.selected = today;
    syncMonth();
    renderDetail();
  }

  // ---------- 事件：全部委托到根节点 ----------
  function onClick(event) {
    const nav = event.target.closest('[data-cal-nav]');
    if (nav) {
      const step = Number(nav.dataset.calNav);
      if (step === 0) goToday();
      else shiftMonth(step);
      nav.focus({ preventScroll: true });
      return;
    }
    const dayBtn = event.target.closest('button[data-cal-day]');
    if (dayBtn) {
      const date = new Date(state.cursor.getFullYear(), state.cursor.getMonth(), Number(dayBtn.dataset.calDay));
      selectDate(date, { focus: false });
      dayBtn.focus({ preventScroll: true });
      return;
    }
    if (event.target.closest('[data-cal-fill]')) {
      if (typeof window.TJOpenForm === 'function') window.TJOpenForm();
    }
  }

  /** 键盘：方向键 / Home / End / PageUp / PageDown */
  function onKeydown(event) {
    const btn = event.target.closest('button[data-date]');
    if (!btn) return;
    const current = new Date(btn.dataset.date.replace(/-/g, '/'));
    let next = null;
    switch (event.key) {
      case 'ArrowLeft': next = new Date(current.getFullYear(), current.getMonth(), current.getDate() - 1); break;
      case 'ArrowRight': next = new Date(current.getFullYear(), current.getMonth(), current.getDate() + 1); break;
      case 'ArrowUp': next = new Date(current.getFullYear(), current.getMonth(), current.getDate() - 7); break;
      case 'ArrowDown': next = new Date(current.getFullYear(), current.getMonth(), current.getDate() + 7); break;
      case 'Home': next = new Date(current.getFullYear(), current.getMonth(), current.getDate() - current.getDay()); break;
      case 'End': next = new Date(current.getFullYear(), current.getMonth(), current.getDate() + (6 - current.getDay())); break;
      case 'PageUp': next = new Date(current.getFullYear(), current.getMonth() - 1, current.getDate()); break;
      case 'PageDown': next = new Date(current.getFullYear(), current.getMonth() + 1, current.getDate()); break;
      default: return;
    }
    event.preventDefault();
    if (!next) return;
    // 跨月时把目标月的最后一天作为落点，避免溢出到下月
    const maxDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    if (next.getDate() > maxDay) next = new Date(next.getFullYear(), next.getMonth(), maxDay);
    selectDate(next);
  }

  /** 命盘重算后刷新（离开工具时自动摘掉监听） */
  function onProfileReady() {
    if (!root.isConnected) {
      window.removeEventListener('tj:profile-ready', onProfileReady);
      return;
    }
    const fresh = getCtx();
    if (fillBtn) fillBtn.textContent = fresh ? '切换生辰' : '填写生辰';
    renderDetail();
  }

  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKeydown);
  window.addEventListener('tj:profile-ready', onProfileReady);

  dispose = () => {
    root.removeEventListener('click', onClick);
    root.removeEventListener('keydown', onKeydown);
    window.removeEventListener('tj:profile-ready', onProfileReady);
    dispose = null;
  };

  renderMonth();
  renderDetail();

  // AI 面板：只挂一次，选中日变化时通过 getSource 读取最新状态
  const aiBox = root.querySelector('#twCalAI');
  if (aiBox) {
    attachToolAI({
      root: aiBox,
      typeLabel: '万年历流日',
      getSource: () => {
        const info = selectedInfo(state.selected);
        const base = `所选日期：${dateKey(state.selected)}（${info.gz.gz}日，农历${info.lunar ? info.lunar.label : ''}${info.term ? `，${info.term}` : ''}）。`;
        return info.copy
          ? `${base}个人流日：${info.copy.headline || ''} ${(info.copy.sections || []).map(s => `${s.k}：${s.v}`).join(' ')}`
          : `${base}通用干支日历查询。`;
      },
    });
  }
}
