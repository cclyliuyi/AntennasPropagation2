// Run with node --import tsx scripts/export-proofs.mjs [target.md].
import { writeFileSync } from 'node:fs';
import { inquiries } from '../src/data/inquiries.ts';
import { BOOK_CHAPTERS } from '../src/data/bookCatalog.ts';
import { relations } from '../src/components/proof/relations.ts';
import { highlights } from '../src/components/proof/Plates.tsx';
import { fmt } from '../src/components/lesson/record.ts';
import katex from 'katex';

const lines = [
  '# 天线与电波传播 · 公式推演讲义',
  '本科课堂教师用稿　·　V6　·　12 章　·　' + inquiries.size + ' 组推演',
  '## 怎样用这份讲义',
  '从教材封面打开「公式推演」，也可以在相应小节选择第四步「数学推导」。每章下面标出的图解可在课堂上切换物理示意与联动曲线。所有读数均为给定条件下的模型计算值，角度滑块用度，式中的微分和积分按弧度理解。',
  '1. **先猜。** 读出问题与条件，展示 A 点，再遮住结论。请学生预测移到 B 点后，哪一个量先发生变化。\n2. **再算。** 板书起始式，保留中间量。让学生指出哪一步做了近似、归一化或单位换算。\n3. **核对。** 比较两点，必要时固定 A 点后拖动滑块。用结尾的问题检验结论能否推广。',
  '例如第 5.3 节，先让八个相量排成直线，再让相邻相量相差 45°。两次计算的分子都为零。只有回到求和式，才能区分同相极限和真正的零点。',
  '## 每章图解索引',
  [
    '| 章 | 图解 | 课堂问题 |',
    '|---|---|---|',
    ...BOOK_CHAPTERS.map((c) => {
      const id = highlights[c.id - 1];
      return '| ' + c.id + '　' + c.title + ' | § ' + id + ' | ' + inquiries.get(id).question + ' |';
    }),
  ].join('\n'),
];
function math(tex) {
  katex.renderToString(tex, { displayMode: true, throwOnError: true });
  return '$$\n' + tex + '\n$$';
}
function safe(s) {
  return s.replaceAll('|', '\\|');
}
for (const c of BOOK_CHAPTERS) {
  lines.push('---', '## 第 ' + c.id + ' 章　' + c.title);
  for (const section of c.sections) {
    const q = inquiries.get(section.num);
    if (!q) continue;
    const r = relations[q.id];
    function row(tag, x) {
      const mid = r.mid(x);
      return ['| ' + tag, fmt(x), fmt(mid), fmt(r.finish(mid, x)) + ' |'].join(' | ');
    }
    lines.push(
      '### ' + q.id + '　' + q.question + (highlights.includes(q.id) ? '　◇ 图解' : ''),
      '**物理条件**　' + q.intuition,
      math(r.start),
      '**关键变换**　' + q.argument,
      math(r.bridge),
      '**得到关系**',
      math(q.tex),
      [
        '| 对照 | ' + [q.input, r.label, q.output].map(safe).join(' | ') + ' |',
        '|---|---:|---:|---:|',
        row('A', q.reference),
        row('B', q.trial),
      ].join('\n'),
      '**核对**　' + r.check,
      '> **课堂追问**　' + q.reflection,
    );
  }
}
writeFileSync(process.argv[2] ?? 'FormulaDerivations.md', lines.join('\n\n') + '\n');
