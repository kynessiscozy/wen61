# 问问大师 · 设计系统（Design System）

> 方法论来自 [UI/UX Pro Max](https://github.com/prakharbhanu88-star/uiux-pro-max-skill)（设计意图 → 令牌 → 组件的推导流程），
> 配色与气质保留本产品「东方命理 × 西方星象」的身份，不套用通用模板。
>
> 落地文件：
> | 文件 | 职责 |
> | --- | --- |
> | `src/styles/tokens.css` | 尺度 / 表面 / 语义 / 别名 —— 唯一真源 |
> | `src/styles/personas.css` | 六位引路人的强调色与房间氛围 |
> | `src/styles/a11y.css` | 焦点环 / 触控尺寸 / 降级策略 |
> | `public/funnel.css` | 漏斗页（独立静态页）样式，配色与上表同源 |
>
> 守卫：`node tools/test-design-tokens.mjs`（入口唯一 / 真源唯一 / 跨页同色 / 基线唯一）

---

## 1. 设计原则

| 原则 | 说明 | 落地 |
| --- | --- | --- |
| 一屏一件事 | 入口屏只做选择与进场，报告屏才读数据 | `docs/content-flow.md` |
| 表面共享，人物有别 | 控件表面只随明暗变，引路人只改强调色与房间氛围 | `personas.css` 不定义 `--c-surface` |
| 令牌优先，禁止硬编码 | 组件不写裸 hex / 裸间距，一律引用令牌 | `test-design-tokens.mjs` 守卫真源唯一 |
| 一次只说一件事 | 同一句解释只出现在一个屏 | 见 `docs/content-flow.md` |
| 动效有因 | 每个动画都表达因果，不是装饰 | `--dur-*` / `--ease-*` 统一节奏 |

## 2. 尺度（L0）

| 令牌 | 值 | 用途 |
| --- | --- | --- |
| `--sp-1 … --sp-12` | 4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48 / 64 / 80 / 96 px | 4·8 递增制，间距只允许取这些值 |
| `--fs-micro … --fs-display` | 11 / 12 / 13 / 14 / 15 / 17 / 20 / 24 / 30 / 40 px | px 固定值；中文正文下限 11px，禁止 em 相乘 |
| `--lh-tight … --lh-loose` | 1.25 / 1.4 / 1.6 / 1.75 | 正文 1.6，长文 1.75 |
| `--r-xs … --r-full` | 6 / 8 / 12 / 16 / 20 / 26 / 999 px | 全站只允许这 7 档圆角 |
| `--shadow-1 … --shadow-4` | 4 档 | 与表面层级一一对应，不写随机阴影 |
| `--dur-fast … --dur-enter` | 120 / 180 / 240 / 320 / 400 ms | 微交互 150–300ms，进出场 ≤400ms |
| `--ease-standard / entrance / exit / spring` | 四条曲线 | 全站统一节奏，只动 transform / opacity |
| `--z-base … --z-cursor` | 0/10/20/40/90/250/400/1000/9998 | 固定刻度，避免 z-index 打架 |
| `--tap-min` | 44px | 所有可点元素的最小尺寸 |
| `--focus-width / --focus-offset / --focus-color` | 2px / 2px / 强调色 | 焦点环永不移除 |
| `--container-sm … --container-xl` | 540 / 660 / 760 / 1120 px | 版心宽度，标题与正文共用一条中线 |

## 3. 表面与语义（L1 / L2）

两套共享表面，明暗切换：

> 明暗两套**共享**表面；深色下每位引路人再用自己的房间底色覆盖（见第 4 节）。

| 令牌 | 浅色（纸面） | 深色（墨底） |
| --- | --- | --- |
| `--c-bg` | `#faf9f5` | `#090f17` |
| `--c-bg-2` | `#f0eee6` | `#0d1622` |
| `--c-surface` | `#ffffff` | `#111c29` |
| `--c-surface-2 / 3 / 4` | `#f7f6f1` / `#efeee7` / `#e8e6dd` | 半透明白阶 |
| `--c-text / 2 / 3 / 4 / hi` | `#141413` → `#0f0f0e` | `#eef5fa` → `#ffffff` |
| `--c-border / 2 / 3` | 墨色 10% / 16% / 24% | 银蓝 14% / 24% / 38% |
| `--c-accent` | 人物色（压低明度） | 人物色（提亮） |
| `--c-green / red / orange / yellow / teal / purple` | 压低明度版 | 提亮版 |
| `--wx-mu / huo / tu / jin / shui` | 五行色 | 五行色（深底提亮） |

派生别名（旧组件仍在用，禁止再新增）：`--accent` `--ac` `--ac1…--ac5` `--ac-text` `--ac-dim` `--ac-glow` `--green` `--red` … `--r` `--rs` `--rx` `--glass-*` `--sf` `--serif` `--display`。

## 4. 人物主题（L1 覆盖）

六位引路人 = 六套「房间底色 + 界面强调色 + 房间氛围」：
深色下人物块覆盖共享表面（每位引路人有自己的房间色），浅色仍是同一张纸面；

| 引路人 | 主题键 | 房间底色 `--c-bg` | 界面强调色（= 漏斗 `--gold`） | 角色特质色 `--trait-color` |
| --- | --- | --- | --- | --- |
| 月白 Moonfox | `moonfox` | `#090f17` | `#b9dbef` | `#81cfff` |
| 玉宸 Yuchen | `yuchen` | `#10140e` | `#d3dda6` | `#68d3a8` |
| 夕瑶 Xingling | `xingling` | `#1b0d18` | `#ff9ac6` | `#f5a9c0` |
| 焱绒 Diyan | `diyan` | `#0e0a07` | `#dfb36c` | `#f0b86e` |
| 絮羽 Muse | `muse` | `#160d1a` | `#e6cf9a` | `#c9a6f5` |
| 星罗 Xingluo | `xingluo` | `#0a0d20` | `#a9bcf5` | `#91b4ff` |

- 界面强调色与房间底色跨页唯一：`src/ui/entry-personas.js` 的 `GUIDE_V61[].color` / `.bg`
  ↔ `personas.css` ↔ `public/funnel.css` 的 `--gold` / `--bg`。
- 角色特质色跟随角色美术（`HOME_THEMES[].accent`），供 3D 星盘与特质卡使用，不随明暗改变。
- 房间氛围（`--home-bg` / `--home-card` / `--home-accent` / 背景幕布四段）描述首页立绘场景，只在 `personas.css` 定义。

## 5. 无障碍基线（`src/styles/a11y.css`）

| 项 | 规则 |
| --- | --- |
| 对比度 | 正文 ≥ 4.5:1，大字 ≥ 3:1；`tools/contrast.mjs` 巡检浅深两套皮肤 |
| 焦点环 | 2px 强调色 + 2px 偏移，`:focus-visible` 唯一实现在 a11y.css |
| 触控尺寸 | 可点元素 ≥ 44×44（`.p2-act` / `.modal-close` 等图标按钮同） |
| 动效降级 | `prefers-reduced-motion` 全局降级到 0.001ms |
| 透明度降级 | `prefers-reduced-transparency` 关闭毛玻璃 |
| 高对比 | `prefers-contrast: more` 提升描边与次级文字对比 |
| 阅读辅助 | `.sr-only`、`.skip-link` |

## 6. 组件约定（写新界面时照抄）

```html
<button class="btn btn-primary">主要动作</button>   <!-- 每屏只有一个 primary -->
<div class="card">…</div>                            <!-- 1px 描边 + 轻阴影 -->
<span class="badge">…</span>                         <!-- --fs-micro -->
```

- 描边用 `--c-border*`，底色用 `--c-surface*`，强调色只出现在关键动作与选中态。
- 不使用 Emoji 当图标；图标统一线性风格，尺寸 16 / 20 / 24。
- 表单必须有可见 label，错误信息紧贴字段，提交中按钮禁用并给进度反馈。
- 空态要有说明 + 一个可执行动作；破坏性操作二次确认。

## 7. 检查清单（交付前）

- [ ] 无 Emoji 图标、无裸 hex、无裸间距
- [ ] 焦点环可见，键盘可达
- [ ] 375 / 768 / 1024 / 1440 四档无横向滚动
- [ ] `prefers-reduced-motion` / `reduced-transparency` / `contrast` 三档生效
- [ ] 浅深两套皮肤对比度达标
- [ ] `node tools/test-design-tokens.mjs` 与 `node tools/contrast.mjs` 通过
