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
/* 漏斗样式已从内联 <style> 抽成 public/funnel.css（与主应用共用同一份配色契约），
   因此「样式断言」读样式表，「标记 / 脚本断言」仍读 HTML。 */
const funnelCss = await read('public/funnel.css');
const index = await read('index.html');
const baseCss = await read('src/styles/00-base.css');
const polishCss = await read('src/styles/97-uiux-polish.css');
const navJs = await read('src/ui/navigation.js');
const mainJs = await read('src/main.js');
const tokensCss = await read('src/styles/tokens.css');
const a11yCss = await read('src/styles/a11y.css');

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
ok(/\.persona-toggle\{[^}]*min-height:44px/.test(funnelCss), '引路人切换按钮 ≥44px');
ok(/\.persona-options button\{[^}]*min-height:44px/.test(funnelCss), '引路人选项 ≥44px');
ok(/width:44px;height:44px/.test(funnelCss) && funnelCss.includes('.menu-btn{'), '首屏菜单按钮 ≥44px');
ok(/\.fm-close\{width:44px;height:44px/.test(funnelCss), '抽屉关闭按钮 ≥44px');
ok(/\.skip\{[^}]*min-height:44px/.test(funnelCss), '过场「跳过」≥44px');
ok(/\.back\{[^}]*width:44px;height:44px/.test(funnelCss), '问卷返回按钮 ≥44px');
ok(/\.dc-seg button\{min-height:44px/.test(funnelCss), '快速起盘性别分段 ≥44px');
ok(/\.dc-style-btn\{min-height:44px/.test(funnelCss), '快速起盘语气选项 ≥44px');
ok(polishCss.includes('--uiux-touch: var(--tap-min)') &&
   tokensCss.includes('--tap-min: 44px') &&
   /\.lg-opt[^{]*\.result-style-option/.test(polishCss),
   '主应用小控件统一走 44px 令牌');

/* ---- 2. 键盘可达 ---- */
ok(funnelCss.includes('.opt:focus-visible{outline:2px solid var(--gold-soft)'),
   '问卷选项有 focus-visible 环');
ok(funnelCss.includes('.btn:focus-visible{outline:2px solid var(--gold-soft)'),
   '问卷确认 / 跳过按钮有 focus-visible 环');
ok(/\.fm-card:focus-visible[^{]*\{outline:2px solid #8a6d3b/.test(funnelCss),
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
ok(index.includes('<a class="skip-link" href="#page1">') && a11yCss.includes('.skip-link:focus-visible'),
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
ok(/@media \(prefers-reduced-motion:reduce\)\{[\s\S]*?#s-entry \.entry-video[\s\S]*?display:none/.test(funnelCss),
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
ok(/^\s*:root\{color-scheme:dark\}/m.test(funnelCss), '首屏声明 color-scheme:dark，原生控件不再发白');
ok(funnelCss.includes('overscroll-behavior:contain'), '整屏容器不再把滚动传给页面');
ok(polishCss.includes('@media print'), '打印时展开折叠面板并隐藏悬浮导航');

/* ---- 6. Dock 悬浮液态玻璃（唯一来源 src/dock.css） ---- */
const dockCss = await read('src/dock.css');
const dockContainer = dockCss.match(/body \.ig-dock\.tab-bar \{([\s\S]*?)\n\}/)?.[1] || '';
ok(/background: var\(--dock-glass-fill\)/.test(dockContainer) &&
   /box-shadow: var\(--dock-glass-shadow\)/.test(dockContainer),
   'Dock 容器是玻璃胶囊：半透明渐变底板 + 外投影');
ok(/backdrop-filter: var\(--dock-glass-blur\)/.test(dockContainer) &&
   /-webkit-backdrop-filter: var\(--dock-glass-blur\)/.test(dockContainer),
   'Dock 容器带背景模糊（液态玻璃本体）');
ok(/border: 1px solid var\(--dock-glass-border\)/.test(dockContainer),
   '玻璃有一圈 1px 高光边，胶囊轮廓清晰');
ok(/position: fixed/.test(dockContainer) && /border-radius: var\(--dock-radius\)/.test(dockContainer),
   '悬浮定位 + 全圆胶囊圆角');
ok(/--dock-glass-fill: linear-gradient/.test(dockCss) &&
   /\.ig-dock\.tab-bar::before \{[\s\S]*?background: var\(--dock-glass-sheen\)/.test(dockCss),
   '上缘液态高光层（::before）存在并跟随主题');
ok(/\.ig-dock\.tab-bar::after \{[\s\S]*?inset 0 0 0 1px var\(--dock-glass-rim\)/.test(dockCss),
   '内壁强调色雾光环（::after）把玻璃与选区连成一体');
ok(/\[data-theme="light"\] \{[\s\S]*?--dock-glass-fill:/.test(dockCss),
   '浅色主题只换玻璃令牌，不重写容器规则');
ok(/--dock-pill: color-mix\(in srgb, var\(--c-accent\) 20%, transparent\)/.test(dockCss),
   '选中态是玻璃里的实心药丸（淡强调色 + 细内环）');
ok(/--dock-fab-fill: linear-gradient/.test(dockCss) &&
   /\.ai-fab-icon::before \{[\s\S]*?border-radius: 50%/.test(dockCss),
   '中央 WEN 是一颗带液态高光的强调色玻璃球');
ok(/grid-template-columns: repeat\(5, minmax\(0, 1fr\)\)/.test(dockCss),
   '五项共用同一套网格，中央入口不再靠绝对定位撑开');
ok(/--dock-touch: 44px/.test(dockCss), '每一项保留 44px 最小命中区');
ok(/prefers-reduced-transparency[\s\S]{0,400}--dock-glass-fill: var\(--c-bg-2\)/.test(dockCss),
   '降低透明度偏好下退化为实心地板，而不是留一块镂空');
ok(/@supports not \(\(backdrop-filter/.test(dockCss),
   '不支持 backdrop-filter 的浏览器有实心兜底');

/* ---- 6b. 预览环境不得被 Service Worker 接管 ---- */
/* 预览域名形如 {port}-{sandboxId}.e2b.app。之前只认 localhost，
   结果预览里注册了 SW，返回改动前的样式与脚本（表现为「改了没生效」）。 */
ok(index.includes("location.hostname.endsWith('.e2b.app')"),
   '预览 / 沙箱域名按开发处理，不注册 Service Worker');
ok(/location\.hostname === 'localhost'[\s\S]{0,200}e2b\.app/.test(index),
   '本地与预览共用一个 isDevServer 判定');

/* ---- 6c. 玻璃要真的「看得出是一块材质」 ---- */
/* 填充色若贴近页面底色，玻璃会消失成几个悬空图标：
   深色主题用白色 16% 抬亮顶部、黑色 12% 压暗底部，跨过底色才有体积。 */
ok(/--dock-glass-fill: linear-gradient\(180deg,\s*\n\s*color-mix\(in srgb, #fff 16%, transparent\)/.test(dockCss),
   '深色玻璃顶部抬亮 16%（否则与页面底无差别）');
ok(/color-mix\(in srgb, #000 12%, transparent\) 100%\)/.test(dockCss),
   '深色玻璃底部压暗 12%，渐层跨过底色形成厚度');
ok(/--dock-glass-border: color-mix\(in srgb, #fff 24%, transparent\)/.test(dockCss),
   '边线对底色 ≥1.8:1，胶囊轮廓立得住');
ok(/--dock-glass-fill: linear-gradient\(180deg,\s*\n\s*rgba\(255, 255, 255, \.96\)/.test(dockCss) &&
   /color-mix\(in srgb, var\(--c-text-hi\) 9%/.test(dockCss),
   '浅色玻璃改用白提亮 + 墨压暗（米白底上「加白」看不出材质）');

/* ---- 7. 统一后：Dock 规则只应出现在 dock.css ---- */
const dockOwners = ['src/styles/00-base.css', 'src/claude-ui.css', 'src/claude-refine.css',
  'src/liquid-glass.css', 'src/styles/90-result-shell.css', 'src/chat-master.css',
  'src/styles/95-editorial-polish.css', 'src/enhance.css', 'src/evolve.css', 'src/guide.css',
  'src/character-report.css', 'src/character-calculation.css', 'src/unslop.css', 'src/entry-flow.css'];
const dockToken = /\.(?:ig-dock|tab-bar|tab-bar-inner|tab-item|tab-indicator|ai-fab|ig-nav-icon|ig-nav-label)\b/;
/* 一条规则的「选择器组全部由 Dock 令牌组成」才算 Dock 视觉声明；
   基础 reset 里顺带出现的 .tab-item（如 cursor:pointer 清单）不算。 */
function dockOnlyRules(css) {
  return (css.replace(/\/\*[\s\S]*?\*\//g, '').match(/[^{}]+\{[^{}]*\}/g) || [])
    .filter((block) => {
      const selector = block.slice(0, block.indexOf('{'));
      const parts = selector.split(',').map((x) => x.trim()).filter(Boolean);
      // 「.ai-fab::after / .ai-fab-text」只是借用 Dock 类名的通用装饰 / 语义样式
      const isDock = (part) => dockToken.test(part) &&
        !/\.(ai-fab-(?:text|icon))/i.test(part) && !/\.ai-fab::?after/i.test(part);
      return parts.length > 0 && parts.every(isDock) && parts.some(isDock);
    });
}
for (const file of dockOwners) {
  ok(dockOnlyRules(await read(file)).length === 0,
     `${file} 不再声明 Dock 视觉（统一到 src/dock.css）`);
}

console.log(`\n全部通过：${pass} 项\n`);
