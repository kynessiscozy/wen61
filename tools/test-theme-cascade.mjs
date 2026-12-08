import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import puppeteer from 'puppeteer';
import { FUNNEL_PERSONAS, GUIDE_V61 } from '../src/ui/entry-personas.js';
import { HOME_THEMES } from '../src/ui/home-theme.js';
import { readAllStyles } from './read-styles.mjs';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const tokens = await readFile(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
const personaTokens = await readFile(new URL('../src/styles/personas.css', import.meta.url), 'utf8');
const base = await readAllStyles();
const ui = await readFile(new URL('../src/claude-ui.css', import.meta.url), 'utf8');
const character = await readFile(new URL('../src/character-theme.css', import.meta.url), 'utf8');
const styleLinks = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g)];
assert.equal(styleLinks.length, 1, '样式入口唯一：index.html 只引 src/styles.css');
assert.match(personaTokens, /html\[data-home-theme\]\s*\{/);
assert.match(personaTokens, /html\[data-home-theme\]\[data-theme="dark"\]\s*\{/);
const root = base.match(/:root\{([^}]*)\}/)?.[1] || '';
for (const name of ['accent', 'accent-h', 'ac', 'ac1', 'glass-border', 'glass-shadow', 'sf']) {
  assert.doesNotMatch(root, new RegExp(`--${name}\\s*:`), `${name} 不应在基础样式重复定义`);
  assert.match(tokens + personaTokens, new RegExp(`--${name}\\s*:`), `${name} 应由主题令牌提供`);
}
assert.doesNotMatch(ui, /:root\s*\{/);
assert.doesNotMatch(character, /html\[data-home-theme\]\s*\{/);

const baseUrl = process.env.BASE_URL || 'http://localhost:5173/index.html';
const personas = Object.entries(FUNNEL_PERSONAS);
assert.equal(personas.length, 6, '主题回归覆盖六位可选引路人');
/* 人物房间：每位引路人的表面（底色 / 卡片 / 描边）跟随自己的房间色，
   但结构令牌（间距 / 字阶 / 触控 / 动效）必须完全一致——这是「统一底层」的判定点。 */
const structuralKeys = ['--sp-4', '--sp-7', '--fs-base', '--fs-xl', '--tap-min', '--dur-base', '--r-md'];
const surfaceKeys = ['--c-bg', '--c-bg-2', '--c-surface', '--c-surface-2', '--c-surface-3'];
const modes = {};
const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
try {
  for (const mode of ['light', 'dark']) {
    const accents = new Set();
    let sharedSurface = null;
    for (const [id, persona] of personas) {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 390, height: 844 });
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
      await page.evaluate(({ mode, id }) => {
        localStorage.clear();
        localStorage.setItem('tj_theme', mode);
        localStorage.setItem('wen_funnel_persona', id);
      }, { mode, id });
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(({ mode, theme }) =>
        document.documentElement.dataset.theme === mode &&
        document.documentElement.dataset.homeTheme === theme,
      {}, { mode, theme: persona.theme });

      const result = await page.evaluate(() => {
        const root = getComputedStyle(document.documentElement);
        const keys = [
          '--trait-color', '--accent-h', '--accent-s', '--accent-l', '--c-accent', '--c-accent-text',
          '--ac', '--ac1', '--glass-border', '--glass-shadow', '--c-bg', '--c-bg-2',
          '--c-surface', '--c-surface-2', '--c-surface-3', '--c-text', '--c-text-2', '--c-text-hi',
          '--sp-4', '--sp-7', '--fs-base', '--fs-xl', '--tap-min', '--dur-base', '--r-md',
        ];
        const values = Object.fromEntries(keys.map(key => [key, root.getPropertyValue(key).trim()]));
        const summary = document.getElementById('homeTraitSummary');
        return {
          values,
          summary: summary && {
            hidden: summary.hidden,
            label: document.getElementById('homeTraitLabel').textContent,
            description: document.getElementById('homeTraitDescription').textContent,
          },
        };
      });
      const theme = HOME_THEMES[persona.theme];
      assert.ok(theme, `${mode}/${id}: 漏斗人物映射到现存角色主题`);
      assert.equal(result.values['--trait-color'].toLowerCase(), theme.accent.toLowerCase(), `${mode}/${id}: 角色强调色与角色主题一致`);
      assert.deepEqual(result.summary, {
        hidden: false,
        label: theme.name,
        /* 首页特质卡描述的是「当前角色」的职责（HOME_THEMES.role），
           引路人的头衔与方向由漏斗页承担，两处文案不重复。 */
        description: theme.role,
      }, `${mode}/${id}: 当前角色说明同步可用`);

      const structure = Object.fromEntries(structuralKeys.map(key => [key, result.values[key]]));
      if (sharedSurface) assert.deepEqual(structure, sharedSurface, `${mode}/${id}: 结构令牌（间距/字阶/触控/动效）不随人物漂移`);
      else sharedSurface = structure;
      if (!modes[mode]) modes[mode] = { structure, bg: result.values['--c-bg'] };


      /* 人物房间底色 = 该引路人自己的房间色（与漏斗页 --bg 同源） */
      if (mode === 'dark') {
        const guideBg = GUIDE_V61[id].bg;
        assert.equal(result.values['--c-bg'].toLowerCase(), guideBg.toLowerCase(),
          `${mode}/${id}: 房间底色与 GUIDE_V61.bg（${guideBg}）一致`);
      }
      accents.add(result.values['--c-accent']);
      await context.close();
    }
    assert.ok(accents.size > 5, `${mode}: 六位引路人保留各自的主题强调色`);
  }
  assert.deepEqual(modes.light.structure, modes.dark.structure, '浅深两套皮肤共用同一套结构令牌');
  assert.notEqual(modes.light.bg, modes.dark.bg, '浅深模式的房间底色各自保持独立');
  console.log('✓ 六位引路人主题映射正确；结构令牌全站一致，强调色与房间底色保留人物差异');
} finally {
  await browser.close();
}
