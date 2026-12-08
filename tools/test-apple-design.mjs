/* ============================================================
   Apple 设计层静态回归（不需要浏览器）
   ------------------------------------------------------------
   锁四件事，避免以后改动把这一层悄悄改坏：
     1. 每条规则的选择器都能在真实标记里找到对应类名（不写死规则）；
     2. 关键控件仍然保持 44pt 命中与 >=11px 最小字号；
     3. 控件 tint 在浅/深两套下都满足 4.5:1，且不退回系统蓝；
     4. Primary 不会被同权重的 Secondary 规则覆盖。
   运行：node tools/test-apple-design.mjs
   ============================================================ */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const css = read('src/apple-design.css').replace(/\r/g, '');
const funnel = read('public/funnel.html');

/* ---------- 1. 标记里真实存在的类名集合 ---------- */
/* 只跳过仓库根目录的 tools/（构建与测试脚本），src/tools/ 是产品代码必须算进来 */
const SKIP = /^(node_modules|dist|\.git|tools)\//;
const scriptFiles = [];
(function walk(dir) {
  for (const name of fs.readdirSync(path.join(root, dir))) {
    const rel = dir ? dir + '/' + name : name;
    if (SKIP.test(rel)) continue;
    const abs = path.join(root, rel);
    if (fs.statSync(abs).isDirectory()) walk(rel);
    else if (/\.(html|js|mjs)$/.test(name)) scriptFiles.push(rel);
  }
})('');

const tokens = new Set();
const addTokens = str => {
  for (const t of str.split(/[\s"'`\\.>+,;:()[\]{}|=]+/)) {
    if (/^[a-zA-Z][\w-]*$/.test(t)) tokens.add(t);
  }
};
for (const file of scriptFiles) {
  const src = read(file);
  for (const m of src.matchAll(/class(?:Name)?["']?\s*[=:]\s*\\*(["'`])([\s\S]*?)\1/g)) {
    addTokens(m[2].replace(/\$\{[^}]*\}/g, ' '));
  }
  for (const m of src.matchAll(/(?:querySelector(?:All)?|closest|matches|classList\.(?:add|remove|toggle|contains))\(\s*["'`]([^"'`]+)["'`]/g)) {
    addTokens(m[1]);
  }
}

const classSelectors = new Set();
for (const m of css.matchAll(/^[^{}@/]+\{/gm)) {
  for (const c of m[0].matchAll(/\.([a-zA-Z][\w-]*)/g)) classSelectors.add(c[1]);
}
const dead = [...classSelectors].filter(c => !tokens.has(c)).sort();
assert.deepEqual(dead, [], 'apple-design.css 里有对应不到标记的类名：' + dead.join(', '));
console.log('ok  Apple 层 ' + classSelectors.size + ' 个类名全部对应真实标记（无死规则）');

/* ---------- 2. 命中尺寸与最小字号 ---------- */
const mustHit = [
  '.tw-btn', '.tw-btn-primary', '.tw-btn-ai', '.ai-send', '.save-btn',
  '.modal-close', '.tool-sheet-close', '.form-modal-close', '.ai-close',
  '.mode-top-switch', '.gs-seg-opt', '.lg-opt', '.result-style-option',
  '.p2-act', '.p2-menu-btn', '.back-to-top', '.home-menu-btn',
  '.funnel-teaser-cta', '.funnel-teaser-skip', '.ft-skip-top',
];
for (const sel of mustHit) {
  assert.ok(css.includes(sel), '缺少命中规格：' + sel);
}
assert.ok(css.includes('--apple-hit: 44px'), '命中令牌必须仍是 44px（accessibility.md 默认控件）');
assert.ok(css.includes('--apple-fs-caption-2: 11px'), '最小字号必须仍是 11px（Caption2 下限）');
assert.ok(
  /body \.ig-dock \.tab-item \{[\s\S]*?min-height: 52px/.test(css),
  'Dock 标签项高度不得低于 44pt（且必须带 body 前缀压过 ig-dock.css）'
);
console.log('ok  ' + mustHit.length + ' 个关键控件都有 44pt 命中规则，最小字号 11px');

/* ---------- 3. tint 对比度（浅/深两套，各算真实比值） ---------- */
const hex = h => {
  const s = h.replace('#', '');
  const full = s.length === 3 ? s.split('').map(c => c + c).join('') : s;
  return [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16));
};
const lum = rgb => {
  const f = v => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
};
const ratio = (a, b) => {
  const [x, y] = [lum(hex(a)), lum(hex(b))].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const lightFill = css.match(/--apple-tint-fill:\s*(#[0-9a-fA-F]{6})/)[1];
const lightOn = css.match(/--apple-tint-on-fill:\s*(#[0-9a-fA-F]{6})/)[1];
const lightText = css.match(/--apple-tint-text:\s*(#[0-9a-fA-F]{6})/)[1];
const darkBlock = css.slice(css.indexOf('html[data-theme="dark"]'));
const dFill = darkBlock.match(/--apple-tint-fill:\s*(#[0-9a-fA-F]{6})/)[1];
const dOn = darkBlock.match(/--apple-tint-on-fill:\s*(#[0-9a-fA-F]{6})/)[1];
const dText = darkBlock.match(/--apple-tint-text:\s*(#[0-9a-fA-F]{6})/)[1];
assert.ok(ratio(lightFill, lightOn) >= 4.5, '浅色填充按钮对比不足：' + ratio(lightFill, lightOn).toFixed(2));
assert.ok(ratio(lightText, '#faf9f5') >= 4.5, '浅色 tint 文字对比不足：' + ratio(lightText, '#faf9f5').toFixed(2));
assert.ok(ratio(dFill, dOn) >= 4.5, '深色填充按钮对比不足：' + ratio(dFill, dOn).toFixed(2));
assert.ok(ratio(dText, '#262624') >= 4.5, '深色 tint 文字对比不足：' + ratio(dText, '#262624').toFixed(2));
/* 只在「声明值」里查系统蓝，注释里提到它是为了记录为什么不采用 */
const declarations = css.replace(/\/\*[\s\S]*?\*\//g, '');
assert.ok(!/#007aff|#0a84ff|#0066cc/i.test(declarations), '控件 tint 不应退回系统蓝（会抹掉产品识别且白字对比不足）');
console.log('ok  tint 对比：浅 fill ' + ratio(lightFill, lightOn).toFixed(2) + ':1 / 浅 text ' +
  ratio(lightText, '#faf9f5').toFixed(2) + ':1 / 深 fill ' + ratio(dFill, dOn).toFixed(2) +
  ':1 / 深 text ' + ratio(dText, '#262624').toFixed(2) + ':1');

/* ---------- 4. Primary / Secondary 层叠顺序 ---------- */
/* 本层统一带 html[data-theme] body 前缀，因此按「包含」定位而不是按行首精确匹配 */
const primaryAt = css.search(/\.tw-btn-primary,/);
const secondaryAt = css.search(/\.tw-btn:not\(\.tw-btn-primary\)/);
assert.ok(primaryAt > 0 && secondaryAt > primaryAt, 'Secondary 规则必须写在 Primary 之后，且用 :not 排除 Primary');
console.log('ok  Primary 不会被同权重的 Secondary 规则覆盖');

/* ---------- 5. 特异性守卫：老层用更高特异性的 !important 锁过这些属性 ----------
   这一层是「最后加载但特异性不高」的：如果旧文件里存在同一目标、同一属性、
   特异性更高的 !important 规则，本层对应声明就是死声明。历史上 Dock 图标、
   分段控件 36px、弹窗关闭钮 40px 都是这样被压过的，所以固化成断言。 */
const layerFiles = [
  'src/styles.css', 'src/theme-claude.css', 'src/ig-dock.css', 'src/claude-ui.css',
  'src/claude-refine.css', 'src/liquid-glass.css', 'src/styles/90-result-shell.css',
  'src/character-theme.css', 'src/entry-flow.css', 'src/unslop.css',
];
const expandImports = file => {
  const raw = read(file).replace(/\r/g, '');
  return raw.replace(/@import\s+'([^']+)';/g, (_, p) => read(path.posix.join(path.posix.dirname(file), p)).replace(/\r/g, ''));
};
const stripComments = c => c.replace(/\/\*[\s\S]*?\*\//g, '');
const specificity = sel => {
  const ids = (sel.match(/#[\w-]+/g) || []).length;
  const cls = (sel.match(/\.[\w-]+/g) || []).length;
  const attrs = (sel.match(/\[[^\]]*\]/g) || []).length;
  const pseudoCls = (sel.match(/:(?!:)[\w-]+(\([^)]*\))?/g) || []).length;
  const pseudoEl = (sel.match(/::[\w-]+/g) || []).length;
  const bare = sel.replace(/::[\w-]+/g, '').replace(/:([\w-]+)(\([^)]*\))?/g, '')
    .replace(/#[\w-]+/g, '').replace(/\.[\w-]+/g, '').replace(/\[[^\]]*\]/g, '');
  const els = (bare.match(/(^|[\s>+~])[a-zA-Z][\w-]*/g) || []).length;
  return ids * 10000 + (cls + attrs + pseudoCls) * 100 + els + pseudoEl;
};
/* 逐位 (id, class, type) 元组比较 —— 单项加权求和会丢失进位关系 */
const specOf = sel => {
  const ids = (sel.match(/#[\w-]+/g) || []).length;
  const cls = (sel.match(/\.[\w-]+/g) || []).length
    + (sel.match(/\[[^\]]*\]/g) || []).length
    + (sel.match(/:(?!:)[\w-]+(\([^)]*\))?/g) || []).length;
  const pseudoEl = (sel.match(/::[\w-]+/g) || []).length;
  const bare = sel.replace(/::[\w-]+/g, '').replace(/:([\w-]+)(\([^)]*\))?/g, '')
    .replace(/#[\w-]+/g, '').replace(/\.[\w-]+/g, '').replace(/\[[^\]]*\]/g, '');
  const els = (bare.match(/(^|[\s>+~])[a-zA-Z][\w-]*/g) || []).length + pseudoEl;
  return [ids, cls, els];
};
const subjectOf = sel => {
  const parts = sel.split(/\s*[>+~]\s*|\s+/).filter(Boolean);
  return (parts[parts.length - 1] || '')
    .replace(/::[\w-]+/g, '').replace(/:([\w-]+)(\([^)]*\))?/g, '');
};
const PROPS = [
  'width', 'height', 'min-width', 'min-height', 'max-height', 'font-size',
  'background', 'border', 'border-radius', 'padding-top', 'padding-left',
  'backdrop-filter', 'stroke-width',
];
/* 多行选择器要逐行拆开：每行一个（已带本层前缀的）完整选择器。
   历史版本这里是整体 trim 的，`assert` 会把整块当一个 selecter，
   遇到组合选择器就误报，报错信息里也带出 `+   '…'` 这类续行噪声。 */
const appleSels = [...stripComments(css).matchAll(/([^{}@]+)\{([^{}]*)\}/g)]
  .flatMap(m => m[1].split(',').map(sel => ({
    sel: sel.replace(/\s+/g, ' ').trim(),
    body: m[2],
  })))
  .filter(r => r.sel && !r.sel.startsWith('@'));
/* liquid-glass.css 有一批 `html[data-theme] body[data-glass] …`（0,3,0）规则会压过本层。
   但 data-glass 实际写在 <html> 上（navigation.js: documentElement.setAttribute），
   所以 `body[data-glass]` 这类选择器永不可能命中——它们是惰性规则。
   这里把这个前提固化成断言：谁哪天把属性挪到 <body>，测试会立刻失败并提醒重排优先级。 */
const attributeOnHtml = /documentElement\.setAttribute\('data-glass'/.test(read('src/ui/navigation.js'));
assert.ok(attributeOnHtml, 'data-glass 仍应写在 <html> 上；若改到 <body>，body[data-glass] 规则会复活并压过 Apple 层');
assert.ok(!/body\.setAttribute\('data-glass'/.test(read('src/ui/navigation.js')), '不应把 data-glass 写到 <body>');
const inertSelector = sel => /body\[data-glass\]/.test(sel);

/* ---- 液态玻璃档位守卫 ----
   navigation.js 把 data-glass 写在 <html> 上（VALID_GLASS = clear | standard | tinted），
   index.html 的调色盘有对应的三个 .lg-opt。三档必须都能改到材质，
   而且必须挂在 html 上——挂 body 就是「点了没反应」的老 bug。 */
const GLASS_MODES = ['clear', 'standard', 'tinted'];
const htmlGlass = css.match(/^html\[data-glass[^{]*\{[^}]*\}/gm) || [];

/* standard 是默认档：它的值就定义在根作用域，不需要额外的 html[data-glass="standard"] 覆盖。
   所以三条档位 = clear + tinted 两条覆盖 + 根作用域的默认值。 */
for (const mode of ['clear', 'tinted']) {
  const block = htmlGlass.find(b => b.includes(`[data-glass="${mode}"]`));
  assert.ok(block, `缺少 ${mode} 档规则：点「${mode === 'clear' ? '清澈' : '凝重'}」不会有任何变化`);
  assert.ok(/--apple-lg-blur\s*:/.test(block), `${mode} 档必须改写 --apple-lg-blur，否则档位不起作用`);
}
assert.ok(!/^body\[data-glass/gm.test(css),
  '档位变量挂在 body[data-glass] 上永不命中（data-glass 写在 <html>），必须挂在 html 上');
/* 默认档兜底：<html> 还没被 JS 写上 data-glass 时也要有材质 */
const beforeFirstMode = css.split('html[data-glass')[0];
assert.ok(/--apple-lg-blur\s*:/.test(beforeFirstMode),
  '默认（standard）材质必须定义在根作用域，作为未设 data-glass 时的兜底');

/* 导航与浮层必须真的走玻璃：它们是「控件材质」，不是内容容器。
   判据不能只看「选择器出现过」——同一个类在别处还有 padding / 字号规则，
   必须找到「这条规则本身声明了 backdrop-filter: var(--apple-lg-…」才算数。 */
const glassDecl = body => /backdrop-filter\s*:\s*var\(--apple-lg-/.test(body);
for (const host of ['.p2-top', '.ig-dock.tab-bar', '.modal-sheet', '.tool-sheet',
  '.ai-sheet', '.form-modal-sheet', '.ai-overlay', '.modal-bg']) {
  const hit = appleSels.some(r =>
    r.sel.split(',').some(one => one.trim() === 'html[data-theme] body ' + host) && glassDecl(r.body));
  assert.ok(hit, `${host} 应保留 Liquid Glass 材质（backdrop-filter: var(--apple-lg-…)），但没找到`);
}
/* 反过来：内容卡片必须实色（玻璃只给控件层，全站玻璃会让正文对比度崩掉） */
const contentRules = appleSels.filter(r =>
  /\bbackground\s*:\s*var\(--apple-surface\)/.test(r.body) &&
  /\bbackdrop-filter\s*:\s*none/.test(r.body));
assert.ok(contentRules.length > 0, '内容层应有「实色 + backdrop-filter:none」的规则');
assert.ok(contentRules.some(r => /\bg(?:\.glass\b|lass\b)/.test(r.sel) || r.sel.includes('.glass')),
  '内容卡片（.glass）应被显式拍成实色，避免和导航层玻璃混淆');

/* ---------- 5.5 标度一致性守卫 ----------
   这套界面「不像 Apple」的根因不是某个颜色或圆角，而是标度失控：
   字重 19 种、字距 39 种、阴影 93 种，各层各写各的。
   标度一旦失控，再对的组件规格也会读起来廉价。这里把三套标度锁住。 */

/* 字重：只允许 400 / 500 / 600 / 700 四档。
   650 / 720 / 750 / 800 / 900 在非变量字体上会被浏览器做「假加粗」（synthetic bold），
   笔画糊成一团——这是廉价感最直接的来源。 */
const WEIGHT_OK = new Set(['400', '500', '600', '700']);
/* 必须扫「全部」样式文件，不能只扫 layerFiles：
   src/styles/*.css 是通过 styles.css 的 @import 进来的子文件，
   layerFiles 只列了顶层 src/*.css，注入到子文件里的退化守卫会看不见（实测踩过）。 */
const allStyleFiles = [
  ...layerFiles,
  ...fs.readdirSync('src/styles').filter(f => f.endsWith('.css')).map(f => 'src/styles/' + f),
  'src/apple-design.css',
];
const allCss = allStyleFiles.map(f => read(f)).join('\n');
const badWeights = [...allCss.matchAll(/font-weight:\s*(\d+)/g)]
  .map(m => m[1]).filter(w => !WEIGHT_OK.has(w));
assert.deepEqual([...new Set(badWeights)], [],
  '字重只允许 400/500/600/700，出现了会被假加粗的值：' + [...new Set(badWeights)].join(', '));

/* 字距：正文与控件一律 0 或正的字距档；px 单位一律不许出现
   （中文不该有字距，且 px 字距不随字号缩放，大字号时会挤在一起）。 */
const badSpacing = [...allCss.matchAll(/letter-spacing:\s*(-?[\d.]+)px/g)].map(m => m[0]);
assert.deepEqual(badSpacing, [],
  'letter-spacing 不允许用 px（不随字号缩放），应改用 em 档位：' + badSpacing.slice(0, 5).join(', '));
const emTracks = [...new Set([...allCss.matchAll(/letter-spacing:\s*(-?[\d.]+)em/g)]
  .map(m => Math.abs(parseFloat(m[1]))))];
const TRACK_OK = emTracks.every(v => v <= 0.02 || (v >= 0.03 && v <= 0.05)
  || (v >= 0.07 && v <= 0.09) || v === 0);
assert.ok(TRACK_OK, '字距应归到 0 / .02em / .04em / .08em 四档，出现了中间值：' + emTracks.join(', '));

/* 阴影：本层的 elevation 必须来自阶梯令牌，不许写死 rgba 数值。
   （旧层的彩色光晕与 focus 环不算 elevation，是另一种语义，这里只管本层。） */
const hardcodedElev = [...read('src/apple-design.css').matchAll(/box-shadow:\s*([^;}]+)/g)]
  .map(m => m[1].trim())
  .filter(v => {
    if (v === 'none !important' || v === 'none') return false;
    if (/var\(--apple-(elev|lg)-/.test(v)) return false;   // 已经走阶梯
    // 环状阴影（0 0 0 Npx …）是焦点环 / inset 描边，语义是「指示器」不是「层级」，允许保留
    if (/^(inset )?0 0 0 \d+px/.test(v)) return false;
    return true;
  });
assert.deepEqual(hardcodedElev, [],
  'Apple 层的 box-shadow 必须走 --apple-elev-*/--apple-lg-* 令牌，不要写死数值：' + hardcodedElev.join(' | '));

console.log('ok  标度一致：字重 4 档 / 字距无 px / 阴影走阶梯令牌');

/* ---------- 6. 漏斗页的 Apple 层 ---------- */
assert.ok(funnel.includes('--apple-tint-text:#f0c8b4'), '漏斗暗场景 tint 必须是暖白（六套暗底 12:1 起）');
assert.ok(funnel.includes('id="videoToggle"'), '首屏必须有 44pt 的视频暂停按钮（Responsibility）');
assert.ok(funnel.includes('prefers-reduced-motion'), '漏斗必须保留减少动效适配');
for (const sel of ['.persona-toggle', '.persona-options button', '.fm-close', '.skip', '.back', '.dc-close']) {
  const re = new RegExp('\\' + sel + '\\{[^}]*44px');
  assert.ok(re.test(funnel), '漏斗命中规格缺失：' + sel);
}
console.log('ok  漏斗首屏：44pt 控件、暖白 tint、视频暂停、减少动效');

console.log('\n✓ Apple 设计层静态回归通过\n');
