/* ============================================================
   tools/test-design-tokens.mjs — 设计令牌契约守卫
   ------------------------------------------------------------
   目的：让「统一底层逻辑」可验证，而不是靠人记。

   守卫四条契约：
     1. 入口唯一：index.html 只引一个样式入口，src/styles.css 是层级清单。
     2. 真源唯一：--c-* / --accent-h 只能在 tokens.css + personas.css 里定义。
     3. 跨页同色：personas.css 的界面强调色 == GUIDE_V61.color == funnel.css 的 --gold；
                  --trait-color == HOME_THEMES[].accent（角色美术色）。
     4. 基线唯一：焦点环 / 触控尺寸 / 动效降级只由 styles/a11y.css 定义。

   运行：node tools/test-design-tokens.mjs
   ============================================================ */
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFile(path.join(root, p), 'utf8');

const html = await read('index.html');
const manifest = await read('src/styles.css');
const tokens = await read('src/styles/tokens.css');
const personas = await read('src/styles/personas.css');
const a11y = await read('src/styles/a11y.css');
const funnelCss = await read('public/funnel.css');
const { GUIDE_V61 } = await import(path.join(root, 'src/ui/entry-personas.js'));
const { HOME_THEMES } = await import(path.join(root, 'src/ui/home-theme.js'));

/* ---------- 1. 入口唯一 ---------- */
const styleLinks = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g)].map((m) => m[0]);
assert.equal(styleLinks.length, 1, `index.html 只应保留一个样式入口，实际 ${styleLinks.length} 个`);
assert.match(styleLinks[0], /\/src\/styles\.css/, '样式入口应是 src/styles.css');

for (const layer of ['./styles/tokens.css', './styles/personas.css', './styles/a11y.css']) {
  assert.ok(manifest.includes(`@import '${layer}'`), `src/styles.css 缺少层级 ${layer}`);
}
const imported = [...manifest.matchAll(/@import\s+'([^']+)'/g)].map((m) => m[1]);
assert.equal(new Set(imported).size, imported.length, 'src/styles.css 存在重复 @import');

/* ---------- 2. 真源唯一 ---------- */
const cssFiles = [];
const walk = async (dir) => {
  for (const entry of await readdir(path.join(root, dir), { withFileTypes: true })) {
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) await walk(rel);
    else if (entry.name.endsWith('.css')) cssFiles.push(rel);
  }
};
await walk('src');
await walk('public');

const SOLE_SOURCES = new Set(['src/styles/tokens.css', 'src/styles/personas.css']);
const GUARDED = ['--c-bg', '--c-surface', '--c-text', '--c-accent', '--c-border', '--accent-h', '--accent-s', '--accent-l'];
for (const file of cssFiles) {
  if (SOLE_SOURCES.has(file)) continue;
  const body = await read(file);
  for (const name of GUARDED) {
    const re = new RegExp(`${name}\\s*:`, 'g');
    if (re.test(body)) {
      assert.fail(`${file} 重新定义了 ${name}；它只能出现在 styles/tokens.css 或 styles/personas.css`);
    }
  }
}

/* 尺度令牌必须在 tokens.css 里齐全 */
for (const name of [
  '--sp-1', '--sp-4', '--sp-8', '--sp-12',
  '--fs-base', '--fs-lg', '--fs-2xl',
  '--r-sm', '--r-md', '--r-lg', '--r-2xl', '--r-full',
  '--dur-fast', '--dur-base', '--dur-slow', '--ease-standard', '--ease-entrance',
  '--z-header', '--z-dock', '--z-modal', '--z-toast',
  '--tap-min', '--focus-width', '--focus-offset', '--focus-color',
  '--container-md', '--sf', '--serif', '--mono',
]) {
  assert.ok(tokens.includes(`${name}:`), `tokens.css 缺少尺度令牌 ${name}`);
}

/* ---------- 2b. 引用即有定义：CSS 里每个 var(--x) 都必须能解析 ---------- */
/* 这条守卫曾抓到 tools2.css 的 --tw-* 定义被裁剪丢失（309 处悬空引用）。 */
const jsVars = new Set();
for (const dir of ['src', 'public']) {
  const walkJs = async (d) => {
    for (const entry of await readdir(path.join(root, d), { withFileTypes: true })) {
      const rel = `${d}/${entry.name}`;
      if (entry.isDirectory()) { await walkJs(rel); continue; }
      if (!/\.(js|mjs|ts|html)$/.test(entry.name)) continue;
      const body = await read(rel);
      for (const m of body.matchAll(/setProperty\(\s*['"](--[A-Za-z0-9_-]+)['"]/g)) jsVars.add(m[1]);
      for (const m of body.matchAll(/style=["']([^"']*)["']/g)) {
        for (const v of m[1].matchAll(/(--[A-Za-z0-9_-]+)\s*:/g)) jsVars.add(v[1]);
      }
    }
  };
  await walkJs(dir);
}
const definedVars = new Set();
for (const file of cssFiles) {
  const body = (await read(file)).replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of body.matchAll(/(--[A-Za-z0-9_-]+)\s*:/g)) definedVars.add(m[1]);
}
const unresolved = [];
for (const file of cssFiles) {
  const body = (await read(file)).replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of body.matchAll(/var\(\s*(--[A-Za-z0-9_-]+)\s*(,|\))/g)) {
    const name = m[1];
    if (m[2] === ',') continue;             // 带兜底值的写法合法
    if (definedVars.has(name) || jsVars.has(name)) continue;
    unresolved.push(`${file}: ${name}`);
  }
}
assert.deepEqual(unresolved, [], `CSS 引用了未定义的变量：\n${unresolved.join('\n')}`);

/* ---------- 3. 跨页同色 ---------- */
for (const [id, persona] of Object.entries(GUIDE_V61)) {
  /* 应用侧按角色主题键着色（data-home-theme），漏斗侧按引路人 id（data-funnel-persona） */
  const themeKey = persona.theme;
  assert.ok(personas.includes(`data-home-theme="${themeKey}")`) || personas.includes(`data-home-theme="${themeKey}"],`),
    `personas.css 缺少角色主题 ${themeKey}（引路人 ${id}）`);

  /* 界面强调色 = 跨页唯一主题色 */
  assert.ok(personas.includes(`--persona-accent: ${persona.color};`),
    `personas.css 的 ${id} 界面强调色应与 GUIDE_V61.color（${persona.color}）一致`);

  /* 漏斗页的 --gold 必须同值 */
  const funnelBlock = funnelCss.match(new RegExp(`html\\[data-funnel-persona="${id}"\\]\\s*\\{([^}]*)\\}`));
  assert.ok(funnelBlock, `funnel.css 缺少引路人 ${id} 的配色块`);
  assert.ok(funnelBlock[1].includes(`--gold:${persona.color};`) || funnelBlock[1].includes(`--gold: ${persona.color};`),
    `funnel.css 的 ${id} --gold 应为 ${persona.color}`);

  /* 角色特质色 = 角色美术色 */
  const theme = HOME_THEMES[persona.theme];
  assert.ok(theme, `${id} 应映射到现存角色主题`);
  assert.ok(personas.includes(`--trait-color: ${theme.accent};`),
    `personas.css 的 ${id} --trait-color 应为角色色 ${theme.accent}`);

  /* 房间氛围底色与 GUIDE_V61.bg 同源（漏斗页独立底色需一致） */
  const funnelBg = funnelBlock[1].match(/--bg:\s*(#[0-9a-fA-F]{6})/);
  assert.ok(funnelBg && funnelBg[1].toLowerCase() === persona.bg.toLowerCase(),
    `funnel.css 的 ${id} 底色应为 ${persona.bg}`);
}

/* ---------- 4. 基线唯一 ---------- */
assert.match(a11y, /:focus-visible/, 'a11y.css 应定义焦点环');
assert.match(a11y, /min-height:\s*var\(--tap-min\)/, 'a11y.css 应定义触控尺寸基线');
assert.match(a11y, /prefers-reduced-motion/, 'a11y.css 应定义动效降级');
assert.match(a11y, /prefers-reduced-transparency/, 'a11y.css 应定义透明度降级');
assert.match(a11y, /\.sr-only/, 'a11y.css 应提供阅读辅助工具类');

for (const file of cssFiles) {
  if (file === 'src/styles/a11y.css') continue;
  const body = await read(file);
  const globalFocus = /(?:^|[{};])\s*(\*|:root|:where\([^)]*\))?:focus-visible\s*\{/.test(body);
  assert.ok(!globalFocus,
    `${file} 仍自行定义全局焦点环，应删除并由 styles/a11y.css 提供`);
}

console.log('✓ 设计令牌契约成立：入口唯一 / 真源唯一 / 跨页同色 / 基线唯一');
