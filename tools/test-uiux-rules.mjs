/* UI/UX 规则回归：纯 Node，不需要浏览器。
   对应 ui-ux-pro-max 的优先级清单，只锁「会被后续改动悄悄改回去」的行为：
     1. 触控尺度 ≥44px（漏斗首屏 / 首屏弹窗 / 主应用小控件）
     2. 键盘可达：focus-visible 环、tablist 漫游焦点、抽屉焦点归还
     3. 读屏语义：进度、错误、加载文案有 role / aria-live
     4. 减少动效：视频与背景装饰在 prefers-reduced-motion 下停用
     5. 系统光标：只有自定义光标真正就绪时才隐藏原生指针
*/
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

const funnel = await read('public/funnel.html');
const index = await read('index.html');
const baseCss = await read('src/styles/00-base.css');
const polishCss = await read('src/styles/97-uiux-polish.css');
const navJs = await read('src/ui/navigation.js');
const mainJs = await read('src/main.js');

let pass = 0;
const ok = (condition, message) => {
  assert.ok(condition, message);
  pass++;
  console.log('  ✓ ' + message);
};

console.log('═══════════════════════════════════════════════');
console.log('  UI/UX 规则回归');
console.log('═══════════════════════════════════════════════\n');

/* ---- 1. 触控尺度 ---- */
ok(/\.persona-toggle\{[^}]*min-height:44px/.test(funnel), '引路人切换按钮 ≥44px');
ok(/\.persona-options button\{[^}]*min-height:44px/.test(funnel), '引路人选项 ≥44px');
ok(/width:44px;height:44px/.test(funnel) && funnel.includes('.menu-btn{'), '首屏菜单按钮 ≥44px');
ok(/\.fm-close\{width:44px;height:44px/.test(funnel), '抽屉关闭按钮 ≥44px');
ok(/\.skip\{[^}]*min-height:44px/.test(funnel), '过场「跳过」≥44px');
ok(/\.back\{[^}]*width:44px;height:44px/.test(funnel), '问卷返回按钮 ≥44px');
ok(/\.dc-seg button\{min-height:44px/.test(funnel), '快速起盘性别分段 ≥44px');
ok(/\.dc-style-btn\{min-height:44px/.test(funnel), '快速起盘语气选项 ≥44px');
ok(polishCss.includes('--uiux-touch: 44px') &&
   /\.lg-opt[^{]*\.result-style-option/.test(polishCss),
   '主应用小控件统一走 44px 令牌');

/* ---- 2. 键盘可达 ---- */
ok(funnel.includes('.opt:focus-visible{outline:2px solid var(--gold-soft)'),
   '问卷选项有 focus-visible 环');
ok(funnel.includes('.btn:focus-visible{outline:2px solid var(--gold-soft)'),
   '问卷确认 / 跳过按钮有 focus-visible 环');
ok(/\.fm-card:focus-visible[^{]*\{outline:2px solid #8a6d3b/.test(funnel),
   '抽屉卡片 / 页脚按钮有 focus-visible 环');
ok(navJs.includes('syncDockA11y') && navJs.includes('syncTabGroupA11y') &&
   navJs.includes("t.tabIndex = on ? 0 : -1"),
   '底部 Dock 使用漫游 tabindex，可方向键切换');
ok(index.includes('<nav class="ig-dock tab-bar result-dock" id="tabBar" role="tablist"'),
   '底部 Dock 是 nav + tablist，而不是一串匿名 div');
ok(navJs.includes("e.key === 'ArrowRight'") && navJs.includes("e.key === 'Home'"),
   '分段切换支持方向键 / Home / End');
ok(funnel.includes('if(open){var first=fmFocusables()[0];') &&
   funnel.includes('fmReturnFocus'),
   '菜单抽屉打开时聚焦、关闭时归还焦点');
ok(funnel.includes("if(e.key!=='Tab')return;") && funnel.includes('dcFocusables()'),
   '快速起盘弹窗把焦点困在弹窗内');
ok(index.includes('aria-label="回到顶部"'), '「回到顶部」有可读名称');
ok(index.includes('<a class="skip-link" href="#page1">') && polishCss.includes('.skip-link:focus-visible'),
   '提供「跳到主要内容」跳转链接并在聚焦时可见');
ok((index.match(/<div class="modal-close"/g) || []).length === 0,
   '关闭按钮已从 div 换成真实 button（可聚焦、可回车）');

/* ---- 3. 读屏语义 ---- */
ok(funnel.includes('id="pcount" aria-live="polite"'), '题号走 polite live region');
ok(funnel.includes('role="progressbar" aria-label="填写进度"'), '进度条有 progressbar 语义');
ok(funnel.includes("pb.setAttribute('aria-valuenow'"), '切题时同步 aria-valuenow');
ok(funnel.includes('<p class="err" id="qerr" role="alert">'), '问卷错误用 role=alert');
ok(funnel.includes('id="ltext" role="status"'), '加载文案会被辅助技术朗读');
ok(funnel.includes("b.setAttribute('role','checkbox')") &&
   funnel.includes("b.setAttribute('aria-checked'"),
   '多选题目用 checkbox 语义并同步 aria-checked');
ok(funnel.includes("box.setAttribute('role','radiogroup')") &&
   funnel.includes("b.setAttribute('role','radio')"),
   '单选题目用 radiogroup / radio 语义');

/* ---- 4. 减少动效 ---- */
ok(/@media \(prefers-reduced-motion:reduce\)\{[\s\S]*?#s-entry \.entry-video[\s\S]*?display:none/.test(funnel),
   '减少动效时首屏视频只留海报图');
ok(funnel.includes('REDUCE_MOTION') && funnel.includes("el.removeAttribute('autoplay')"),
   '减少动效时 JS 不再自动播放视频');
ok(/prefers-reduced-motion: reduce\)\s*\{[\s\S]*?:where\(\.mesh, \.particles\)[\s\S]*?animation: none/.test(polishCss),
   '减少动效时背景辉光 / 粒子停止动画');

/* ---- 5. 系统光标与主题细节 ---- */
ok(baseCss.includes('body.has-custom-cursor{cursor:none}') &&
   baseCss.includes('@media (hover:hover) and (pointer:fine)'),
   '只有精细指针 + 自定义光标就绪时才隐藏系统光标');
ok(mainJs.includes("classList.add('has-custom-cursor')"), '主脚本负责开启自定义光标类');
ok(/^\s*:root\{color-scheme:dark\}/m.test(funnel), '首屏声明 color-scheme:dark，原生控件不再发白');
ok(funnel.includes('overscroll-behavior:contain'), '整屏容器不再把滚动传给页面');
ok(polishCss.includes('@media print'), '打印时展开折叠面板并隐藏悬浮导航');

/* ---- 6. Dock 悬浮无底衬 ---- */
const igDock = await read('src/ig-dock.css');
ok(/body \.ig-dock\.tab-bar\{[\s\S]*?background:transparent!important;\r?\n\s*box-shadow:none!important;/.test(igDock),
   'Dock 容器透明：没有玻璃底板 / 投影');
ok(/body \.ig-dock\.tab-bar\{[\s\S]*?backdrop-filter:none!important/.test(igDock),
   'Dock 容器不再做背景模糊');
ok(/body \.ig-dock\.tab-bar\{[\s\S]*?border:0!important/.test(igDock),
   'Dock 容器没有描边（无胶囊轮廓）');
ok(/body \.ig-dock\.tab-bar::before,\r?\nbody \.ig-dock\.tab-bar::after\{[\s\S]*?content:none!important/.test(igDock),
   '玻璃的上缘反射 / 下缘折射已移除');
ok(/html\[data-theme="light"\] body \.ig-dock\.tab-bar\{[\s\S]*?background:transparent!important/.test(igDock),
   '浅色主题同样无底衬');
ok(/body \.ig-dock \.tab-item\.active\{[\s\S]*?color-mix\(in srgb,var\(--c-accent\) 17%,transparent\)/.test(igDock),
   '选中态只留一枚淡强调色片（无底板时的唯一衬底）');
ok(igDock.includes('filter:drop-shadow(0 1px 2px rgba(0,0,0,.28))'),
   '无底板托底，图标 / 标签补了轻描边保证可读');
ok(!/prefers-reduced-transparency[\s\S]{0,400}?\.ig-dock\.tab-bar[^{]*\{[\s\S]{0,200}?background:var\(--c-surface\)/.test(igDock),
   '降低透明度偏好下也不偷偷补回实心底板');

console.log(`\n全部通过：${pass} 项\n`);
