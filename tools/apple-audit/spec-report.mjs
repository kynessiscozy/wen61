/* 特异性冲突定位报表（诊断用，不属于 CI）。
 *
 * `npm run test:apple` 的守卫只回答一个问题：本层有没有「必然被旧层顶掉」的声明。
 * 这个脚本回答另一个问题：**旧层里哪些规则和本层正面撞车**，用于排查
 * 「样式写了但没生效、又不知道该去翻哪一层」时定位责任人。
 *
 * 只列出「真撞车」：旧规则的主体元素与本层某条规则相同、对同一属性都写了值，
 * 且旧规则**没有额外的祖先作用域**（裸类选择器）或作用域更宽。带 #page2 /
 * .ai-sheet / :hover 这类更窄作用域的旧规则属于「特定场景覆盖」，不列出。
 *
 * 用法：
 *   node tools/apple-audit/spec-report.mjs            # 全部属性
 *   node tools/apple-audit/spec-report.mjs min-height # 只看某个属性
 *   node tools/apple-audit/spec-report.mjs --verbose  # 逐条明细（默认只在有被压条目时展开）
 *   node tools/apple-audit/spec-report.mjs --all      # 连「旧层更窄」的条目一起看（信息量较低）
 */
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const PROPS = [
  'width', 'height', 'min-width', 'min-height', 'max-height', 'font-size',
  'background', 'border', 'border-radius', 'padding-top', 'padding-left',
  'backdrop-filter', 'stroke-width',
];
/* 加载次序与本层之前的六个旧层；apple-design.css 最后加载 */
const LAYERS = [
  'src/styles.css', 'src/theme-claude.css', 'src/ig-dock.css', 'src/claude-ui.css',
  'src/claude-refine.css', 'src/liquid-glass.css', 'src/styles/90-result-shell.css',
  'src/character-theme.css', 'src/entry-flow.css', 'src/unslop.css',
];

const args = process.argv.slice(2);
const showAll = args.includes('--all');
const verbose = args.includes('--verbose');
const onlyProp = args.find(a => !a.startsWith('-'));

const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r/g, '');
const expandImports = f =>
  read(f).replace(/@import\s+'([^']+)';/g, (m, p) =>
    fs.readFileSync(path.join(path.dirname(path.join(ROOT, f)), p), 'utf8').replace(/\r/g, ''));

const chain = sel => sel.split(/\s*[>+~]\s*|\s+/).filter(Boolean);
const subjectOf = sel => (chain(sel).pop() || '')
  .replace(/::[\w-]+/g, '').replace(/:([\w-]+)(\([^)]*\))?/g, '');

/* (id, class, type) 元组：单项加权求和会丢失进位关系，必须逐位比 */
const specOf = sel => {
  const ids = (sel.match(/#[\w-]+/g) || []).length;
  const cls = (sel.match(/\.[\w-]+/g) || []).length
    + (sel.match(/\[[^\]]*\]/g) || []).length
    + (sel.match(/:(?!:)[\w-]+(\([^)]*\))?/g) || []).length;
  const pseudoEl = (sel.match(/::[\w-]+/g) || []).length;
  const bare = sel.replace(/::[\w-]+/g, '').replace(/:([\w-]+)(\([^)]*\))?/g, '')
    .replace(/#[\w-]+/g, '').replace(/\.[\w-]+/g, '').replace(/\[[^\]]*\]/g, '');
  return [ids, cls, (bare.match(/(^|[\s>+~])[a-zA-Z][\w-]*/g) || []).length + pseudoEl];
};
const specStr = sel => specOf(sel).join(',');
const cmpSpec = (a, b) => {
  const pa = specOf(a), pb = specOf(b);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
};

const apple = strip(read('src/apple-design.css'));
const appleSels = [...apple.matchAll(/([^{}@]+)\{([^{}]*)\}/g)].flatMap(m =>
  m[1].split(',').map(sel => ({ sel: sel.replace(/\s+/g, ' ').trim(), body: m[2] }))
).filter(r => r.sel && !r.sel.startsWith('@'));

const declares = (body, prop) => new RegExp('(^|;|\\s)' + prop + '\\s*:').test(body);
const valueOf = (body, prop) => {
  const m = body.match(new RegExp('(?:^|;|\\s)' + prop + '\\s*:\\s*([^;}]*)'));
  /* 去掉尾部的 !important 再比：两边都写 44px 时，带不带 !important 不改变结果 */
  return m ? m[1].replace(/\s*!important\s*$/, '').replace(/\s+/g, ' ').trim() : '';
};
const varMap = {};
for (const m of apple.matchAll(/(--apple-[\w-]+)\s*:\s*([^;}]+)/g)) varMap[m[1]] = m[2].trim();
const resolveVars = v => {
  let out = v, guard = 0;
  while (/var\(--apple-[\w-]+\)/.test(out) && guard++ < 10) {
    out = out.replace(/var\((--apple-[\w-]+)\)/g, (all, name) => varMap[name] ?? all);
  }
  return out.replace(/\s+/g, ' ').trim();
};

/* html / html[data-theme] 是恒真条件（主题属性写在根节点），不算额外作用域 */
const isRootToken = t => /^html(\[data-theme[^\]]*\])?$/.test(t);
const scopeOf = sel => chain(sel).slice(0, -1).filter(t => !isRootToken(t));

const rows = [];
for (const file of LAYERS) {
  const layer = strip(expandImports(file));
  for (const m of layer.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
    const important = m[2].includes('!important');
    for (const raw of m[1].split(',')) {
      const os = raw.replace(/\s+/g, ' ').trim();
      if (!os || /^@/.test(os)) continue;
      if (/body\[data-glass\]/.test(os)) continue; // 惰性规则：属性在 <html> 上，永不命中
      const scope = scopeOf(os);
      if (!showAll && scope.length && !/^(body|[a-z]+\[data-theme[^\]]*\])$/.test(scope.join(' '))) {
        // 带具体祖先（#page2 / .ai-sheet / :hover …）＝只在特定场景覆盖
        continue;
      }
      for (const cand of appleSels) {
        if (subjectOf(cand.sel) !== subjectOf(os)) continue;
        if (/::/.test(cand.sel) !== /::/.test(os)) continue;
        for (const prop of PROPS) {
          if (onlyProp && prop !== onlyProp) continue;
          if (!declares(m[2], prop) || !declares(cand.body, prop)) continue;
          const ov = valueOf(m[2], prop), nv = valueOf(cand.body, prop);
          if (resolveVars(ov) === resolveVars(nv)) continue; // 同值：谁赢都是同一个像素
          const d = cmpSpec(os, cand.sel);
          rows.push({
            subject: subjectOf(os),
            prop,
            oldSel: os,
            oldSpec: specStr(os),
            newSel: cand.sel,
            newSpec: specStr(cand.sel),
            winner: d > 0 ? '旧层' : d < 0 ? '本层' : '本层(更晚)',
            file,
            important,
            old: ov.slice(0, 40),
            now: resolveVars(nv).slice(0, 40),
          });
        }
      }
    }
  }
}

/* 裸元素主体（input / select / textarea）不算：旧层几乎都写了
   `input{font-size:…}` 这类全局规则，主体相同但实际作用元素完全不同。 */
const withClass = rows.filter(r => /[.#]/.test(r.subject));

/* 去重：同一主体 + 属性 + 旧层文件 + 旧选择器只算一条 */
const seen = new Set();
const uniq = withClass.filter(r => {
  const k = [r.subject, r.prop, r.file, r.oldSel].join('|');
  if (seen.has(k)) return false;
  seen.add(k);
  return true;
});

if (!uniq.length) {
  console.log(onlyProp
    ? `没有属性 ${onlyProp} 的正面撞车`
    : '没有正面撞车：旧层对同元素同属性没有无额外作用域的 !important 规则');
  process.exit(0);
}

const lost = uniq.filter(r => r.winner === '旧层');
const pad = (s, n) => String(s).padEnd(n).slice(0, n);

if (verbose) {
  uniq.sort((a, b) => (a.subject + a.prop).localeCompare(b.subject + b.prop));
  console.log(pad('元素', 22) + pad('属性', 14) + pad('胜出', 10) + pad('旧值', 30) + pad('本层值', 30) + '来源');
  console.log('─'.repeat(118));
  for (const r of uniq) {
    console.log(pad(r.subject, 22) + pad(r.prop, 14) + pad(r.winner, 10) +
      pad(r.old, 30) + pad(r.now, 30) + r.file);
  }
  console.log('─'.repeat(118));
} else if (!lost.length) {
  const bySubject = {};
  for (const r of uniq) (bySubject[r.subject] ||= new Set()).add(r.prop);
  console.log('旧层有无额外作用域的 !important 规则，但本层特异性都已压过（0 条被压）：');
  for (const [s, props] of Object.entries(bySubject).sort()) {
    console.log(`  ${pad(s, 22)} ${[...props].join(', ')}`);
  }
  console.log(`\n共 ${uniq.length} 条正面撞车，全部本层胜出。加 --verbose 看逐条明细。`);
  process.exit(0);
}

/* 有被压的条目时只列被压的，这才是要处理的 */
console.log(pad('元素', 22) + pad('属性', 14) + pad('旧层特异性', 14) + pad('本层特异性', 14) + '旧选择器 / 来源');
console.log('─'.repeat(118));
for (const r of lost.sort((a, b) => (a.subject + a.prop).localeCompare(b.subject + b.prop))) {
  console.log(pad(r.subject, 22) + pad(r.prop, 14) + pad(r.oldSpec, 14) + pad(r.newSpec, 14) +
    `${r.oldSel}  [${r.file}]`);
}
console.log('─'.repeat(118));
console.log(`${lost.length} 条被压（共 ${uniq.length} 条撞车）——本层需要补更具体的作用域，或改旧层。`);
