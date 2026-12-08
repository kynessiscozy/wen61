# Apple HIG 全局评审与改造记录

> 依据 [apple-design-skill](https://github.com/tzzs/apple-design-skill)（Apple Human Interface Guidelines 蒸馏）对「问问大师」全局 UI/UX 做 Branch B 评审（八大原则逐条裁决）并落地改造。
> 规范数字以技能 `references/accessibility.md` 为唯一权威来源；官方原文见 <https://developer.apple.com/design/human-interface-guidelines/>。本文只转述规则与理由，不大段引用官方文本。

## 评审方法

- 先读技能 `SKILL.md` 与全部 `references/`（principles / platforms / materials-color / typography-symbols / layout / accessibility / components / patterns-gestures），再逐项核对 `index.html`（主应用）、`public/funnel.html`（漏斗入口）与 `src/*.css`、`src/styles/*.css` 的实际计算样式与命中尺寸。
- 目标平台：本项目是 Web 应用，面向 iPhone 单手使用为主、桌面为辅。按技能 platforms.md 的 iOS 框架（单手、拇指可达、碎片化使用）与 iPadOS/macOS 框架（大屏、键盘/指针）双标评审。
- 完成标准（技能 Branch B）：八大原则每条都有明确裁决（含通过项）；引用的每个规格数字都有出处。

## 权威规格（引自 accessibility.md）

| 规格 | iOS/iPadOS | macOS | 说明 |
|---|---|---|---|
| 默认字号 | 17pt | 13pt | 设计目标 |
| 最小字号 | 11pt | 10pt | 绝对下限 |
| 默认控件 | 44×44pt | 28×28pt | 设计目标（按钮按此为下限） |
| 最小控件 | 28×28pt | 20×20pt | 绝对下限，不是设计目标 |
| 正文对比度（≤17pt） | 4.5:1（WCAG AA） | 同 | 大字/粗体 3:1 |

另：控件间距 bezeled 约 12pt、non-bezeled 约 24pt；Liquid Glass 只用于控件/导航层，不用于内容层；Regular 变体保可读性，Clear 只用于浮在丰富媒体之上的控件；颜色不单独传达信息；浅/深/高对比三套都要测。

## 八大原则裁决

### 1. Purpose（目标）— 基本符合，局部违背

- 符合：漏斗首屏「一屏一件事」（引路人 + 四步 + 一个进入按钮）、报告「先速读后依据」都把最重要的事放在最前，符合「先把真正重要的少数功能做透」。
- 违背：工具中心 13 款工具与报告页东西分区在同一滚动流里平铺，次要功能与主任务抢注意力；主应用首页（`#page1`）与漏斗入口并存两套入口心智。
- 改造：不删功能（Purpose 不等于删减），而是强化主次——每视图只保留一个 Primary 按钮（见 Buttons），工具与专业数值走渐进披露（已有「查看专业数值」保留并统一为 44pt 命中）；漏斗仍是唯一入口（`data-entry="funnel"` 已有，不动）。

### 2. Agency（自主）— 部分违背

- 符合：过场可跳过（`#btnSkipStory`）、问卷可返回、退出填写有确认弹窗、档案可导出/导入/删除，犯错成本低。
- 违背：问卷「上一题」`.back` 只有约 32×32 命中（`padding:6px 4px`），沉浸过场「跳过」`.skip` 高约 32px；`#s-immersion .story-choices` 在分支时整组 `pointer-events:none` 且无文字说明，用户可能以为卡死（技能 gestures：不可用的手势/按钮必须有明确信号）。
- 改造：`.back`/`.skip` 抬到 44pt 命中；分支隐藏时保留可见的「继续」路径（不改 JS 逻辑，只保证命中与焦点可见）；所有关闭/返回按钮统一 44×44。

### 3. Responsibility（责任）— 基本符合，一处违背

- 符合：出生信息本机保存、免责声明、AI 不改写排盘数据、隐私文案在表单与弹窗多处一致，符合「从第一次交互起透明、只收集必需数据」。
- 违背：漏斗首屏背景视频 `autoplay loop` 无暂停入口；`prefers-reduced-motion` 只缩短 CSS 动画时长，视频仍自动播放（技能 hearing/vision：音频/视频信息不能只靠单一通道，动效敏感用户需要静态替代）。
- 改造：首屏新增 44pt「暂停/播放背景视频」按钮（Clear 玻璃，右上角人物切换下方）；`prefers-reduced-motion` 时视频初始暂停、只留海报静帧；视频为无对白氛围画面，不需要字幕，但保留 `aria-label` 与海报兜底。

### 4. Familiarity（熟悉）— 违背最多的一项

- 违背点：
  - 底部 Dock 是悬浮胶囊 + 中央呼吸光球，与 iOS 标准 Tab Bar（贴底、Regular 玻璃、选中态填充图标 + 单色标签）差异大；中央光球 `aiOrbBreath` 呼吸动画把导航层做成了内容层。
  - 顶栏 `.p2-top`、分段控件 `.mode-top-switch`、弹窗 `.modal-sheet` 都是自定义几何（居中弹窗而非 iOS 底部 Sheet），与用户在其他 App 学到的行为不一致。
  - 图标描边宽度在 1.6–2.35 之间漂移，选中态没有「填充变体」语义；中英文混排（WEN、CO2made 标识）增加学习成本。
- 改造：Dock 收敛为标准 Tab Bar 几何（Regular 玻璃、单色标签、选中 = tint 文字 + 加粗描边近似填充变体、中央 WEN = tint 实心圆「stained glass」）；顶栏按 leading/center/trailing 三区排布；小屏弹窗改为底部 Sheet（见 Layout）；图标统一 1.75 描边、选中 2.35；WEN 与品牌标识保留（产品名，不改）。

### 5. Flexibility（灵活）— 违背

- 违背点：
  - 字号用 `em` 层层相乘（`.qr-summary{.84em} > b{.74em}`），15px 基准经两三层压到 8–9px；大字号下布局不堆叠、直接裁切（技能 typography：大字号时并排元素应改为纵排、行应增高而非裁切）。
  - 桌面与手机同一套 680px 单列，没有 size class 适配；`hover` 才可见的提示在触屏无意义。
  - 自定义光标/粒子/网格在内容层常驻（`liquid-glass.css`），与减少动态/透明偏好冲突（部分已有 `prefers-reduced-*` 处理，但不完整）。
- 改造：引入 px 字阶（Caption2 11px 为下限，Body 17px），中间层重置 `font-size` 阻断 em 链；弹性布局（`min-width:0` + wrap）保证大字号不裁切；`prefers-reduced-motion/transparency/contrast` 三套媒体查询补齐；桌面保持单列可读宽（5 个顶层入口放得下 Tab Bar，按技能「复杂 App 才用侧边栏」不引入侧边栏，理由见下文）。

### 6. Simplicity（简洁）— 违背

- 违背点：玻璃材质遍布内容层（卡片、表单、工具面板全是 `backdrop-filter`），层级靠模糊区分而非靠表面与分隔线；全站 2560 处 `!important`、17 种字号、9 种圆角，维护成本即是用户感知的复杂度；强调色三套并存（人物色 `--c-accent`、Claude 赭橙、漏斗金色）且人物色泄漏到所有控件，颜色含义不稳定（技能 color：同一颜色含义必须全站一致）。
- 改造：Liquid Glass 只留导航/瞬态控件层（Dock、顶栏、Sheet、AI 面板、人物切换弹层）；内容层全部改为实色表面 + 1px 分隔线（标准材质语义）；新增 `--apple-*` 令牌为唯一新代码入口，`--c-*` 冻结为 legacy 不再新增引用；人物色只用于内容装饰（立绘、CTA 箔纹、五行），控件统一系统 tint（见下文取舍）。

### 7. Craft（打磨）— 违背

- 违背点：命中尺寸 29–42px 散布（`.modal-close` 32px、`.tool-sheet-close` 38px、`.p2-act` 40px、`.ai-fab` 窄屏 34px）；中文 `letter-spacing:1.5px` 破坏词组感、`text-transform:uppercase` 对中文无效（技能 typography：字距/大小写是为拉丁文设计）；安全区 `env()` 有 4 处缺 `, 0px` 兜底；焦点环各组件不一致。
- 改造：全部可点元素 ≥44×44（分段控件与系统开关按系统组件尺寸处理，见 Components）；中文控件字距归零；安全区补兜底；`:focus-visible` 全局 2px tint 描边 + 2px 间距。

### 8. Delight（愉悦）— 部分符合

- 符合：漏斗 CTA 箔纹贴图 + 元素徽记是「服务任务的愉悦」（一眼认出引路人、点得下去），报告头图与人物场景有情绪锚点。
- 违背：内容层呼吸/流光/粒子（光球呼吸、mesh 流动、按钮 shimmer）与任务无关，技能明确「愉悦不能盖过任务」；`prefers-reduced-motion` 下仍有残余动效。
- 改造：内容层环境动画全部关闭（mesh/particles/呼吸/shimmer），只保留 Dock 入场、Sheet 升起、按钮按压三种功能性动效；漏斗 CTA 与报告主卡的愉悦保留。

## 组件级改造对照

| 组件 | 改造前 | 改造后（HIG 依据） |
|---|---|---|
| 按钮 | 橙色实心 + 渐变玻璃胶囊混用；多 Primary 并存 | 每视图一个 Primary（tint 实心 `#0066CC` + 白字，17px/600，≥44pt，圆角 10）；次按钮 tint 文字 + 10% tint 底；破坏性操作只用红色文字按钮、永不 Primary（components Buttons） |
| Tab Bar / Dock | 悬浮胶囊 + 呼吸光球 + 多层渐变高光 | Regular 玻璃单材质、单色标签 11px、选中 tint + 描边加粗、中央 WEN tint 实心圆无呼吸；内容从其下透出（materials Liquid Glass + components Tab bars） |
| 工具栏 `.p2-top` | 实色条 + 40px 圆钮 | Regular 玻璃 + 滚动边缘效应、leading 菜单 / center 分段 / trailing 分享·日历三区、全部 44pt（components Toolbars） |
| 分段控件 | 橙色填充选中 | iOS 式：次级填充容器 + 表面色选中片 + 阴影；命中 44pt（HIG Segmented controls） |
| 列表/卡片 | 玻璃卡片堆叠、无分隔线 | 分组列表：表面色 + 1px 分隔线 + disclosure chevron；行标题 17/15、副标题 13 次级（components Lists） |
| Sheet/弹窗 | 居中弹窗、32px 关闭钮 | 小屏底部 Sheet（16 顶圆角 + 安全区底距），大屏居中；关闭 44×44；thick 材质（patterns Modality） |
| 输入框 | 13–15px 字、圆角不一 | 16px+ 字（不触发 iOS 聚焦放大，尊重 `--font-scale`）、44pt 高、圆角 10、tint 焦点环（accessibility + typography） |
| 排版 | em 链、8.7px 最小字、中文宽字距 | Text Styles 字阶（Large Title 34 → Caption2 11）、最小 11px、中文控件字距 0、标题衬线仅用于展示（typography） |
| 颜色 | 人物色泄漏到控件；`#9b8b74` 次级文字在白底仅 3.2:1 | 控件 tint 固定（人物色只进内容层）；次级文字加深至 ≥4.5:1；五行色保留但必须配文字标签（color：不单独依赖颜色） |
| 动效 | mesh/粒子/呼吸/shimmer 常驻 | 仅功能性动效（spring `cubic-bezier(.22,.78,.25,1)`、160/240ms）；三套减少偏好媒体查询（patterns + accessibility） |

## 有意保留的设计（与 HIG 的取舍说明）

- **人物强调色不统一为蓝**：`--c-accent` 仍随六位引路人变化（`test-theme-cascade` 锁定此行为）。取舍：Purpose（六位引路人是产品核心身份）优先于 Familiarity 的颜色统一，但人物色被限制在内容层（立绘、CTA、报告主卡装饰），控件层统一系统 tint，避免「同一颜色在不同页含义不同」。
- **漏斗 CTA 箔纹贴图保留**：`cta-foil.webp` + `--cta-foil-hue` 是已验证的品牌资产（`test-guide-cta` 锁定）。HIG 允许在丰富媒体之上用 Clear 玻璃与定制视觉，漏斗首屏属此类；主应用内容层不复制此手法。
- **暖中性色保留**：`#faf9f5` / `#262624` 不改为纯白/纯黑。HIG 允许自定义颜色，只要提供浅/深两套变体并通过对比度；暖纸是产品气质，改纯色会丢身份且无可读性收益。
- **五行/吉凶色保留**：木绿火红土黄金灰水蓝、红为吉是中文语境约定（技能 color 明确要求考虑文化语境，如股票涨跌红绿相反）。保留，但每处颜色都配文字标签，满足「不单独依赖颜色」。
- **五入口 Tab Bar 不改侧边栏**：5 个顶层区域放得下 Tab Bar；iPad 侧边栏是技能给「复杂 App」的选项，本产品手机优先且入口已固定，引入侧边栏会增加双导航心智，故不做。桌面保持单列可读宽（680px），与 iPadOS「大屏放更多内容」不冲突——报告是阅读型内容，宽行伤可读性。
- **系统开关 51×31**：`.dc-switch` 按 iOS 系统开关标准尺寸（而非 44×44），属系统组件例外；行本身保证 44pt 命中高度。

## 迁移说明

- 新代码只用 `--apple-*` 令牌（`src/apple-design.css`）；`--c-*`、`--ac*` 冻结，不再新增引用。后续重构应逐文件把 `--c-*` 引用迁到 `--apple-*`，再删除旧层（`claude-ui.css` / `liquid-glass.css` 的玻璃规则）。
- `src/apple-design.css` 必须最后加载（`index.html` 中在 `unslop.css` 之后）；漏斗页为独立静态页，其 Apple 层以内联 `<style>` 追加在原样式之后，不引入外部文件依赖。
- 控件 tint 固定为 `#0066CC`（浅深共用填充，白字 5.9:1）；文字 tint 浅 `#0066CC` / 深 `#409CFF`（在各自底色上均 ≥4.5:1）。不要把 `--c-accent`（人物色）用作新控件颜色。

## 标度统一：为什么「不像 Apple」是标度问题，不是配色问题

改造中期收到反馈「效果不好 / 根本不像 Apple」。第一反应是调玻璃参数，但**统计之后结论相反**：

| 维度 | 改造前 | 问题 |
|---|---|---|
| 字重 | 19 种（300/400/500/600/650/700/720/750/800/900…） | `650`/`720`/`750` 在非变量字体上触发**假加粗**，笔画糊成一团 |
| 字距 | 39 种，166 处非零，大量 `px` 单位 | 中文不该有字距；`px` 不随字号缩放，大字号时挤在一起 |
| 阴影 | 93 种取值 | 多数是彩色光晕（合理），但 elevation 各写各的 |
| 圆角 | 看起来 14 种 | **实际已统一**——`claude-refine.css` 第 3 节「圆角：收敛为 4 档」用 `--c-r-*` 覆盖了 60+ 个类名 |

**关键教训**：一开始按「取值出现次数」统计，把被覆盖的死代码也算进去了，差点误判圆角是乱的。
正确做法是**模拟层叠**、只统计最终生效值。这一步做错就会朝着错误方向大改。

### 收敛结果

- **字重 19 → 4 种**：`400` Regular / `500` Medium / `600` Semibold / `700` Bold。
  `650`/`720`/`750` → 就近档；`800`/`900` → `700`（强调靠字号，不靠堆字重）；`300` → `400`
  （细体在小字号发虚，不适合中文）。共改 83 处，跨 14 个文件。
- **字距 39 → 4 档 + 2 个负值**：`0`（正文与控件）/ `.02em`（小标签）/ `.04em`（次要标签）/
  `.08em`（大写 kicker）。`px` 一律清掉（118 + 87 + 118 三批，含紧贴冒号的紧凑写法）。
  保留 `-.01em` / `.01em` 两处：那是标题负缩排，是有效手法，不是失控。
- **阴影 → 一套 elevation 阶梯**：`--apple-elev-1/2/3`（直接接 `--c-shadow-1/2/3`）。
  `1` 贴地元素、`2` 抬起（分段选中片、FAB）、`3` 浮层（Sheet / 顶栏 / Dock）。
  **Focus 环与 inset 描边不算 elevation**，语义是指示器，保留独立写法。

### 教训：批量改文件必须用二进制模式

第一版统一字重的脚本用 `open(f)` 文本模式读写，把 14 个 CRLF 文件全部转成了 LF，
`git diff` 从 43 行虚涨到 **8967 行**。改用 `git show HEAD:file` 取原始字节 +
`re.sub` 做字节级替换，diff 才回到真实规模。**这个坑在同一轮里踩了两次**
（第一次是 `liquid-glass.css`），改任何既有文件前先确认行尾。

## Liquid Glass：只给控件层，且三档必须真的联动

### 边界（本轮明确取舍）

玻璃**只用于导航与浮层**：顶栏 `.p2-top`、Dock `.ig-dock.tab-bar`、各类 Sheet
（`.modal-sheet` / `.tool-sheet` / `.mm-sheet` / `.ai-sheet` / `.ai-settings-panel-modal` /
`.form-modal-sheet` / `.ft-sheet`）、遮罩（`.ai-overlay` / `.modal-bg` / `.form-modal-backdrop`）。

内容层（`.glass` 报告卡、`.tw-card`、`.qr-item`、列表行等）一律实色 + `backdrop-filter: none`。
理由是可读性：长文放在半透明底上，背景一旦有图像或滚动内容经过，正文对比度会掉到 4.5:1 以下，
而这块内容是这个产品的主体（命盘/报告要读很久）。玻璃是「控件材质」不是「内容容器」。

### 三档材质（清澈 / 标准 / 凝重）

`index.html` 右上角调色盘有三个 `.lg-opt`，写 `data-glass` 到 `<html>`。
**关键修正**：旧 `liquid-glass.css` 把档位变量挂在 `body[data-glass="…"]` 上，
而属性写在 `documentElement`，所以「清澈 / 凝重」两个开关一直点了没反应——这是本轮发现并修掉的真 bug。

现在三档定义在 `html[data-glass]`，只改模糊 / 饱和度 / 底色占比，不改几何与命中尺寸：

| 档位 | 模糊 | 底色占比 | 用途 |
|---|---|---|---|
| `clear` | `blur(10px) saturate(130%)` | surface 52% | 背景干净时最通透 |
| `standard`（默认） | `blur(20px) saturate(180%)` | surface 78% | 兜底，未设属性时用它 |
| `tinted` | `blur(30px) saturate(200%)` | surface 88% | 背景花、需要更强压底 |

### 玻璃的四个构成

不是「一个 backdrop-filter 就叫液态玻璃」。本层用四层叠出体积感：

1. `backdrop-filter: var(--apple-lg-blur)` —— 背景模糊 + 提饱和，内容从下透出；
2. `--apple-lg-sheen` —— 顶缘 50% 高的白→透明扫带，**作为第一层背景**绘制
   （`background: var(--apple-lg-sheen), var(--apple-lg-tint)` + `background-size: 100% 50%`）；
3. `--apple-lg-edge` —— 顶亮底暗的双内描边，模拟玻璃厚度；
4. `--apple-lg-rim` —— 1px 半透明折射环，把浮层与内容「切开」。

深色下四项全部换值（白边收到 16%、投影加深），否则玻璃边缘会比内容还亮。

**为什么扫带用背景而不是伪元素**：`claude-ui.css` 把 `.p2-top` / `.ai-sheet` / `.tool-sheet` /
`.modal-sheet` 的 `::before` 与 `::after` 全部 `display: none !important` 了，伪元素方案会被静默吃掉；
背景层天然绘制在内容之下，也不会出现遮住图标的问题。Dock 的旧 `::before`（顶部聚光）与扫带重复，
关掉；旧的 `::after`（底缘冷光反射）保留，正好补足玻璃厚度。

### 回退

- `prefers-reduced-transparency: reduce`：改写 `--apple-lg-*` 令牌让整条玻璃链退成实色，
  同时去掉扫带——只关 `backdrop-filter` 会留下半透明描边，看起来像脏了。
- `prefers-reduced-motion: reduce`：玻璃本身无动效，不受影响（mesh 环境动画已关闭）。
- 不支持 `backdrop-filter` 的浏览器：`--apple-lg-tint` 本身就是带透明度的实色，仍有可读底色。

## 层叠治理：为什么整层都带 `html[data-theme] body`

这是本轮最花时间、也最容易在后续改动里被破坏的部分，单独说明。

**问题**：本层最后加载，但「后加载」只在**特异性相同**时才决定胜负。旧的六个层里散落着
`#page2 .glass`(1,0,0)、`#formModal .fd select`(1,0,1)、`#aiSheet .ai-compose .ai-send`(1,0,2)、
`html[data-theme] body .ig-dock .tab-item`(0,3,1) 这类规则，裸类选择器（0,1,0）一律被静默压掉。
历史上 Dock 图标尺寸、分段控件 36px、弹窗关闭钮 40px 就是这样「写了但没生效」。

**做法**：本层所有组件规则统一加 `html[data-theme] body` 前缀（0,2,1 起），
需要过 ID 级旧规则的地方再显式补 `#page2` / `#aiSheet` / `#toolModal` / `#formModal`。
前缀是**声明的一部分**，不是装饰：删掉它等于删掉这条规则。

**守卫**：`tools/test-apple-design.mjs` 第 5 节做静态特异性审计，采纳判据只有一条——
*旧选择器的祖先条件完全落在本层选择器之内*（即旧层适用范围是本层的超集，本层在任何页面都赢不了），
且两边对同一属性写了**不同**的值。据此排除了三类噪声：

1. 旧层更**窄**（`.ai-sheet .ai-new:hover`、`#page2 .glass .qr-item`、`body.wen-page #page2 ~ .ai-sheet`）——
   这是「本层定全站基线、旧层在某场景再覆盖」的正常分层，本层在别的场景仍生效；
2. 两边**同值**——`#page2 .back-to-top { width:44px }` 与本层 `var(--apple-hit)` 都是 44px，
   层叠结果一样，写不写都不影响像素（守卫会把 `--apple-*` 解析成字面值再比）；
3. `::before` / `::after` 与本体的伪元素不是同一个元素。

守卫用两次**注入回归**验证过不是空转：把 `.ig-dock .tab-item` 的 `html[data-theme]` 去掉、
把 `.qr-item` 的前缀去掉，都会立刻报错。改本层选择器时请保留 `npm run test:apple` 全绿。

**`data-glass` 惰性规则**：`liquid-glass.css` 有 20 条 `html[data-theme] body[data-glass] …`（0,3,0+），
看起来必然压过本层。但 `data-glass` 实际写在 `<html>` 上（`src/ui/navigation.js` 用
`documentElement.setAttribute`），`body[data-glass]` 永不命中——它们是死规则。守卫把这个前提
写成断言：谁哪天把属性挪到 `<body>`，`test:apple` 会立刻失败并提示重排优先级。

## 验证

- `npm run build` 通过；`npm run test:apple`（Apple 层静态回归：死类名 / 44pt / 对比度 / 层叠顺序 /
  特异性守卫 / `data-glass` 惰性断言 / 漏斗首屏）通过，共 6 组断言。
- `npm run test:unit`、`npm run check:copy`、`npm run verify:western`、`npm run verify:lunar`、
  `npm run verify:ziwei`（166,048 项 / 10,378 盘）全部通过。
- `npm run test:theme`（人物色/共享表面）与 `npm run test:guide-cta`（CTA 贴图）：二者是**改造前就红**
  的基线失败，失败点在别的主题上（与本层无关），未因本轮改动引入新失败。
- 对比度：`tools/contrast.mjs`（`npm run test:a11y`）浅深双主题 0 处低对比；漏斗浅色抽屉次级文字已加深（`#9b8b74` 3.2:1 → `#7A6A52` 5.2:1）。
- 命中尺寸：390×844 实测顶栏圆钮、关闭钮、分段、Dock、漏斗菜单/切换/返回/跳过全部 ≥44pt。
- 减少偏好：`prefers-reduced-motion` 下环境动画与首屏视频自动播放关闭；`prefers-reduced-transparency` 下导航层退为实色；`prefers-contrast: more` 下分隔线与次级文字加深。

## 后续（本次未做）

- iPad 侧边栏与多任务适配（需产品决策：是否把工具中心独立成栏）。
- 内联 SVG 换 SF Symbols（需字体/符号库引入，属依赖变更）。
- 漏斗视频若未来加对白，需补字幕/文字稿（hearing）。
- 逐文件迁移 `--c-*` → `--apple-*` 并删除 `liquid-glass.css` 内容层玻璃（需逐页回归，不宜与本轮混做）。
