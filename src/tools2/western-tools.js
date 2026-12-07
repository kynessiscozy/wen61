/**
 * Western Interactive Tools for Tools 2.0:
 * - horoscope (星座助手): 12 signs, today/week/month forecast, 12x12 compatibility
 * - tarot (塔罗大师): 22 Major Arcana, 5 spreads, upright/reversed interactive flip
 * - mbti (人格大师): 12-question E/I, S/N, T/F, J/P assessment, 16 types, history
 */

import {
  SIGNS,
  SIGN_MAP,
  getHoroscopeForecast,
  getCompatibility,
} from '../engines/horoscope.js';
import { getWesternProfile } from '../engines/western-context.js';
import { getCtx } from '../state/context.js';
import { attachToolAI } from './ai-insight.js';
import { esc } from './escape.js';
import { MBTI_QUESTIONS as MBTI_QUESTION_BANK } from './mbti.js';

const MAJOR_ARCANA = [
  { n: '0', name: '愚者', en: 'The Fool', up: '新的开始、轻装出发、相信直觉与可能性', rev: '冲动冒进、忽略风险、对未知犹豫不决' },
  { n: 'I', name: '魔术师', en: 'The Magician', up: '资源齐备、主动创造、把想法变成现实', rev: '精力分散、缺乏落地、自我怀疑或空谈' },
  { n: 'II', name: '女祭司', en: 'The High Priestess', up: '静观其变、倾听直觉、隐藏的信息正在浮现', rev: '过度压抑感受、忽略内心声音、表面浮躁' },
  { n: 'III', name: '皇后', en: 'The Empress', up: '丰盛滋养、创造力绽放、关系与生活回暖', rev: '过度付出或消耗、停滞感、需要照顾自己' },
  { n: 'IV', name: '皇帝', en: 'The Emperor', up: '建立秩序、清晰边界、稳健掌控局面', rev: '过于固执控制、缺乏弹性、权威压力' },
  { n: 'V', name: '教皇', en: 'The Hierophant', up: '向经验学习、遵循成熟规则、获得长辈或导师指引', rev: '打破陈规、独立判断、不再盲从他人标准' },
  { n: 'VI', name: '恋人', en: 'The Lovers', up: '真诚选择、价值对齐、深度联结与互补', rev: '摇摆不定、期待错位、需要澄清核心底线' },
  { n: 'VII', name: '战车', en: 'The Chariot', up: '目标聚焦、克难前行、用执行力拿回主动权', rev: '方向拉扯、急于求成、需要重新校准节奏' },
  { n: 'VIII', name: '力量', en: 'Strength', up: '以柔克刚、内在定力、温和而坚定地推进', rev: '情绪疲惫、信心不足、别用硬碰硬消耗自己' },
  { n: 'IX', name: '隐士', en: 'The Hermit', up: '抽离喧嚣、深度复盘、在独处中看清答案', rev: '过度封闭逃避、陷入反复内耗、宜适当求助' },
  { n: 'X', name: '命运之轮', en: 'Wheel of Fortune', up: '转折窗口开启、顺势而为、新阶段即将展开', rev: '短期波动反复、抗拒变化、先把可控的事做好' },
  { n: 'XI', name: '正义', en: 'Justice', up: '客观权衡、因果清晰、公平契约与坦诚对话', rev: '信息不对称、偏见干扰、避免情绪化下判断' },
  { n: 'XII', name: '倒吊人', en: 'The Hanged Man', up: '换个视角看局、主动暂停、以退为进换取洞察', rev: '无谓拖延、自我牺牲过多、该松手时就松手' },
  { n: 'XIII', name: '死神', en: 'Death', up: '旧周期收尾、彻底断舍离、为新生腾出空间', rev: '留恋旧模式、迟迟不愿告别、转变需要勇气' },
  { n: 'XIV', name: '节制', en: 'Temperance', up: '温和调和、找回平衡、循序渐进见成效', rev: '用力过猛、步调失衡、需要放慢并整合节奏' },
  { n: 'XV', name: '恶魔', en: 'The Devil', up: '看清执念与诱惑、正视真实欲望、别被焦虑绑架', rev: '挣脱束缚、看破消耗型关系或习惯、重获自由' },
  { n: 'XVI', name: '高塔', en: 'The Tower', up: '打破虚幻前提、直面真相、重建更稳固的基础', rev: '延迟面对隐患、小震荡提醒你提前止损调整' },
  { n: 'XVII', name: '星星', en: 'The Star', up: '希望回升、情绪疗愈、沿着长期愿景稳步前行', rev: '信心短暂低落、忘记初心、给自己一点恢复时间' },
  { n: 'XVIII', name: '月亮', en: 'The Moon', up: '迷雾未散、情绪敏感、先收集事实再做重大决定', rev: '误会渐消、潜意识线索明朗、走出猜测焦虑' },
  { n: 'XIX', name: '太阳', en: 'The Sun', up: '明朗坦荡、成果可见、活力与正向反馈到来', rev: '光环下的小疲惫、别因完美主义低估已有进步' },
  { n: 'XX', name: '审判', en: 'Judgement', up: '阶段觉醒、关键复盘、迎来升级与新召唤', rev: '过度自责、犹豫拖延、允许自己从过去翻篇' },
  { n: 'XXI', name: '世界', en: 'The World', up: '圆满闭环、阶段达成、站上更高起点开启新篇章', rev: '临门一脚尚未收尾、补齐最后一块细节拼图' },
];

const TAROT_SPREADS = [
  { id: 'daily', name: '每日指引（1张）', slots: ['今日核心讯息'] },
  { id: 'triangle', name: '圣三角（3张）', slots: ['过去成因', '当下核心', '近期趋势'] },
  { id: 'love', name: '感情关系（3张）', slots: ['你的状态', '对方视角', '关系走向'] },
  { id: 'choice', name: '二选一抉择（3张）', slots: ['选项 A 走向', '选项 B 走向', '隐藏提醒'] },
  { id: 'career', name: '事业突破（3张）', slots: ['当前优势', '主要卡点', '破局动作'] },
];

const MBTI_QUESTIONS = MBTI_QUESTION_BANK.map((q) => ({
  dim: q.dim, q: q.q, a: q.optA.text, b: q.optB.text,
}));

const MBTI_PROFILES = {
  INTJ: { title: '战略建筑师', stack: 'Ni · Te · Fi · Se', desc: '擅长从全局看清系统规律，追求长期最优解与独立掌控感。', tip: '在推进宏大目标时，多留一点空间倾听身边人的真实情绪与节奏。' },
  INTP: { title: '逻辑探索者', stack: 'Ti · Ne · Si · Fe', desc: '好奇心极强、思维敏锐，热爱拆解复杂概念背后的第一性原理。', tip: '把「想清楚」和「先做出 60 分版本」分开，行动力会成倍放大。' },
  ENTJ: { title: '决断指挥官', stack: 'Te · Ni · Se · Fi', desc: '目标感清晰、执行果断，天生擅长整合资源并带领团队破局。', tip: '偶尔放慢脚步确认方向与人心，比单纯提速更有复利。' },
  ENTP: { title: '灵感辩论家', stack: 'Ne · Ti · Fe · Si', desc: '脑洞大开、反应敏捷，善于发现别人忽视的新路径与破局点。', tip: '同时开展的事控制在 2 件以内，让最好的创意真正落地闭环。' },
  INFJ: { title: '洞察提倡者', stack: 'Ni · Fe · Ti · Se', desc: '兼具深刻直觉与共情力，渴望做有意义、能真正帮到他人的事。', tip: '守好情绪边界，不必把所有人的期待都背在自己肩上。' },
  INFP: { title: '理想调停者', stack: 'Fi · Ne · Si · Te', desc: '内心丰盈、忠于真实价值，拥有独特的审美敏感度与创造力。', tip: '把宏大理想拆成每天 20 分钟的小步行动，焦虑会迅速消散。' },
  ENFJ: { title: '温暖引路人', stack: 'Fe · Ni · Se · Ti', desc: '善于看见他人潜能，富有感染力，能把松散的关系凝聚成合力。', tip: '在照顾别人之前，先确认自己的精力与真实需求是否被满足。' },
  ENFP: { title: '热情追光者', stack: 'Ne · Fi · Te · Si', desc: '活力充沛、创意不断，擅长连接人与灵感，让生活充满可能性。', tip: '给高价值目标配一个简单的固定日程，热情就能转化为长期成果。' },
  ISTJ: { title: '稳健践行者', stack: 'Si · Te · Fi · Ne', desc: '踏实可靠、注重承诺与细节，是团队和生活中最稳的压舱石。', tip: '面对变化时不必一次推翻旧习惯，试着留 10% 预算做小步尝试。' },
  ISFJ: { title: '细致守护者', stack: 'Si · Fe · Ti · Ne', desc: '温和体贴、记忆力出众，总能用扎实行动默默照亮身边人。', tip: '学会温和地说「不」，清晰的边界反而让关系更长久。' },
  ESTJ: { title: '高效执行官', stack: 'Te · Si · Ne · Fi', desc: '务实干练、组织力强，擅长把混乱局面快速整理出清晰秩序。', tip: '在强调标准和结果的同时，给不同风格的人留出一点缓冲空间。' },
  ESFJ: { title: '热忱协调者', stack: 'Fe · Si · Ne · Ti', desc: '敏锐体察氛围、乐于付出，擅长营造温暖有序的社群与家庭关系。', tip: '不必追求让每个人都满意，优先经营真正双向奔赴的关系。' },
  ISTP: { title: '冷静匠人', stack: 'Ti · Se · Ni · Fe', desc: '动手与应变能力极强，遇事沉着，喜欢在实战中快速找到解法。', tip: '在关键节点主动同步一下自己的想法，能减少很多误解。' },
  ISFP: { title: '自由艺术家', stack: 'Fi · Se · Ni · Te', desc: '细腻敏锐、活在当下，对美感、体验与真诚关系有天然感知力。', tip: '把灵感随手记录下来，定期整理会让你的作品和选择更有辨识度。' },
  ESTP: { title: '行动破局者', stack: 'Se · Ti · Fe · Ni', desc: '果敢机敏、直面现实，擅长在变化中迅速捕捉机会并拿到结果。', tip: '重大决定前留出 24 小时冷静期，能帮你避开大多数冲动损耗。' },
  ESFP: { title: '活力表演者', stack: 'Se · Fi · Te · Ni', desc: '乐观热情、极具感染力，总能把平淡日子过得生动有光彩。', tip: '为长期目标建立一点自动化储蓄或习惯机制，自由度会更高。' },
};

const MBTI_HIST_KEY = 'tj_mbti_history_v1';

export function renderHoroscopeTool(root) {
  const ctx = getCtx();
  const profile = ctx ? getWesternProfile(ctx) : null;
  const defaultSignId = profile?.chart?.sun?.id || SIGNS[0].id;
  let activeSignId = defaultSignId;
  let activePeriod = 'today';
  let partnerSignId = SIGNS[(SIGNS.findIndex((s) => s.id === defaultSignId) + 4) % 12].id;

  root.innerHTML = `
    <div class="tw-shell tw-tool-horoscope">
      <div class="tw-head">
        <span class="tw-kicker">星相 · 日常参考</span>
        <h2 class="tw-title">星座助手</h2>
        <p class="tw-sub">先选星座和时间范围查看运势；也可对照另一星座的相处特点。内容用于自我观察与娱乐。</p>
      </div>
      ${profile ? `<div class="tw-card" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between">
        <div><b>你的本命三核</b><div style="font-size:.82rem;color:var(--c-text-3);margin-top:2px">太阳 ${esc(profile.chart.sun.name)} · 月亮 ${esc(profile.chart.moon.name)} · 上升 ${esc(profile.chart.asc.name)}</div></div>
        <span class="tw-pill">主导元素：${esc(profile.chart.dominantElem.name)}</span>
      </div>` : ''}
      <div class="tw-card">
        <div class="tw-row">
          <div class="tw-field">
            <label for="twHoroSign">选择星座</label>
            <select id="twHoroSign" class="tw-select">${SIGNS.map((s) => `<option value="${s.id}"${s.id === activeSignId ? ' selected' : ''}>${s.symbol} ${s.name}（${s.elem}象）</option>`).join('')}</select>
          </div>
          <div class="tw-field">
            <label for="twHoroPeriod">时间维度</label>
            <select id="twHoroPeriod" class="tw-select">
              <option value="today">今日参考</option>
              <option value="week">本周节奏</option>
              <option value="month">本月趋势</option>
            </select>
          </div>
        </div>
        <div id="twHoroResult" style="margin-top:12px"></div>
      </div>

      <div class="tw-card">
        <div style="font-weight:700;font-size:.92rem;margin-bottom:8px;color:var(--c-text-hi)">12×12 星座契合度速配</div>
        <div class="tw-row">
          <div class="tw-field">
            <label for="twHoroPartner">对方星座</label>
            <select id="twHoroPartner" class="tw-select">${SIGNS.map((s) => `<option value="${s.id}"${s.id === partnerSignId ? ' selected' : ''}>${s.symbol} ${s.name}</option>`).join('')}</select>
          </div>
          <div class="tw-field" style="justify-content:flex-end">
            <button type="button" class="tw-btn" id="twHoroMatchBtn">查看契合度</button>
          </div>
        </div>
        <div id="twHoroMatchOut" style="margin-top:10px"></div>
      </div>
      <div id="twHoroAI"></div>
    </div>
  `;

  const renderForecast = () => {
    const sign = SIGN_MAP[activeSignId] || SIGNS[0];
    const fc = getHoroscopeForecast(sign, activePeriod);
    const out = root.querySelector('#twHoroResult');
    if (out) {
      out.innerHTML = `
        <div class="tw-grid-3" style="margin-bottom:10px">
          <div class="tw-stat"><small>综合参考</small><b>${fc.baseScore} 分</b></div>
          <div class="tw-stat"><small>气场关键词</small><b>${esc(fc.mood)}</b></div>
          <div class="tw-stat"><small>幸运色 / 贵人</small><b>${esc(fc.luckyColor)} · ${esc(fc.noble)}</b></div>
        </div>
        <div style="font-size:.84rem;line-height:1.75;color:var(--c-text-2)">
          <div><b style="color:var(--c-text-hi)">事业：</b>${esc(fc.career)}</div>
          <div><b style="color:var(--c-text-hi)">感情：</b>${esc(fc.love)}</div>
          <div><b style="color:var(--c-text-hi)">财富：</b>${esc(fc.wealth)}</div>
          <div style="margin-top:6px"><b style="color:#4f9d69">宜：</b>${esc((fc.yi || []).join(' · '))}　<b style="color:#d4654a">忌：</b>${esc((fc.ji || []).join(' · '))}</div>
        </div>
      `;
    }

    const aiBox = root.querySelector('#twHoroAI');
    if (aiBox) {
      aiBox.innerHTML = '';
      attachToolAI({
        root: aiBox,
        type: 'horoscope',
        typeLabel: '星座助手',
        getSource: () => `${sign.name}（${activePeriod}）：综合${fc.baseScore}分，气场「${fc.mood}」，事业：${fc.career}；感情：${fc.love}；财富：${fc.wealth}；宜：${(fc.yi || []).join('、')}；忌：${(fc.ji || []).join('、')}。`,
      });
    }
  };

  const renderMatch = () => {
    const a = SIGN_MAP[activeSignId] || SIGNS[0];
    const b = SIGN_MAP[partnerSignId] || SIGNS[1];
    const comp = getCompatibility(a, b);
    const box = root.querySelector('#twHoroMatchOut');
    if (!box || !comp) return;
    box.innerHTML = `
      <div style="padding:10px 12px;border-radius:12px;background:var(--c-surface-3);font-size:.84rem;line-height:1.7">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
          <b>${esc(a.name)} × ${esc(b.name)}</b>
          <span style="color:var(--c-accent);font-weight:700">${comp.score} 分 · ${esc(comp.tag || comp.label || '契合参考')}</span>
        </div>
        <div style="color:var(--c-text-2)">${esc(comp.summary || comp.desc || comp.advice || '')}</div>
      </div>
    `;
  };

  root.querySelector('#twHoroSign')?.addEventListener('change', (e) => {
    activeSignId = e.target.value;
    renderForecast();
    renderMatch();
  });
  root.querySelector('#twHoroPeriod')?.addEventListener('change', (e) => {
    activePeriod = e.target.value;
    renderForecast();
  });
  root.querySelector('#twHoroPartner')?.addEventListener('change', (e) => {
    partnerSignId = e.target.value;
    renderMatch();
  });
  root.querySelector('#twHoroMatchBtn')?.addEventListener('click', renderMatch);

  renderForecast();
  renderMatch();
}

export function renderTarotTool(root) {
  let selectedSpread = TAROT_SPREADS[1];
  let drawnCards = [];

  root.innerHTML = `
    <div class="tw-shell tw-tool-tarot">
      <div class="tw-head">
        <span class="tw-kicker">塔罗 · 牌面参考</span>
        <h2 class="tw-title">塔罗大师</h2>
        <p class="tw-sub">写下想梳理的问题，选一个牌阵后逐张翻牌。牌意是反思提示，不替代现实判断。</p>
      </div>
      <div class="tw-card">
        <div class="tw-field" style="margin-bottom:10px">
          <label for="twTarotQ">你此刻最想问的问题（可选）</label>
          <input id="twTarotQ" class="tw-input" type="text" maxlength="80" placeholder="例如：接下来三个月，我适合推进这个新计划吗？">
        </div>
        <div class="tw-row">
          <div class="tw-field">
            <label for="twTarotSpread">选择牌阵</label>
            <select id="twTarotSpread" class="tw-select">${TAROT_SPREADS.map((sp, i) => `<option value="${sp.id}"${i === 1 ? ' selected' : ''}>${sp.name}</option>`).join('')}</select>
          </div>
          <div class="tw-field" style="justify-content:flex-end">
            <button type="button" class="tw-btn" id="twTarotDraw">洗牌并抽牌</button>
          </div>
        </div>
      </div>
      <div id="twTarotStage" role="region" aria-label="本次抽取的塔罗牌"></div>
      <p id="twTarotFeedback" class="tw-tool-feedback" role="status" aria-live="polite"></p>
      <div id="twTarotReading"></div>
      <div id="twTarotAI"></div>
    </div>
  `;

  const draw = (announcement = '牌已抽好，逐张翻开查看。') => {
    const pool = [...MAJOR_ARCANA];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    drawnCards = selectedSpread.slots.map((slot, idx) => {
      const card = pool[idx];
      const reversed = Math.random() < 0.36;
      return { slot, card, reversed, flipped: false };
    });
    renderStage();
    const feedback = root.querySelector('#twTarotFeedback');
    if (feedback) feedback.textContent = announcement;
    const drawButton = root.querySelector('#twTarotDraw');
    if (drawButton) drawButton.textContent = '重新抽牌';
  };

  const renderReading = () => {
    const readBox = root.querySelector('#twTarotReading');
    const aiBox = root.querySelector('#twTarotAI');
    const allFlipped = drawnCards.length > 0 && drawnCards.every((d) => d.flipped);
    if (!readBox) return;

    const flippedList = drawnCards.filter((d) => d.flipped);
    if (!flippedList.length) {
      readBox.innerHTML = '<div class="tw-card" style="text-align:center;color:var(--c-text-3);font-size:.84rem">点击上方牌背逐张翻转，查看牌意解读。</div>';
      if (aiBox) aiBox.innerHTML = '';
      return;
    }

    readBox.innerHTML = `
      <div class="tw-card">
        <div style="font-weight:700;margin-bottom:8px;color:var(--c-text-hi)">牌面解析（${esc(selectedSpread.name)}）</div>
        ${flippedList.map((d) => `
          <div style="padding:9px 0;border-bottom:1px solid var(--c-border);font-size:.84rem;line-height:1.7">
            <div><b style="color:var(--c-accent)">[${esc(d.slot)}]</b> <b>${esc(d.card.n)} · ${esc(d.card.name)}</b> <span style="font-size:.78rem;color:${d.reversed ? '#d4654a' : '#4f9d69'}">${d.reversed ? '逆位' : '正位'}</span></div>
            <div style="color:var(--c-text-2);margin-top:3px">${esc(d.reversed ? d.card.rev : d.card.up)}</div>
          </div>
        `).join('')}
      </div>
    `;

    if (allFlipped && aiBox) {
      aiBox.innerHTML = '';
      const q = root.querySelector('#twTarotQ')?.value.trim() || '近期核心方向';
      attachToolAI({
        root: aiBox,
        type: 'tarot',
        typeLabel: '塔罗大师',
        getSource: () => `提问：${q}；牌阵：${selectedSpread.name}；牌面：` +
          drawnCards.map((d) => `${d.slot}=${d.card.name}(${d.reversed ? '逆位：' + d.card.rev : '正位：' + d.card.up})`).join('；'),
      });
    }
  };

  const renderStage = () => {
    const stage = root.querySelector('#twTarotStage');
    if (!stage) return;
    stage.innerHTML = `
      <div class="tarot-deck-row" role="group" aria-label="逐张翻开牌面">
        ${drawnCards.map((d, idx) => `
          <button type="button" class="tarot-card-btn${d.flipped ? ' is-flipped' : ''}" data-card-idx="${idx}" aria-pressed="${d.flipped ? 'true' : 'false'}" aria-label="${esc(d.slot)}：${d.flipped ? `${d.card.name}，${d.reversed ? '逆位' : '正位'}` : '未翻开，点击查看'}">
            <span class="tarot-slot-label">${esc(d.slot)}</span>
            ${d.flipped
              ? `<span style="font-size:.76rem;color:var(--c-text-3)">${esc(d.card.n)}</span>
                 <b style="font-size:1.05rem;font-family:var(--serif);color:var(--c-text-hi)">${esc(d.card.name)}</b>
                 <span style="font-size:.74rem;color:${d.reversed ? '#d4654a' : 'var(--c-accent)'}">${d.reversed ? '逆位 ↓' : '正位 ↑'}</span>`
              : `<span style="font-size:1.6rem;color:var(--c-accent)">✦</span>
                 <span style="font-size:.78rem;color:var(--c-text-3)">点击翻牌</span>`
            }
          </button>
        `).join('')}
      </div>
    `;
    stage.querySelectorAll('[data-card-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.cardIdx);
        if (!drawnCards[idx] || drawnCards[idx].flipped) return;
        const revealed = drawnCards[idx];
        revealed.flipped = true;
        renderStage();
        root.querySelector(`[data-card-idx="${idx}"]`)?.focus({ preventScroll: true });
        const feedback = root.querySelector('#twTarotFeedback');
        if (feedback) feedback.textContent = `已翻开${revealed.slot}：${revealed.card.name}，${revealed.reversed ? '逆位' : '正位'}。`;
      });
    });
    renderReading();
  };

  root.querySelector('#twTarotSpread')?.addEventListener('change', (e) => {
    selectedSpread = TAROT_SPREADS.find((s) => s.id === e.target.value) || TAROT_SPREADS[1];
    draw(`已切换为${selectedSpread.name}，新牌已抽好，请逐张翻开。`);
  });
  root.querySelector('#twTarotDraw')?.addEventListener('click', () => draw('已重新抽牌，请逐张翻开。'));
  draw();
}

export function renderMbtiTool(root) {
  let step = 0;
  const answers = [];

  const readHistory = () => {
    try {
      const raw = localStorage.getItem(MBTI_HIST_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  };

  const saveHistory = (code) => {
    try {
      const list = readHistory();
      list.unshift({ code, at: new Date().toLocaleDateString('zh-CN') });
      localStorage.setItem(MBTI_HIST_KEY, JSON.stringify(list.slice(0, 6)));
    } catch { /* ignore */ }
  };

  const renderQuiz = () => {
    const q = MBTI_QUESTIONS[step];
    const hist = readHistory();
    root.innerHTML = `
      <div class="tw-shell">
        <div class="tw-head">
          <span class="tw-kicker">PERSONALITY · MBTI</span>
          <h2 class="tw-title">人格大师</h2>
          <p class="tw-sub">20 道情境题帮助你梳理四个维度的偏好。结果仅供自我观察，不是诊断或固定标签。</p>
        </div>
        <div class="tw-card">
          <div style="display:flex;justify-content:space-between;font-size:.78rem;color:var(--c-text-3);margin-bottom:8px">
            <span>第 ${step + 1} / ${MBTI_QUESTIONS.length} 题</span>
            <span>${Math.round(((step + 1) / MBTI_QUESTIONS.length) * 100)}%</span>
          </div>
          <div role="progressbar" aria-label="测评进度" aria-valuemin="1" aria-valuemax="${MBTI_QUESTIONS.length}" aria-valuenow="${step + 1}" aria-valuetext="第 ${step + 1} 题，共 ${MBTI_QUESTIONS.length} 题" style="height:5px;border-radius:99px;background:var(--c-surface-3);overflow:hidden;margin-bottom:14px">
            <div style="height:100%;width:${Math.round(((step + 1) / MBTI_QUESTIONS.length) * 100)}%;background:var(--c-accent)"></div>
          </div>
          <h3 class="tw-mbti-question">${esc(q.q)}</h3>
          <div style="display:grid;gap:8px">
            <button type="button" class="tw-btn tw-btn-ghost" data-pick="0" style="justify-content:flex-start;text-align:left;padding:12px 14px">${esc(q.a)}</button>
            <button type="button" class="tw-btn tw-btn-ghost" data-pick="1" style="justify-content:flex-start;text-align:left;padding:12px 14px">${esc(q.b)}</button>
          </div>
          ${step > 0 ? '<button type="button" class="tw-btn tw-btn-ghost" id="twMbtiBack" style="margin-top:12px">上一步</button>' : ''}
        </div>
        ${hist.length ? `<div class="tw-card" style="font-size:.8rem;color:var(--c-text-3)">最近测评记录：${hist.map((h) => `<b style="color:var(--c-text-hi);margin-right:8px">${esc(h.code)}</b>(${esc(h.at)})`).join(' · ')}</div>` : ''}
      </div>
    `;

    root.querySelector('#twMbtiBack')?.addEventListener('click', () => {
      step = Math.max(0, step - 1);
      renderQuiz();
      root.querySelector('[data-pick="0"]')?.focus({ preventScroll: true });
    });

    root.querySelectorAll('[data-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        answers[step] = Number(btn.dataset.pick);
        if (step + 1 < MBTI_QUESTIONS.length) {
          step++;
          renderQuiz();
          root.querySelector('[data-pick="0"]')?.focus({ preventScroll: true });
        } else {
          renderResult();
        }
      });
    });
  };

  const renderResult = () => {
    const score = { E: 0, I: 0, S: 0, N: 0, T: 0, F: 0, J: 0, P: 0 };
    MBTI_QUESTIONS.forEach((q, idx) => {
      const pair = q.dim;
      const pick = answers[idx] === 1 ? pair[1] : pair[0];
      score[pick]++;
    });
    const code = `${score.E >= score.I ? 'E' : 'I'}${score.S >= score.N ? 'S' : 'N'}${score.T >= score.F ? 'T' : 'F'}${score.J >= score.P ? 'J' : 'P'}`;
    const info = MBTI_PROFILES[code] || MBTI_PROFILES.INFJ;
    saveHistory(code);

    root.innerHTML = `
      <div class="tw-shell">
        <div class="tw-head">
          <span class="tw-kicker">MBTI RESULT</span>
          <h2 class="tw-title" tabindex="-1">${code} · ${esc(info.title)}</h2>
          <p class="tw-sub">认知功能序列：${esc(info.stack)}</p>
        </div>
        <div class="tw-card">
          <div class="tw-grid-2" style="margin-bottom:10px">
            <div class="tw-stat"><small>能量取向</small><b>${score.E >= score.I ? '外倾 E' : '内倾 I'} (${Math.max(score.E, score.I)}/5)</b></div>
            <div class="tw-stat"><small>信息获取</small><b>${score.S >= score.N ? '实感 S' : '直觉 N'} (${Math.max(score.S, score.N)}/5)</b></div>
            <div class="tw-stat"><small>决策偏好</small><b>${score.T >= score.F ? '思考 T' : '情感 F'} (${Math.max(score.T, score.F)}/5)</b></div>
            <div class="tw-stat"><small>生活节奏</small><b>${score.J >= score.P ? '判断 J' : '感知 P'} (${Math.max(score.J, score.P)}/5)</b></div>
          </div>
          <p style="font-size:.86rem;line-height:1.75;color:var(--c-text-hi);margin:0 0 8px">${esc(info.desc)}</p>
          <p style="font-size:.83rem;line-height:1.7;color:var(--c-text-2);margin:0"><b>成长建议：</b>${esc(info.tip)}</p>
          <div style="margin-top:12px">
            <button type="button" class="tw-btn tw-btn-ghost" id="twMbtiRedo">重新测评</button>
          </div>
        </div>
        <div id="twMbtiAI"></div>
      </div>
    `;

    root.querySelector('.tw-title')?.focus({ preventScroll: true });
    root.querySelector('#twMbtiRedo')?.addEventListener('click', () => {
      step = 0;
      answers.length = 0;
      renderQuiz();
      root.querySelector('[data-pick="0"]')?.focus({ preventScroll: true });
    });

    const aiBox = root.querySelector('#twMbtiAI');
    if (aiBox) {
      attachToolAI({
        root: aiBox,
        type: 'mbti',
        typeLabel: '人格大师 MBTI',
        getSource: () => `MBTI 测评结果：${code}（${info.title}），认知功能序列 ${info.stack}。特征：${info.desc} 建议：${info.tip}`,
      });
    }
  };

  renderQuiz();
}
