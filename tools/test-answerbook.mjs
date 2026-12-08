import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import { selectHomeTrait } from './test-entry.mjs';

const BASE = process.env.BASE_URL || 'http://localhost:5173/index.html';
const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewport({ width: 390, height: 844 });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('tj_answerbook_saved', JSON.stringify([{ text: '旧收藏依然可读。', at: 100 }]));
    // Earlier v2 records may also use text; equal timestamps must not delete
    // a different entry merely because both records have no answer property.
    localStorage.setItem('tj_answerbook_saved_v2', JSON.stringify([
      { text: '同刻旧收藏甲。', at: 200 },
      { text: '同刻旧收藏乙。', at: 200 },
    ]));
  });
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await selectHomeTrait(page);
  await page.waitForFunction(() => window._tools2Ready === true, { timeout: 15000 });
  await page.evaluate(() => window.openToolPage('answerbook'));
  await page.waitForSelector('#twABSaved');
  await page.click('#twABSaved');
  assert.match(await page.$eval('.tw-ab-saved', el => el.textContent), /旧收藏依然可读/);
  await page.click('#twABBack');
  await page.type('#twABQ', '我该如何开始？');
  await page.click('#twABOpen');
  await page.waitForSelector('#twABSave');
  const answer = await page.$eval('.tw-ab-answer blockquote', el => el.textContent);
  assert.ok(answer.trim());
  await page.click('#twABSave');
  assert.equal(await page.$eval('#twABSave', el => el.disabled), true);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('tj_answerbook_saved_v2')).length), 3);

  await page.evaluate(() => { window.closeToolPage(); window.openToolPage('answerbook'); });
  await page.click('#twABSaved');
  assert.equal(await page.$$('.tw-ab-saved-item').then(items => items.length), 4);
  const legacy = await page.$$('.tw-ab-saved-item');
  const contents = await Promise.all(legacy.map(item => item.$eval('blockquote', el => el.textContent)));
  assert.ok(contents.includes(answer) && contents.includes('旧收藏依然可读。'));
  const legacyIndex = contents.indexOf('旧收藏依然可读。');
  await legacy[legacyIndex].$eval('[data-act="del"]', el => el.click());
  await page.waitForFunction(() => document.querySelectorAll('.tw-ab-saved-item').length === 3, { timeout: 5000 });
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('tj_answerbook_saved'))), []);
  let items = await page.$$('.tw-ab-saved-item');
  let texts = await Promise.all(items.map(item => item.$eval('blockquote', el => el.textContent)));
  await items[texts.indexOf('同刻旧收藏乙。')].$eval('[data-act="del"]', el => el.click());
  await page.waitForFunction(() => document.querySelectorAll('.tw-ab-saved-item').length === 2, { timeout: 5000 });
  items = await page.$$('.tw-ab-saved-item');
  texts = await Promise.all(items.map(item => item.$eval('blockquote', el => el.textContent)));
  assert.ok(texts.includes('同刻旧收藏甲。') && !texts.includes('同刻旧收藏乙。'));
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('tj_answerbook_saved_v2')).length), 2);
  assert.deepEqual(errors, []);

  /* ---- 改造新增：视图切换 / 输入不丢 / 计数徽标 / 连续翻页不重复 / 空态 ---- */
  await page.evaluate(() => { window.closeToolPage(); window.openToolPage('answerbook'); });
  await page.waitForSelector('#twABOpen');

  // 提问视图 → 收藏视图 → 回来：输入不丢
  await page.type('#twABQ', '这件事我该继续吗？');
  await page.click('#twABSaved');
  await page.waitForSelector('#twABBack');
  const savedVisible = await page.$eval('#toolModal .tw-ab-saved', el => !el.closest('[hidden]'));
  assert.ok(savedVisible, '「我的收藏」面板可打开');
  await page.click('#twABBack');
  const kept = await page.$eval('#twABQ', el => el.value);
  assert.equal(kept, '这件事我该继续吗？', '切到收藏再回来，输入的问题不丢');

  // 收藏计数徽标
  const badge = await page.$eval('#twABSaved', el => el.textContent);
  assert.match(badge, /我的收藏 · \d+/, `收藏入口显示数量（${badge}）`);

  // 连续翻页不会给同一句
  const seen = await page.evaluate(async () => {
    const out = [];
    for (let i = 0; i < 5; i++) {
      document.getElementById('twABOpen').click();
      await new Promise(r => setTimeout(r, 30));
      out.push(document.querySelector('.tw-ab-answer blockquote').textContent.trim());
    }
    return out;
  });
  assert.equal(new Set(seen).size, seen.length, '连续翻页不会重复同一句');

  // 回车即翻开
  await page.focus('#twABQ');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#twABSave');
  assert.ok(true, '输入框回车即可翻开答案');

  // 收藏后按钮禁用，不会重复收藏
  const countBefore = await page.evaluate(() => JSON.parse(localStorage.getItem('tj_answerbook_saved_v2') || '[]').length);
  await page.click('#twABSave');
  const countAfter = await page.evaluate(() => JSON.parse(localStorage.getItem('tj_answerbook_saved_v2') || '[]').length);
  assert.equal(countAfter, countBefore + 1, '收藏后写入主存储');
  assert.equal(await page.$eval('#twABSave', el => el.disabled), true, '收藏后按钮禁用，避免重复收藏');

  // 空态提示（清空后展示）
  await page.evaluate(() => {
    localStorage.setItem('tj_answerbook_saved_v2', '[]');
    localStorage.setItem('tj_answerbook_saved', '[]');
  });
  await page.click('#twABSaved');
  await page.waitForSelector('.tw-ab-saved-list');
  const emptyText = await page.$eval('.tw-ab-saved-list', el => el.textContent);
  assert.match(emptyText, /还没有收藏/, '收藏为空时有引导文案');
  assert.deepEqual(errors, []);

  console.log('✓ 答案之书：无需命盘、翻页收藏、旧收藏读取删除、视图切换与计数');
} finally {
  await browser.close();
}
