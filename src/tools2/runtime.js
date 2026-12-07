/**
 * Tools 2.0 shared runtime helpers.
 * Re-exports attachToolAI for western-view.js and tool renderers, plus
 * modal mount and HTML formatting helpers.
 */

import { esc } from './escape.js';

export { attachToolAI } from './ai-insight.js';
export { esc, escHtml, escWithBreaks } from './escape.js';

/* 旧版工具（horoscope / mbti 等）仍通过这些辅助函数渲染页头与提示。
   保留最小实现，避免工具链与审计脚本因命名导出缺失而中断。 */
export function masthead(tool = {}, { sub = '' } = {}) {
  const kicker = esc(tool.kicker || tool.name || '');
  const title = esc(tool.title || tool.name || '');
  return '<div class="tw-head"><div>' +
    (kicker ? '<span class="tw-kicker">' + kicker + '</span>' : '') +
    (title ? '<h2 class="tw-title">' + title + '</h2>' : '') +
    (sub ? '<p class="tw-sub">' + esc(sub) + '</p>' : '') +
    '</div></div>';
}

export function notice(html = '') {
  return '<div class="tw-note">' + String(html) + '</div>';
}

export function getToolModalNodes() {
  return {
    modal: document.getElementById('toolModal'),
    content: document.getElementById('toolModalContent'),
  };
}

export function setToolModalFullscreen(enabled) {
  const modal = document.getElementById('toolModal');
  if (!modal) return;
  modal.classList.toggle('cal-fullscreen', Boolean(enabled));
}
