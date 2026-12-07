/**
 * WEN Ask Chat Controller (#aiSheet).
 * - 支持整页形态（body.wen-page + #aiSheet.open.wen-sheet）与浮层形态。
 * - 默认走免密钥「内置模型」流式回答，可在 AI 设置里切换服务商。
 * - 对话流使用 .wc-* 结构渲染，样式集中在 chat-master.css。
 */

import {
  streamAskAnswer,
  providerNeedsKey,
  getProvider,
  PROVIDER_META,
  modelLabel,
} from '../ai/index.js';
import {
  KBSearch,
  smartAnswer,
  buildBaziContext,
  buildWesternContext,
} from '../ai/smart-answer.js';
import { generateAnswerFallback } from '../ai/fallback.js';
import { getCtx } from '../state/context.js';
import { masterAvatarMarkup } from '../character/chat-master.js';
import {
  currentGuideKey,
  guideIdentity,
  guideOpening,
  guideStarters,
  guideLocalFlavor,
  buildGuideVoicePrompt,
} from '../character/guide-voice.js';
import { renderRouteButtons } from '../render/ai.js';
import { getApiKey, getAiPrefs, toggleAISettings } from './ai-settings.js';
import { focusSafely } from './focus.js';
import { esc, escWithBreaks } from '../tools2/escape.js';

let currentBasis = 'eastern';
let isStreaming = false;
let activeController = null;
let returnFocusEl = null;
let uiWired = false;
// 用户往上翻看历史时不再强行拽回底部，改用「回到最新」按钮。
let autoStick = true;

// 提问灵感由引路人专长决定，见 character/guide-voice.js 的 guideStarters()。

/* ------------------------------------------------------------
   工具函数
   ------------------------------------------------------------ */

function getHistory() {
  if (!Array.isArray(window._aiConversation)) {
    window._aiConversation = [];
  }
  return window._aiConversation;
}

function nowLabel() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function setLiveStatus(text) {
  const el = document.getElementById('aiLiveStatus');
  if (el) el.textContent = text;
}

function threadEl() {
  return document.getElementById('askResult');
}

function bindThreadScroll() {
  const body = threadEl();
  if (!body || body.dataset.wcBound === '1') return;
  body.dataset.wcBound = '1';
  body.addEventListener('scroll', () => {
    const gap = body.scrollHeight - body.scrollTop - body.clientHeight;
    autoStick = gap < 56;
    toggleJump(gap > 240);
  }, { passive: true });
}

function toggleJump(show) {
  const btn = document.getElementById('wcJump');
  if (!btn) return;
  if (btn.hidden === !show) return;
  btn.hidden = !show;
}

function scrollThread({ force = false } = {}) {
  const body = threadEl();
  if (!body) return;
  if (!force && !autoStick) return;
  requestAnimationFrame(() => {
    body.scrollTop = body.scrollHeight;
    toggleJump(false);
  });
}

function syncSendState() {
  const input = document.getElementById('askInput');
  const send = document.querySelector('#aiSheet .ai-send');
  if (!send) return;
  // 打字时保持「已就绪」的高亮，发送后立刻回落。
  send.classList.toggle('is-ready', !!String(input?.value || '').trim());
}

function syncContextBanner() {
  // 顶部副标题标明此刻由哪位引路人代行口吻（与气泡署名同源）。
  const guide = guideIdentity(currentGuideKey());
  const subEl = document.querySelector('#aiSheet .ai-identity-subtitle');
  if (subEl) {
    const shortRole = String(guide.focus || '').split(' · ')[0];
    subEl.textContent = shortRole ? `${guide.name} · ${shortRole}` : `${guide.name} · 同行`;
  }

  const el = document.getElementById('aiContext');
  if (!el) return;
  const ctx = getCtx();
  const provider = getProvider();
  const providerName = PROVIDER_META[provider]?.name || 'Google Gemini';

  if (currentBasis === 'western') {
    const w = window.__w3dData;
    const sun = w?.astro?.sun?.name || w?.horo?.sunName || '';
    const moon = w?.astro?.moon?.name || '';
    const asc = w?.astro?.asc?.name || '';
    const summary = sun
      ? `太阳${sun}${moon ? ` · 月亮${moon}` : ''}${asc ? ` · 上升${asc}` : ''}`
      : '请先生成个人报告，获取精准本命星盘依据';
    el.innerHTML = `<span>西方星相</span><b>${esc(summary)}</b>`;
  } else {
    const dg = ctx?.dg && ctx?.dw ? `${ctx.dg}${ctx.dw}` : '';
    const ys = ctx?.wx?.ys ? `用神${ctx.wx.ys}` : '';
    const dy = ctx?.cDy ? `大运${ctx.cDy.g || ''}${ctx.cDy.z || ''}` : '';
    const summary = dg
      ? [dg, ys, dy].filter(Boolean).join(' · ')
      : '请先生成个人报告，获取精准四柱命盘依据';
    el.innerHTML = `<span>东方命理</span><b>${esc(summary)}</b>`;
  }
  el.title = `当前回答服务商：${providerName}`;
}

function buildSystemPrompt(basis) {
  const ctx = getCtx();
  const prefs = getAiPrefs();
  const isWestern = basis === 'western';
  const guideKey = currentGuideKey();
  const chartText = ctx
    ? (isWestern ? buildWesternContext(ctx) : buildBaziContext(ctx))
    : '用户尚未填写个人出生信息，请基于通用视角给出温和、清醒、可落地的建议，绝不编造命盘或星盘数据。';

  const toneNote = prefs.natural
    ? '语言自然温暖、像一位清醒可靠的朋友面对面聊天，少堆砌术语，先接住对方情绪再给实操建议。'
    : '语言清晰条理、逻辑严谨，先给核心结论再分点阐述依据与行动建议。';
  const lengthNote = prefs.length === 'short'
    ? '回答精炼直接，控制在 140～220 字之间。'
    : '回答详略得当，控制在 240～420 字之间，可适当分段。';

  const role = isWestern
    ? '你精通现代西方占星学、本命星盘与毕达哥拉斯生命灵数。'
    : '你精通东方传统四柱八字、五行生克、紫微斗数与大运流年。';

  return `${role}
${buildGuideVoicePrompt(guideKey, basis)}
${toneNote}
${lengthNote}
语气以上面这位引路人为准：通用偏好里「先接住情绪」或「分点阐述」这类说法若与他的性格不合，就不必照做；只沿用长度要求。
安全与事实边界：
1. 只依据下方提供的真实命盘/星盘数据作答，严禁凭空编造未提供的干支、星位或经历。
2. 不把推演说成宿命定论，不制造焦虑或恐吓；强调人的主动选择与现实行动更重要。
3. 涉及医疗、投资、法律或重大人生决策时，提醒用户结合现实信息并咨询专业人士。
4. 直接输出纯文本分段，不要使用过多 Markdown 标题符号。

【当前参考依据】
${chartText}`;
}

/* ------------------------------------------------------------
   开场白
   ------------------------------------------------------------ */

function chartStatusText() {
  const hasChart = currentBasis === 'western'
    ? !!(window.__w3dData?.astro?.sun?.name || window.__w3dData?.horo?.sunName)
    : !!(getCtx()?.dg);
  const basisName = currentBasis === 'western' ? '西方星相' : '东方命理';
  // 具体命盘摘要已经在顶部 chip 里，这里只说「准备好了没」。
  return `${basisName} · ${hasChart ? '命盘已载入' : '待补充出生信息'}`;
}

function greetingByHour() {
  const h = new Date().getHours();
  if (h < 5) return '夜深了';
  if (h < 11) return '早上好';
  if (h < 14) return '中午好';
  if (h < 18) return '下午好';
  return '晚上好';
}

function renderWelcomeIfEmpty() {
  const body = threadEl();
  if (!body || body.children.length > 0) return;

  const guideKey = currentGuideKey();
  const prompts = guideStarters(guideKey, currentBasis);
  const opening = guideOpening(guideKey, greetingByHour());
  const starters = prompts.map((p) => `
    <button type="button" class="wc-starter" data-starter-q="${esc(p.q)}">
      <span class="wc-starter-tag">${esc(p.tag)}</span>
      <span class="wc-starter-text">${esc(p.q)}</span>
      <span class="wc-starter-go" aria-hidden="true">→</span>
    </button>`).join('');

  body.innerHTML = `
    <section class="wc-welcome">
      <span class="wc-welcome-kicker">${esc(chartStatusText())}</span>
      <h2 class="wc-welcome-title">${esc(opening.title)}</h2>
      <p class="wc-welcome-sub">${esc(opening.sub)}</p>
      <div class="wc-starters" role="group" aria-label="提问灵感">${starters}</div>
    </section>
  `;
  autoStick = true;
  toggleJump(false);
  // 只有开场白时把内容竖向居中，避免下方留一大块空白。
  body.classList.add('is-welcome');
}

function clearWelcome() {
  threadEl()?.querySelector('.wc-welcome')?.remove();
  threadEl()?.classList.remove('is-welcome');
}

/* ------------------------------------------------------------
   消息渲染
   ------------------------------------------------------------ */

function appendUserBubble(question) {
  const body = threadEl();
  if (!body) return;
  clearWelcome();
  const wrap = document.createElement('article');
  wrap.className = 'wc-turn wc-turn-user';
  wrap.innerHTML = `
    <div class="wc-user-bubble">${escWithBreaks(question)}</div>
    <div class="wc-time">${nowLabel()}</div>
  `;
  body.appendChild(wrap);
  scrollThread({ force: true });
}

function createAssistantTurn(providerTag) {
  const body = threadEl();
  if (!body) return null;
  clearWelcome();
  const basisWord = currentBasis === 'western' ? '星盘' : '命盘';
  const wrap = document.createElement('article');
  const guide = guideIdentity(currentGuideKey());
  wrap.className = 'wc-turn wc-turn-ai';
  wrap.innerHTML = `
    <div class="wc-avatar" aria-hidden="true">${masterAvatarMarkup()}</div>
    <div class="wc-ai">
      <div class="wc-ai-head">
        <span class="wc-ai-name">${esc(guide.name)}</span>
        <span class="wc-ai-guide" title="问问大师借这位引路人的口吻作答">· 问问大师</span>
        ${providerTag ? `<span class="wc-ai-model">${esc(providerTag)}</span>` : ''}
      </div>
      <div class="wc-bubble wc-bubble-ai">
        <div class="wc-typing" role="status">
          <span class="wc-typing-dots" aria-hidden="true"><i class="wc-typing-dot"></i><i class="wc-typing-dot"></i><i class="wc-typing-dot"></i></span>
          <span class="wc-typing-hint">${esc(guide.name)}正在对照你的${basisWord}…</span>
        </div>
      </div>
      <div class="wc-ai-foot"></div>
    </div>
  `;
  body.appendChild(wrap);
  scrollThread({ force: true });
  return wrap;
}

function stopThinking(turnEl) {
  turnEl?.querySelector('.wc-typing')?.remove();
}

function ensureTextEl(turnEl) {
  stopThinking(turnEl);
  const bubble = turnEl.querySelector('.wc-bubble-ai');
  let el = bubble.querySelector('.wc-ai-text');
  if (!el) {
    el = document.createElement('div');
    el.className = 'wc-ai-text';
    bubble.appendChild(el);
  }
  return el;
}

function turnTimeLabel(turnEl, extraButtons = []) {
  const foot = turnEl.querySelector('.wc-ai-foot');
  if (!foot) return;
  foot.innerHTML = extraButtons.map((b) => (
    `<button type="button"${b.attr}>${esc(b.label)}</button>`
  )).join('') + `<span class="wc-foot-time">${nowLabel()}</span>`;
  foot.classList.add('is-on');
}

function renderSmartAnswerCard(turnEl, result) {
  if (!turnEl || !result) return;
  const textEl = ensureTextEl(turnEl);
  const parts = (result.sections || []).map((s) => (
    `<p><b>${esc(s.title)}：</b>${escWithBreaks(s.content)}</p>`
  )).join('');
  const routesHtml = result.links?.length ? renderRouteButtons(result.links, '前往报告查看') : '';
  const relatedHtml = result.related?.length
    ? `<div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:6px">${result.related.slice(0, 3).map((r) => (
      `<button type="button" class="wc-related-chip" data-starter-q="${esc(r.q)}">${esc(r.q)}</button>`
    )).join('')}</div>`
    : '';
  textEl.innerHTML = parts + routesHtml + relatedHtml;
  turnTimeLabel(turnEl, [
    { label: '复制', attr: ' data-wc-copy' },
  ]);
  scrollThread({ force: true });
}

function renderStreamError(turnEl, question, errMessage) {
  if (!turnEl) return;
  stopThinking(turnEl);
  const bubble = turnEl.querySelector('.wc-bubble-ai');
  if (!bubble) return;
  bubble.classList.add('is-error');
  bubble.innerHTML = `
    <div class="wc-error-msg">${esc(errMessage || '连接 AI 服务失败，请稍后重试。')}</div>
    <div class="wc-error-actions">
      <button type="button" class="is-primary" data-ask-retry="${esc(question)}">重试</button>
      <button type="button" data-ask-local="${esc(question)}">用本地命盘解读</button>
      ${/API Key|密钥|未配置/i.test(errMessage) ? '<button type="button" data-ask-open-settings>打开 AI 设置</button>' : ''}
    </div>
  `;
  turnTimeLabel(turnEl);
  scrollThread({ force: true });
}

function runLocalFallbackInto(turnEl, question) {
  if (!turnEl) return;
  const bubble = turnEl.querySelector('.wc-bubble-ai');
  bubble?.classList.remove('is-error');
  const textEl = ensureTextEl(turnEl);
  textEl.innerHTML = '';
  generateAnswerFallback(question, getCtx() || {}, textEl);
  applyGuideFlavor(textEl, currentGuideKey());
  turnTimeLabel(turnEl, [{ label: '复制', attr: ' data-wc-copy' }]);
  scrollThread({ force: true });
}

/**
 * 本地兜底是固定模板，这里只补上引路人的开口与署名，
 * 让切到本地解读时语气不断档。
 */
function applyGuideFlavor(rootEl, guideKey) {
  if (!rootEl) return;
  const flavor = guideLocalFlavor(guideKey);
  rootEl.querySelectorAll('.ai-dialogue-label').forEach((label) => {
    label.textContent = flavor.label;
  });
  rootEl.querySelectorAll('.ai-dialogue-text').forEach((block) => {
    const label = block.querySelector('.ai-dialogue-label');
    if (!label || block.querySelector('.gd-lead')) return;
    label.insertAdjacentHTML('afterend', `<span class="gd-lead">${esc(flavor.lead)}</span>`);
    block.insertAdjacentHTML('beforeend', `<span class="gd-tail">${esc(flavor.tail)}</span>`);
  });
}

/* ------------------------------------------------------------
   事件绑定
   ------------------------------------------------------------ */

function wireAskSheetOnce() {
  if (uiWired) return;
  uiWired = true;

  const input = document.getElementById('askInput');

  bindThreadScroll();

  document.getElementById('wcJump')?.addEventListener('click', () => {
    autoStick = true;
    scrollThread({ force: true });
  });

  if (input) {
    input.addEventListener('input', () => {
      input.style.height = 'auto';
      input.style.height = `${Math.min(input.scrollHeight, 108)}px`;
      syncSendState();
      aiOnInputSuggest(input.value);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        doAskCustom();
      }
    });
  }
  syncSendState();

  threadEl()?.addEventListener('click', async (e) => {
    const copyBtn = e.target.closest('[data-wc-copy]');
    if (copyBtn) {
      const turnEl = copyBtn.closest('.wc-turn-ai');
      const text = turnEl?.querySelector('.wc-ai-text')?.innerText?.trim() || '';
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        copyBtn.textContent = '已复制';
        setTimeout(() => { copyBtn.textContent = '复制'; }, 1600);
      } catch {
        copyBtn.textContent = '复制失败';
        setTimeout(() => { copyBtn.textContent = '复制'; }, 1600);
      }
      return;
    }
    const starter = e.target.closest('[data-starter-q]');
    if (starter) {
      doAsk(starter.dataset.starterQ);
      return;
    }
    const retryBtn = e.target.closest('[data-ask-retry]');
    if (retryBtn) {
      doAsk(retryBtn.dataset.askRetry, { skipLocalMatch: true });
      return;
    }
    const localBtn = e.target.closest('[data-ask-local]');
    if (localBtn) {
      const turnEl = localBtn.closest('.wc-turn-ai');
      if (turnEl) runLocalFallbackInto(turnEl, localBtn.dataset.askLocal);
      return;
    }
    if (e.target.closest('[data-ask-open-settings]')) {
      toggleAISettings(true);
    }
  });

  const suggestBox = document.getElementById('aiSuggest');
  if (suggestBox) {
    suggestBox.addEventListener('click', (e) => {
      const item = e.target.closest('[data-suggest-q]');
      if (!item) return;
      const q = item.dataset.suggestQ;
      suggestBox.innerHTML = '';
      suggestBox.classList.remove('show');
      if (input) input.value = '';
      syncSendState();
      doAsk(q);
    });
  }
}

/* ------------------------------------------------------------
   依据切换
   ------------------------------------------------------------ */

export function setAiBasis(basis = 'eastern') {
  currentBasis = basis === 'western' ? 'western' : 'eastern';
  const eastBtn = document.getElementById('aiBasisEastern');
  const westBtn = document.getElementById('aiBasisWestern');
  if (eastBtn) {
    const on = currentBasis === 'eastern';
    eastBtn.classList.toggle('active', on);
    eastBtn.setAttribute('aria-checked', on ? 'true' : 'false');
    eastBtn.tabIndex = on ? 0 : -1;
  }
  if (westBtn) {
    const on = currentBasis === 'western';
    westBtn.classList.toggle('active', on);
    westBtn.setAttribute('aria-checked', on ? 'true' : 'false');
    westBtn.tabIndex = on ? 0 : -1;
  }
  syncContextBanner();
  const body = threadEl();
  if (body && body.querySelector('.wc-welcome')) {
    body.innerHTML = '';
    renderWelcomeIfEmpty();
  }
}

/* ------------------------------------------------------------
   开关
   ------------------------------------------------------------ */

export function openAskPage() {
  wireAskSheetOnce();
  const sheet = document.getElementById('aiSheet');
  const overlay = document.getElementById('aiOverlay');
  if (!sheet) return;

  returnFocusEl = document.activeElement;
  syncContextBanner();
  renderWelcomeIfEmpty();
  autoStick = true;
  toggleJump(false);

  const inReport = document.body.classList.contains('report-active');
  if (inReport) {
    document.body.classList.add('wen-page');
    document.body.dataset.resultView = 'wen';
    sheet.classList.add('wen-sheet');
    document.querySelectorAll('#tabBar .tab-item').forEach((btn) => {
      btn.classList.remove('active');
      btn.setAttribute('aria-current', 'false');
    });
    const aiFab = document.getElementById('aiFab');
    if (aiFab) {
      aiFab.classList.add('active');
      aiFab.setAttribute('aria-current', 'page');
    }
  } else if (overlay) {
    overlay.classList.add('open');
  }

  sheet.removeAttribute('inert');
  sheet.setAttribute('aria-hidden', 'false');
  sheet.classList.add('open');
  syncSendState();

  requestAnimationFrame(() => {
    focusSafely(document.getElementById('askInput') || document.getElementById('aiTitleText'));
  });
}

export function closeAskPage({ silent = false } = {}) {
  const sheet = document.getElementById('aiSheet');
  const overlay = document.getElementById('aiOverlay');
  if (activeController) {
    try { activeController.abort(); } catch { /* ignore */ }
    activeController = null;
  }
  isStreaming = false;
  if (sheet) {
    sheet.classList.remove('open', 'wen-sheet');
    sheet.setAttribute('aria-hidden', 'true');
    sheet.setAttribute('inert', '');
  }
  overlay?.classList.remove('open');
  document.body.classList.remove('wen-page');
  const aiFab = document.getElementById('aiFab');
  if (aiFab) {
    aiFab.classList.remove('active');
    aiFab.setAttribute('aria-current', 'false');
  }
  if (!silent && returnFocusEl?.isConnected) {
    focusSafely(returnFocusEl);
  }
  returnFocusEl = null;
}

export function openAsk() {
  const sheet = document.getElementById('aiSheet');
  if (sheet?.classList.contains('open') && document.body.classList.contains('wen-page')) {
    return;
  }
  openAskPage();
}

export function closeAsk() {
  const wasWenPage = document.body.classList.contains('wen-page');
  closeAskPage();
  if (wasWenPage && document.body.classList.contains('report-active')) {
    const activeSec = document.querySelector('#p2Inner .sec.active')?.id || 's-ming';
    window.TJOpenResultView?.(activeSec);
  }
}

export function newAskChat() {
  if (activeController) {
    try { activeController.abort(); } catch { /* ignore */ }
    activeController = null;
  }
  isStreaming = false;
  window._aiConversation = [];
  const body = threadEl();
  if (body) {
    body.innerHTML = '';
    renderWelcomeIfEmpty();
  }
  const input = document.getElementById('askInput');
  if (input) {
    input.value = '';
    input.style.height = 'auto';
  }
  syncSendState();
  autoStick = true;
  toggleJump(false);
  setLiveStatus('已开启新的对话');
  focusSafely(input || document.getElementById('aiTitleText'));
}

/* ------------------------------------------------------------
   输入联想
   ------------------------------------------------------------ */

export function aiOnInputSuggest(val) {
  const box = document.getElementById('aiSuggest');
  if (!box) return;
  const raw = typeof val === 'string'
    ? val
    : (val?.target && typeof val.target.value === 'string'
      ? val.target.value
      : (document.getElementById('askInput')?.value || ''));
  const q = String(raw || '').trim();
  if (q.length < 2) {
    box.innerHTML = '';
    box.classList.remove('show');
    return;
  }
  const list = KBSearch.suggest(q, 3) || [];
  if (!list.length) {
    box.innerHTML = '';
    box.classList.remove('show');
    return;
  }
  box.innerHTML = list.map((item) => (
    `<button type="button" class="ai-suggest-item" data-suggest-q="${esc(item.q)}">${esc(item.q)}</button>`
  )).join('');
  box.classList.add('show');
}

/* ------------------------------------------------------------
   提问
   ------------------------------------------------------------ */

export async function doAsk(question, { skipLocalMatch = false } = {}) {
  const q = String(question || '').trim();
  if (!q) return;
  if (isStreaming && activeController) {
    try { activeController.abort(); } catch { /* ignore */ }
  }

  wireAskSheetOnce();
  syncContextBanner();
  appendUserBubble(q);
  autoStick = true;

  const ctx = getCtx();
  const history = getHistory();

  // 短术语（如「用神是什么」）先用本地词典秒答，不必等模型。
  if (!skipLocalMatch && ctx && currentBasis === 'eastern') {
    const quick = smartAnswer(q, ctx);
    if (quick && quick.kind === 'term') {
      const turnEl = createAssistantTurn('命理词典');
      renderSmartAnswerCard(turnEl, quick);
      history.push({ role: 'user', content: q });
      history.push({
        role: 'assistant',
        content: (quick.sections || []).map((s) => `${s.title}：${s.content}`).join('\n'),
      });
      return;
    }
  }

  const provider = getProvider();
  const key = getApiKey(provider);
  // 气泡上方显示「服务名」而不是内部 id，用户不需要知道 provider key。
  const label = PROVIDER_META[provider]?.name || modelLabel(provider);
  const turnEl = createAssistantTurn(label);
  if (!turnEl) return;

  if (providerNeedsKey(provider) && !key) {
    renderStreamError(
      turnEl,
      q,
      `当前选择的服务商「${PROVIDER_META[provider]?.name || provider}」尚未配置 API Key。你可以在 AI 设置中填写密钥、切回免密钥的内置模型，或直接使用本地命盘解读。`
    );
    return;
  }

  const body = threadEl();
  const systemPrompt = buildSystemPrompt(currentBasis);
  const chartContext = ctx
    ? (currentBasis === 'western' ? buildWesternContext(ctx) : buildBaziContext(ctx))
    : '';
  const aiPrefs = getAiPrefs();
  const priorTurns = history.slice(-8);

  isStreaming = true;
  activeController = new AbortController();
  setLiveStatus(`${guideIdentity(currentGuideKey()).name}正在回答…`);

  let fullText = '';
  try {
    const result = await streamAskAnswer({
      apiKey: key,
      systemPrompt,
      chartContext,
      question: q,
      aiPrefs,
      previousTurns: priorTurns,
      signal: activeController.signal,
      onDelta(latestText) {
        if (typeof latestText !== 'string') return;
        fullText = latestText;
        const textEl = ensureTextEl(turnEl);
        textEl.classList.add('is-streaming');
        textEl.innerHTML = escWithBreaks(fullText);
        scrollThread();
      },
    });

    const finalText = typeof result === 'string'
      ? result.trim()
      : String(result?.text || fullText || '').trim();

    if (finalText) {
      const textEl = ensureTextEl(turnEl);
      textEl.classList.remove('is-streaming');
      textEl.innerHTML = escWithBreaks(finalText);
      turnTimeLabel(turnEl, [{ label: '复制', attr: ' data-wc-copy' }]);
      history.push({ role: 'user', content: q });
      history.push({ role: 'assistant', content: finalText });
      if (history.length > 20) history.splice(0, history.length - 20);
      setLiveStatus('回答完成');
    } else {
      renderStreamError(turnEl, q, '未能获取到有效回复，请重试或使用本地命盘解读。');
    }
  } catch (err) {
    if (err?.name === 'AbortError') return;
    renderStreamError(turnEl, q, err?.message || 'AI 服务连接失败，请稍后重试。');
    setLiveStatus('回答未能完成');
  } finally {
    isStreaming = false;
    activeController = null;
    turnEl?.querySelector('.wc-ai-text')?.classList.remove('is-streaming');
    if (body) scrollThread();
  }
}

export function doAskCustom() {
  const input = document.getElementById('askInput');
  const suggestBox = document.getElementById('aiSuggest');
  if (!input) return;
  const q = input.value.trim();
  if (!q) return;
  input.value = '';
  input.style.height = 'auto';
  if (suggestBox) {
    suggestBox.innerHTML = '';
    suggestBox.classList.remove('show');
  }
  syncSendState();
  doAsk(q);
}
