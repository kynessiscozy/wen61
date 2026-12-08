# UI 架构与样式层级（2026-12 重构）

> 背景：样式层经历了多轮 UI/UX 迭代，遗留 34 个 CSS 文件、约 5450 条规则、700+ 处 `!important`，
> 以及五套并行的变量命名（`--c-*` / `--home-*` / `--tw-*` / `--ac*` / `--funnel-*`）。
> 本次重构不追求一次性重写全部界面，而是先**统一底层**：
> 一个入口、一个令牌真源、一份无障碍基线、一套跨页配色契约。

---

## 1. 现在的样子

### 样式入口唯一

`index.html` 只保留一个样式入口：

```html
<link rel="stylesheet" href="/src/styles.css">
```

`src/styles.css` 是**层级清单**，按顺序 @import：

| 层 | 文件 | 职责 |
| --- | --- | --- |
| L0 | `styles/tokens.css` | 尺度 / 表面 / 语义 / 别名（唯一真源） |
| L1 | `styles/personas.css` | 六位引路人的房间底色、强调色与房间氛围 |
| L2 | `styles/00-base.css` | reset + 通用组件 |
| L3 | `styles/10…80-*.css` | 对话 / 工具 / 报告 / 引导等功能层 |
| L4 | `dock.css` | 底部 Dock（唯一来源，深浅主题只换令牌） |
| L5 | `claude-ui` `claude-refine` `liquid-glass` | 表现层（纸感 / 玻璃 / 精修） |
| L6 | `styles/90-result-shell.css` | 结果页五入口壳层 |
| L7 | `character-theme.css` `entry-flow.css` | 角色场景与入口流程 |
| L8 | `styles/tools2.css` | 工具弹窗杂志风（调色板已并入全局令牌） |
| L9 | `styles/a11y.css` | 焦点环 / 触控 / 降级（收口） |
| L10 | `unslop.css` | 遗留精修 |
| L11 | `styles/calendar.css` | 万年历 / 流日（长期停留的一屏，选择器唯一来源） |
| L12 | `styles/answer-book.css` | 答案之书（双视图 + 跨会话收藏，选择器唯一来源） |

动态层（`src/main.js` 懒加载，不阻塞首帧）：`enhance` / `evolve` / `guide` / `character-calculation` /
`character-report` / `chat-master` / `styles/95-editorial-polish` / `styles/97-uiux-polish` / `share-studio`。

> `styles/tools2.css` 走静态加载：它与 `unslop.css` 的工具弹窗精修存在同选择器覆盖，
> 放在静态层里才能保证精修层（后加载）在其之上生效。

### 令牌真源唯一

- `--c-*`（表面/文字/描边）、`--accent-h/s/l`、`--ac*` 别名**只能在** `styles/tokens.css` 与
  `styles/personas.css` 里定义；`tools/test-design-tokens.mjs` 会在 CI 阶段拦住第二次定义。
- 组件里不再写裸 hex：新增样式一律引用令牌；历史裸色按「离散的强调色 / 场景色 / 素材色」三类逐步收敛。

### 跨页同色

漏斗页（`public/funnel.html`，独立静态页）与应用端共用一份配色契约：

- 界面强调色：`GUIDE_V61[].color` = `personas.css` 的 `--persona-accent` = `public/funnel.css` 的 `--gold`
- 角色特质色：`HOME_THEMES[].accent` = `personas.css` 的 `--trait-color`
- 漏斗页样式已从内联 `<style>` 抽成 `public/funnel.css`（离线由 `public/sw.js` 一并缓存），
  以后两页的配色改动只需改 `personas.css` 与 `entry-personas.js` 各一处。

---

## 2. 本次重构修掉的既有问题

| 问题 | 现象 | 处理 |
| --- | --- | --- |
| 人物房间配色被覆盖 | `html[data-theme="dark"] #page1` 与人物块同特异性、且更晚加载，深色下六位引路人共用同一间房 | 删除该覆盖块，人物房间色统一收进 `personas.css` |
| 主题令牌重复定义 | `--c-*` 在 `theme-claude.css`、人物块、媒体查询里各写一遍 | 合并为 `tokens.css`（明暗两块）+ `personas.css`（人物覆盖） |
| 焦点环不一致 | 2px / 3px 两套实现，6 个文件各写一遍 | 统一到 `styles/a11y.css`（2px + 2px 偏移） |
| 触控尺寸散落 | 若干按钮小于 44px | `a11y.css` 统一 `min-height: var(--tap-min)` |
| Tools 2.0 样式未生效 | `src/tools2/tools2.css`（110KB）从未被任何入口引用，52 个类名只在文件里存在 | 移入 `src/styles/tools2.css` 并随 `main.js` 加载；按实际渲染类名裁剪到 50KB |
| `--tw-r` 一名两用 | 圆角 12px 覆盖了红色语义色，高风险徽章拿不到颜色 | 圆角改名 `--tw-radius*`，颜色恢复 `--tw-r` |
| 工具弹窗第二套配色 | `--tw-*` 自带固定金色调色板，不跟随人物 | 改为引用全局 `--tool-*` 令牌，跟随明暗与人物强调色 |
| 浅色免责提示对比不足 | `.ai-composer-note` 3.52:1 | 提到 `--c-text-3` + `--fs-micro`，回到 4.5:1 以上 |
| 主题回归测试长期失效 | `tools/test-theme-cascade.mjs` 断言的架构与代码已脱节 | 按新架构重写断言，现在可跑通并守住契约 |

---

## 3. 还没做完的（下一轮）

按收益排序：

1. **拆 `styles/00-base.css`（128KB 压缩层）**：按「重置 / 排版 / 卡片 / 表单 / 结果」拆成 5 个文件，
   去掉历史 mesh、光标、玻璃等已被后续层关闭的规则。
2. **合并表现层**：`claude-ui.css`（纸感扁平）与 `liquid-glass.css`（恢复玻璃）目前互相覆盖，
   应改成「一个主题层 + 一个材质层」两段式，而不是两套主题互相撤销。
3. **收敛 `!important`**：当前约 700 处，集中在 `chat-master` / `ig-dock` / `claude-refine`；
   逐模块把强制覆盖换成令牌与层级顺序。
4. **组件化**：`.tw-*` / `.wc-*` / `.card-*` / `.chip` 等命名空间并存，抽出 5–8 个真正复用的组件类。
5. **逐屏重写**：入口 → 预告 → 对话 → 报告，每屏按 `docs/design-system.md` 重排信息层级。

---

## 4. 相关命令

```bash
npm run build                     # 构建
node tools/test-design-tokens.mjs # 令牌契约（入口/真源/跨页同色/基线）
node tools/test-theme-cascade.mjs # 六位引路人主题映射（需要本地服务 + Chrome）
node tools/contrast.mjs           # 浅深两套皮肤的对比度巡检
npm run test:unit                 # 单元测试
```
