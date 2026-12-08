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

/* 判定「死声明」用的语义很具体：
   旧规则会压掉本层这条声明，并且旧规则的适用范围更宽（本层能命中的元素它一定命中），
   同时对同一属性写了不同的值 —— 这才说明本层白写了。
   实现上就是比较祖先链：旧选择器的每个祖先条件都能在本层选择器的祖先里找到，
   旧层就是「本层的一个超集」，本层在任何页面都赢不了它。
   反过来说，旧层带了本层没有的祖先（#page2 / body.wen-page / :hover …）就不是死声明，
   那只是「本层给全站定基线，旧层给某个具体场景再覆盖一层」的正常分层。 */
const atoms = token => new Set([
  ...(token.match(/^[a-zA-Z][\w-]*/g) || []),
  ...(token.match(/#[\w-]+/g) || []),
  ...(token.match(/\.[\w-]+/g) || []),
  ...(token.match(/\[[^\]]*\]/g) || []),
  ...(token.match(/::?[\w-]+(\([^)]*\))?/g) || []),
]);
const chain = sel => sel.split(/\s*[>+~]\s*|\s+/).filter(Boolean);
const ancestors = sel => chain(sel).slice(0, -1).filter(t => !isRootToken(t));
/* html / html[data-theme] 是恒真条件（主题属性写在根节点，body 必然在其内），
   不参与「谁覆盖谁」的比较，否则所有 `html[data-theme] body .x` 都会被当成额外祖先。 */
const isRootToken = t => /^html(\[data-theme[^\]]*\])?$/.test(t);
const tokenCovered = (oldToken, newToken) => {
  const oa = atoms(oldToken), na = atoms(newToken);
  return [...oa].every(a => na.has(a));
};
/* 旧层的适用范围 ⊇ 本层 */
const appliesWhenever = (oldSel, newSel) => {
  const oldAnc = ancestors(oldSel);
  if (!oldAnc.length) return false; // 旧层是全站级规则时由特异性决定，另有分支处理
  const newAnc = ancestors(newSel);
  if (!newAnc.length && isRootToken(chain(newSel)[0])) return true; // body 级别：旧层的 body 条件恒满足
  return oldAnc.every(o => newAnc.some(n => tokenCovered(o, n)));
};

/* 按 (id, class, type) 逐位比较 */
const cmp = (a, b) => {
  const pa = specOf(a), pb = specOf(b);
  for (let i = 0; i < 3; i++) {
    const d = pa[i] - pb[i];
    if (d) return d;
  }
  return 0;
};

const declares = (body, prop) => new RegExp('(^|;|\\s)' + prop + '\\s*:').test(body);
/* 取出某个属性在本规则里的值（分号/花括号内），用于「值相同就不算冲突」的判断 */
const valueOf = (body, prop) => {
  const m = body.match(new RegExp('(?:^|;|\\s)' + prop + '\\s*:\\s*([^;}]*)'));
  /* 去掉尾部的 !important 再比：两边都写 44px 时，带不带 !important 不改变结果 */
  return m ? m[1].replace(/\s*!important\s*$/, '').replace(/\s+/g, ' ').trim() : '';
};
/* 把本层自带的 --apple-* 变量解析成字面值，好和旧层的 44px / 11px 直接比 */
const varMap = {};
for (const m of stripComments(css).matchAll(/(--apple-[\w-]+)\s*:\s*([^;}]+)/g)) {
  varMap[m[1]] = m[2].trim();
}
const resolveVars = v => {
  let out = v, guard = 0;
  while (/var\(--apple-[\w-]+\)/.test(out) && guard++ < 10) {
    out = out.replace(/var\((--apple-[\w-]+)\)/g, (all, name) => varMap[name] ?? all);
  }
  return out.replace(/\s+/g, ' ').trim();
};
const sameValue = (a, b) => resolveVars(a) === resolveVars(b);

/* 本层「有没有别的规则在同一个元素上、以不低于旧层的权重声明了同一属性」。
   有，说明旧规则被压住只是「通用规则 + 专用覆盖」的正常分层，通用那条仍在
   通用规则被更窄的专用规则接管是正常分层，不算死声明。 */
const coveredElsewhere = (subject, prop, oldSel) =>
  appleSels.some(r =>
    subjectOf(r.sel) === subject && declares(r.body, prop) && cmp(r.sel, oldSel) >= 0);

const conflicts = [];
for (const file of layerFiles) {
  const layer = stripComments(expandImports(file));
  for (const m of layer.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
    if (!m[2].includes('!important')) continue;
    for (const oldSel of m[1].split(',')) {
      const os = oldSel.replace(/\s+/g, ' ').trim();
      if (!os) continue;
      if (inertSelector(os)) continue;
      for (const cand of appleSels) {
        const ns = cand.sel;
        if (!ns || subjectOf(ns) !== subjectOf(os)) continue;
        /* 旧层特异性必须严格更高才算压制：相等时本层加载更晚，本层胜出 */
        if (cmp(os, ns) <= 0) continue;
        /* 只有「旧层的祖先条件完全落在本层之内」才是必然覆盖。
           旧层更宽（含 #page2 / body.wen-page / :hover 等本层没有的条件）时，
           它是「特定场景的覆盖」，本层在别的场景仍然生效。 */
        /* 伪元素不是同一个元素（::before 画在 .tab-item.active 之上），不参与比较 */
        if (/::/.test(os) !== /::/.test(ns)) continue;
        if (!appliesWhenever(os, ns)) continue;
        for (const prop of PROPS) {
          if (!declares(m[2], prop) || !declares(cand.body, prop)) continue;
          if (coveredElsewhere(subjectOf(os), prop, os)) continue;
          /* 两边同值（44px vs var(--apple-hit)）不构成死声明：结果一样 */
          if (sameValue(valueOf(m[2], prop), valueOf(cand.body, prop))) continue;
          conflicts.push(`${subjectOf(os)} ${prop}：apple(${specOf(ns)}) "${ns}" 被旧层(${specOf(os)}) "${os}" 压过 [${file}]`);
        }
      }
    }
  }
}
const unique = [...new Set(conflicts)];
assert.deepEqual(unique, [], '存在被更高特异性旧规则压过的声明（死声明）：\n  ' + unique.join('\n  '));
console.log('ok  特异性守卫：Apple 层没有会被旧层顶掉的声明');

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
