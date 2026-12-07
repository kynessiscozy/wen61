/* ============================================================
   tools-catalog.js · 工具中心结构化目录与磨砂玻璃 3D 轮播渲染
   ------------------------------------------------------------
   精简整合后的 13 款工具矩阵：
     - 🏛️ 西方大师专栏 (western): 星座助手、塔罗大师、人格大师
     - 💼 财富与事业 (money): 事业大师（转行副业+职场风控）
     - 🧭 日常决策 (life): 择日助手、风水大师、今日日签
     - 💕 关系与沟通 (relation): 合盘助手、生肖助手
     - 🎲 灵感与娱乐 (play): 答案之书、摇签问卜、起名助手、双色球/大乐透
   ============================================================ */

export const TOOL_CATEGORIES = [
  { key: 'all', label: '全部' },
  { key: 'western', label: '西方大师' },
  { key: 'money', label: '财富与事业' },
  { key: 'life', label: '日常决策' },
  { key: 'relation', label: '关系与沟通' },
  { key: 'play', label: '灵感与娱乐' }
];

export const TOOL_DEFINITIONS = [
  // 🏛️ 西方大师专栏 (western)
  {
    id: 'horoscope',
    group: 'western',
    groupName: '西方大师',
    name: '星座助手',
    badge: '星相首选',
    color: '#9d4edd',
    bgColor: 'rgba(157, 78, 221, 0.15)',
    pills: ['太阳/月亮/上升', '运势罗盘', '12x12合盘'],
    desc: '三核本命星盘排盘 · 今日/本周时空运势与契合度速配'
  },
  {
    id: 'tarot',
    group: 'western',
    groupName: '西方大师',
    name: '塔罗大师',
    badge: '塔罗牌阵',
    color: '#6b4c82',
    bgColor: 'rgba(107, 76, 130, 0.15)',
    pills: ['22张大阿卡纳', '5种常用牌阵', '正逆位牌意'],
    desc: '聚焦具体困惑 · 每日指引、圣三角、感情关系与二选一决策'
  },
  {
    id: 'mbti',
    group: 'western',
    groupName: '西方大师',
    name: '人格大师',
    badge: 'MBTI测评',
    color: '#2a9d8f',
    bgColor: 'rgba(42, 157, 143, 0.15)',
    pills: ['20题情境测评', '四维偏好', '成长建议', '重新测评'],
    desc: '20题情境测评 · 四维偏好、结果解读与历史记录'
  },

  // 💼 财富与事业 (money)
  {
    id: 'career',
    group: 'money',
    groupName: '财富与事业',
    name: '事业大师',
    badge: '职场全能',
    color: '#3f6f8f',
    bgColor: 'rgba(63, 111, 143, 0.15)',
    pills: ['转行副业测评', '职场风控预案', '验证路径'],
    desc: '整合转行副业准备度测评与职场风控预案，为职业发展保驾护航'
  },

  // 🧭 日常决策与环境 (life)
  {
    id: 'date',
    group: 'life',
    groupName: '日常决策',
    name: '择日助手',
    badge: '良辰择时',
    color: '#3f6f5f',
    bgColor: 'rgba(63, 111, 95, 0.15)',
    pills: ['签约/面试/搬家', '时间窗口', '避雷提醒'],
    desc: '重要事项择日与沟通提醒，把不确定性降到最低'
  },
  {
    id: 'fengshui',
    group: 'life',
    groupName: '日常决策',
    name: '风水大师',
    badge: '环境布局',
    color: '#5c8d62',
    bgColor: 'rgba(92, 141, 98, 0.15)',
    pills: ['出生年份', '八宅命卦', '方位参考'],
    desc: '按出生年份与性别查看传统八宅方位参考，并给出实用布局建议'
  },
  {
    id: 'daily',
    group: 'life',
    groupName: '日常决策',
    name: '今日日签',
    badge: '每日节奏',
    color: '#d4a04a',
    bgColor: 'rgba(212, 160, 74, 0.15)',
    pills: ['当日干支', '宜忌节奏', '锦囊提点'],
    desc: '结合个人命盘推导专属行动基调，先完成再优化'
  },

  // 💕 关系与沟通 (relation)
  {
    id: 'relation',
    group: 'relation',
    groupName: '关系与沟通',
    name: '合盘助手',
    badge: '双人合婚',
    color: '#b5838d',
    bgColor: 'rgba(181, 131, 141, 0.15)',
    pills: ['四柱逐柱比对', '五行互补', '夫妻宫互动'],
    desc: '双人真实排盘比对，理解彼此差异，给出具体相处方案'
  },
  {
    id: 'zodiac',
    group: 'relation',
    groupName: '关系与沟通',
    name: '生肖助手',
    badge: '传统文化',
    color: '#3f6f5f',
    bgColor: 'rgba(63, 111, 95, 0.15)',
    pills: ['十二生肖对照', '六合与三合', '六冲关系'],
    desc: '生肖合冲连线分析与相处沟通提醒，厘清边界与分工'
  },

  // 🎲 灵感与娱乐 (play)
  {
    id: 'answerbook',
    group: 'play',
    groupName: '灵感与娱乐',
    name: '答案之书',
    badge: '快速答案',
    color: '#783f59',
    bgColor: 'rgba(120, 63, 89, 0.15)',
    pills: ['心中所问', '翻开答案', '心智启发'],
    desc: '专注心中疑惑，翻开专属的一页文字解答与哲学启发'
  },
  {
    id: 'oracle',
    group: 'play',
    groupName: '灵感与娱乐',
    name: '摇签问卜',
    badge: '寺庙灵签',
    color: '#b0833f',
    bgColor: 'rgba(176, 131, 63, 0.15)',
    pills: ['观音/关帝/财神', '3D摇签动效', '典故圣意'],
    desc: '传统寺庙抽签问卜，签文用于自我反思与理清头绪'
  },
  {
    id: 'name',
    group: 'play',
    groupName: '灵感与娱乐',
    name: '起名助手',
    badge: '起名灵感',
    color: '#5c8d62',
    bgColor: 'rgba(92, 141, 98, 0.15)',
    pills: ['姓氏输入', '五行选字', '六组候选'],
    desc: '按姓氏与五行偏好生成名字灵感，可继续复制或请 AI 辅助润色'
  },
  {
    id: 'lottery',
    group: 'play',
    groupName: '灵感与娱乐',
    name: '双色球 / 大乐透',
    badge: '趣味娱乐',
    color: '#3d6cb9',
    bgColor: 'rgba(61, 108, 185, 0.15)',
    pills: ['随机选号', '理性提示', '娱乐预算'],
    desc: '随机幸运号码生成，仅供娱乐参详，理性对待'
  }
];

export function renderToolsHubHtml() {
  const categoryFiltersHtml = TOOL_CATEGORIES.map(({ key, label }) => `
    <button type="button" class="tool-category-chip${key === 'all' ? ' is-active' : ''}" data-tool-category="${key}" aria-pressed="${key === 'all' ? 'true' : 'false'}">${label}</button>
  `).join('');

  const cardsHtml = TOOL_DEFINITIONS.map((t, idx) => {
    return `<button type="button" class="tool-card-portrait tool-card-ring tool-card-v4" data-tool="${t.id}" data-category="${t.group}" style="--card-idx:${idx};--tool-color:${t.color}" aria-label="${t.name}，${t.desc}，打开工具">
      <div class="tc-p-header">
        <span class="tc-p-badge" style="color:${t.color};background:${t.bgColor};border-color:${t.color}44">${t.badge}</span>
      </div>
      <div class="tc-p-body">
        <h3 class="tc-p-title">${t.name}</h3>
        <div class="tc-p-group">${t.groupName}</div>
        <div class="tc-p-pills">
          ${t.pills.map(p => `<span>${p}</span>`).join('')}
        </div>
        <p class="tc-p-desc">${t.desc}</p>
      </div>
      <div class="tc-p-footer">
        <div class="tc-p-btn">
          <span>打开工具</span>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
        </div>
      </div>
    </button>`;
  }).join('');

  return `<div class="glass card-1 tool-hub view-mode-grid" data-card="toolHub" id="toolHubRoot">
    <div class="tool-hub-visible-head">
      <div>
        <span class="tool-hub-kicker">TOOLKIT</span>
        <h2 class="tool-hub-title">命理与生活工具</h2>
        <p>13 项工具 · 可按分类浏览，也可切换网格</p>
      </div>
    </div>
    <!-- 3D 环形轮播舞台 (All cards in continuous 3D carousel) -->
    <div class="tool-row-stage tool-ring-stage" id="toolRingStage">
      <div class="tool-row-track tool-ring-carousel" id="toolRingCarousel">
        ${cardsHtml}
      </div>
      <button type="button" class="tool-ring-arrow tool-ring-arrow--prev" aria-label="上一个工具" title="上一个工具" onclick="window._tools3DRing && window._tools3DRing.prev()">‹</button>
      <button type="button" class="tool-ring-arrow tool-ring-arrow--next" aria-label="下一个工具" title="下一个工具" onclick="window._tools3DRing && window._tools3DRing.next()">›</button>
    </div>

    <!-- 底部操作提示与指示圆点 -->
    <div class="tool-ring-bottom-bar">
      <div class="tool-ring-dots" id="toolRingDots"></div>
      <div class="tool-ring-hint">
        <span>拖动、滚动或点两侧按钮浏览；点击卡片打开工具</span>
      </div>
    </div>

    <!-- 单行工具栏：分类筛选靠左，两个视图控制靠右 -->
    <div class="tool-catalog-toolbar">
      <div class="tool-category-filter" role="toolbar" aria-label="按分类筛选工具">
        ${categoryFiltersHtml}
      </div>
        <div class="tool-hub-controls" role="group" aria-label="工具浏览方式">
        <button type="button" class="tool-view-option is-active" id="toolViewGridBtn" onclick="window._tools3DRing && window._tools3DRing.setViewMode('grid')" aria-pressed="true">网格</button>
        <button type="button" class="tool-view-option" id="toolViewRingBtn" onclick="window._tools3DRing && window._tools3DRing.setViewMode('ring')" aria-pressed="false">3D 转盘</button>
      </div>
    </div>
  </div>`;
}
