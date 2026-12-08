/**
 * 答案之书（Tools 2.0）
 * ------------------------------------------------------------
 * 一个不依赖命盘的「翻页启发」工具：写下或默念问题，翻开一页答案，
 * 觉得对味就收藏起来。
 *
 * 设计要点：
 *   1. 两个视图（提问 / 我的收藏）用同一套状态机切换，不整页重绘，
 *      切视图时输入的问题不丢。
 *   2. 收藏跨会话保存：v2 为主存储，v1（tj_answerbook_saved）作为
 *      历史回退读取路径一起展示，删除时按「来源 + 下标」精确命中，
 *      不会因为两条记录时间戳相同而误删。
 *   3. 无障碍：输入有可见 label、结果区是 aria-live、收藏面板是
 *      role=region + 焦点管理、删除按钮有可读名称、动效尊重
 *      prefers-reduced-motion。
 */

import { attachToolAI } from './ai-insight.js';
import { esc } from './escape.js';

/** 答案池：每条都是「可以自己往里读」的启发句，不是预言 */
const ANSWER_LINES = [
  '先把手头最重要的一件事做完，答案自然会清晰。',
  '现在不是仓促拍板的最佳时机，再多观察三天。',
  '把标准放低一格，把行动提前一步。',
  '你心里已经偏向那个更真诚的选项了，相信它。',
  '先问清楚对方的真实底线，再决定要不要让步。',
  '主动开口沟通，比在心里反复推演省力十倍。',
  '这件小事值得试一次，最坏结果也在你可控范围内。',
  '把注意力收回到自己能掌控的 20% 上。',
  '适当拒绝消耗你的人和事，好运才会腾出位置。',
  '先做小成本验证，看到反馈再加码。',
  '换一个时间、换一种语气再谈，结果会完全不同。',
  '别急着证明自己，先安静把成果做出来。',
  '你需要一顿好饭、一场好觉，而不是继续焦虑。',
  '这次机会偏向长期主义，耐心一点更有回报。',
  '把复杂问题拆成今天就能完成的 15 分钟小动作。',
  '顺势借力，找一位有经验的人聊十分钟。',
  '暂停不是放弃，是为了看清真正的方向。',
  '诚实面对自己的感受，别再用「应该」勉强自己。',
  '时机正在靠近，请把准备工作提前收尾。',
  '保留备选方案，你就拥有说「不」的底气。',
  '轻装上阵，放下那件已经无法改变的旧事。',
  '值得期待，但请稳住节奏，不要透支精力。',
  '重点不在速度，而在方向是否与你的核心一致。',
  '现在就迈出第一步，行动本身会带来新的线索。',
];

/** 主存储与历史回退 */
const LS_SAVED_V2 = 'tj_answerbook_saved_v2';
const LS_SAVED_V1 = 'tj_answerbook_saved';

/** 卸载上一次打开时注册的监听器 */
let dispose = null;

function readList(key) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(raw) ? raw.filter(item => item && typeof item === 'object') : [];
  } catch (_) {
    return [];
  }
}

function writeList(key, list) {
  try { localStorage.setItem(key, JSON.stringify(list)); } catch (_) { /* 隐私模式下忽略 */ }
}

/** 收藏列表：v2 为主，v1 作为历史回退一起展示（带来源标记，便于精确删除） */
function loadSaved() {
  return [
    ...readList(LS_SAVED_V2).map((item, index) => ({ item, source: 'v2', index })),
    ...readList(LS_SAVED_V1).map((item, index) => ({ item, source: 'v1', index })),
  ];
}

/** 按来源 + 下标删除，避免同刻记录互相误删 */
function removeSaved(source, index) {
  const key = source === 'v1' ? LS_SAVED_V1 : LS_SAVED_V2;
  const list = readList(key);
  if (index < 0 || index >= list.length) return;
  list.splice(index, 1);
  writeList(key, list);
}

/** 收藏当前答案（主存储） */
function saveEntry(entry) {
  const list = readList(LS_SAVED_V2);
  const already = list.some(item => item && item.text === entry.text && item.at === entry.at);
  if (already) return list.length;
  list.unshift(entry);
  writeList(LS_SAVED_V2, list);
  return list.length;
}

function formatTime(ts) {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * 渲染答案之书。
 * @param {HTMLElement} root 工具容器（#toolModalContent）
 */
export function renderAnswerBookTool(root) {
  if (dispose) { dispose(); dispose = null; }

  const state = {
    view: 'ask',        // 'ask' | 'saved'
    question: '',
    answer: '',
    answeredAt: 0,
    saved: false,       // 当前答案是否已收藏
    recent: [],        // 最近抽过的句子（短期不重复）
    returnFocus: null, // 从收藏面板返回时的焦点落点
  };

  root.innerHTML = `
    <div class="tw-shell ab-shell">
      <div class="tw-head ab-head" data-head="ask">
        <div class="ab-head-main">
          <span class="tw-kicker">BOOK OF ANSWERS</span>
          <h2 class="tw-title">答案之书</h2>
          <p class="tw-sub">静下心默念一个正在犹豫的问题，然后翻开属于此刻的一页启发。</p>
        </div>
        <button type="button" class="tw-btn tw-btn-ghost ab-saved-entry" id="twABSaved">我的收藏</button>
      </div>

      <div class="tw-head ab-head" data-head="saved" hidden>
        <div class="ab-head-main">
          <span class="tw-kicker">SAVED PAGES</span>
          <h2 class="tw-title">我的收藏</h2>
          <p class="tw-sub">留住那些当时打动你的句子。</p>
        </div>
        <button type="button" class="tw-btn tw-btn-ghost ab-saved-entry" id="twABBack">返回答案之书</button>
      </div>

      <div class="ab-view" data-view="ask">
        <div class="tw-card ab-ask">
          <div class="tw-field">
            <label for="twABQ">写下或默念你的问题（可选）</label>
            <input id="twABQ" class="tw-input" maxlength="80" placeholder="例如：这件事我应该再争取一次吗？">
          </div>
          <button type="button" class="tw-btn ab-open" id="twABOpen">翻开答案之书</button>
        </div>
        <div id="twABOut" aria-live="polite"></div>
        <div id="twABAI"></div>
      </div>

      <div class="ab-view" data-view="saved" hidden>
        <div class="tw-card tw-ab-saved">
          <div class="tw-ab-saved-list"></div>
        </div>
      </div>
    </div>`;

  const viewAsk = root.querySelector('[data-view="ask"]');
  const viewSaved = root.querySelector('[data-view="saved"]');
  const questionInput = root.querySelector('#twABQ');
  const openBtn = root.querySelector('#twABOpen');
  const out = root.querySelector('#twABOut');
  const aiBox = root.querySelector('#twABAI');
  const savedEntryBtn = root.querySelector('#twABSaved');
  const savedList = root.querySelector('.tw-ab-saved-list');

  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** 当前收藏数量 */
  function savedCount() {
    return loadSaved().length;
  }

  /** 更新「我的收藏」按钮上的计数 */
  function syncSavedBadge() {
    const n = savedCount();
    savedEntryBtn.textContent = n ? `我的收藏 · ${n}` : '我的收藏';
  }

  /** 渲染「已翻开」的答案 */
  function renderAnswer() {
    if (!state.answer) { out.innerHTML = ''; return; }
    out.innerHTML = `
      <div class="tw-card ab-answer-card">
        <div class="tw-ab-answer">
          <blockquote>${esc(state.answer)}</blockquote>
        </div>
        <div class="ab-answer-foot">
          <p class="tw-tool-note">以下内容用于启发思考，不替你做决定。</p>
          <button type="button" class="tw-btn ab-save" id="twABSave"${state.saved ? ' disabled' : ''}>${state.saved ? '已收藏这一页' : '收藏这一页'}</button>
        </div>
      </div>`;
  }

  /** 渲染收藏列表 */
  function renderSaved() {
    const entries = loadSaved();
    if (!entries.length) {
      savedList.innerHTML = '<p class="ab-empty">还没有收藏。翻开一页答案，合适就留下来。</p>';
      return;
    }
    savedList.innerHTML = entries.map(({ item, source, index }) => `
      <div class="tw-ab-saved-item" data-source="${source}" data-index="${index}">
        <blockquote>${esc(item.text || '')}</blockquote>
        <div class="q">你问：${esc(item.q || '未记录问题')}</div>
        <div class="meta">${esc(formatTime(item.at))}</div>
        <div class="acts">
          <button type="button" class="tw-btn tw-btn-ghost" data-act="del" aria-label="删除这条收藏">删除</button>
        </div>
      </div>`).join('');
  }

  /** 切换视图 */
  function setView(view) {
    state.view = view;
    viewAsk.hidden = view !== 'ask';
    viewSaved.hidden = view !== 'saved';
    root.querySelector('[data-head="ask"]').hidden = view !== 'ask';
    root.querySelector('[data-head="saved"]').hidden = view !== 'saved';
    if (view === 'saved') renderSaved();
    syncSavedBadge();
  }

  /** 翻开一页 */
  function openBook() {
    state.question = (questionInput.value || '').trim();
    /* 最近 5 句不再重复：连续翻页时不会老是撞见同一句 */
    const pool = ANSWER_LINES.filter(line => !state.recent.includes(line));
    const line = pool[Math.floor(Math.random() * pool.length)] || ANSWER_LINES[0];
    state.recent.push(line);
    if (state.recent.length > 5) state.recent.shift();
    state.answer = line;
    state.answeredAt = Date.now();
    state.saved = false;
    renderAnswer();
    syncSavedBadge();
  }

  // ---------- 事件：委托到根节点 ----------
  function onClick(event) {
    const target = event.target;

    if (target.closest('#twABOpen')) {
      openBook();
      return;
    }

    if (target.closest('#twABSaved')) {
      state.returnFocus = savedEntryBtn;
      setView('saved');
      const back = root.querySelector('#twABBack');
      if (back) back.focus({ preventScroll: true });
      return;
    }

    if (target.closest('#twABBack')) {
      setView('ask');
      if (state.returnFocus && state.returnFocus.isConnected) state.returnFocus.focus({ preventScroll: true });
      state.returnFocus = null;
      return;
    }

    if (target.closest('#twABSave')) {
      if (state.saved) return;
      saveEntry({ text: state.answer, q: state.question, at: state.answeredAt });
      state.saved = true;
      renderAnswer();
      syncSavedBadge();
      return;
    }

    const del = target.closest('[data-act="del"]');
    if (del) {
      const item = del.closest('.tw-ab-saved-item');
      if (!item) return;
      removeSaved(item.dataset.source, Number(item.dataset.index));
      renderSaved();
      syncSavedBadge();
      const first = savedList.querySelector('.tw-ab-saved-item [data-act="del"]');
      if (first) first.focus({ preventScroll: true });
      else {
        const back = root.querySelector('#twABBack');
        if (back) back.focus({ preventScroll: true });
      }
    }
  }

  /** 回车即翻开（输入框里按 Enter 不用去点按钮） */
  function onKeydown(event) {
    if (event.key !== 'Enter') return;
    if (event.target === questionInput) {
      event.preventDefault();
      openBook();
    }
  }

  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKeydown);

  dispose = () => {
    root.removeEventListener('click', onClick);
    root.removeEventListener('keydown', onKeydown);
    dispose = null;
  };

  // 初始状态
  syncSavedBadge();
  renderAnswer();
  if (reduceMotion) root.classList.add('ab-reduced-motion');

  // AI 解读：挂载一次，选中内容变化时通过 getSource 读取最新状态
  if (aiBox) {
    attachToolAI({
      root: aiBox,
      type: 'answerbook',
      typeLabel: '答案之书',
      getSource: () => state.answer
        ? `心中所问：${state.question || '未填写'}；翻开的答案：「${state.answer}」。`
        : '还没有翻开答案之书。',
    });
  }
}
