// After node scripts/export-offline.mjs, run node --import tsx scripts/build-opening-guide.mjs
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { BOOK_CHAPTERS } from '../src/data/bookCatalog.ts';
import { inquiries } from '../src/data/inquiries.ts';
import { studies } from '../src/components/lesson/discovery/registry.ts';
import { openingPositions } from '../src/components/lesson/radiation.ts';
import { HERO_STAGE_SPECS } from '../src/utils/heroStagePhysics.ts';
import { formatPublicationHash } from '../src/utils/urlHashRouter.ts';
import { designs } from './opening-design.mjs';

const themes = [
  '从一个电子的往复运动开始，分清电流的方向和电磁场的传播，再用远处的探针观察辐射。',
  '把时刻、距离和相位拆开，找到可以安全省略的那一项。',
  '给同一天线换一把量尺。哪一个指标足以支持你的判断？',
  '先找电流走的路，再由电流的相位和方向解释远场。',
  '从两支箭头能否抵消，走到许多阵元如何分配空间中的功率。',
  '让小块口径逐渐铺满平面，亲眼看见求和为什么变成积分。',
  '在金属面上找驻波、馈点和开口，把结构尺寸接回边界条件。',
  '给测量或计算安排一次可能失败的检验，再引出方法及其适用范围。',
  '在同一条地形剖面上逐个加入路径，看清遮挡与干涉的不同证据。',
  '沿一次卫星过境分开算距离、吸收、噪声与中断时间。',
  '把电子密度、射线、极化和测距放在同一条路径上比较。',
  '保留同一段接收记录，改变观察尺度，从一次起伏走到统计决策。',
];
const labels = {
  预测: '先估再量',
  对照: '只改一个条件',
  找零点: '寻找零点或临界值',
  换尺度: '更换尺度',
  追踪: '追踪变化',
  诊断: '排查原因',
  设计: '在约束下选择',
};
const rows = designs.split('\n').map(r => r.trim().split('|'));
const catalog = BOOK_CHAPTERS.flatMap(ch => ch.sections);
assert.deepEqual(
  rows.map(r => r[0]),
  catalog.map(s => s.num),
);
assert.equal(themes.length, BOOK_CHAPTERS.length);
const ids = new Set(catalog.map(s => s.num));
assert.equal(ids.size, catalog.length);
const html = s =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const shown = v => {
  assert(Number.isFinite(v));
  return Number(v.toPrecision(5));
};
const data = new Map(rows.map(([id, ...rest]) => [id, rest]));
const pilot = Object.keys(openingPositions);
const chapterLabs = new Map(BOOK_CHAPTERS.map(({ id, sections }) => {
  const num = id + '.0';
  const lab = HERO_STAGE_SPECS['ch' + String(id).padStart(2, '0')];
  assert.equal(sections[0].num, num);
  assert(lab?.title && lab.presets.length > 0, '缺少章首三维实验 ' + num);
  return [num, lab];
}));
// All teacher links target the same portable book, including the nine
// earlier stand-alone files whose names remain valid for old bookmarks.
const openings = [...chapterLabs.keys(), ...pilot, ...studies.keys()];
assert.equal(openings.length, ids.size, '章首、正文和回顾必须各有一份开场');
assert.deepEqual(new Set(openings), ids);
const trials = new Map([
  ['1.5', '近场与远场'],
  ['2.2', '三项场的相位'],
  ['5.3', '八元阵的零点'],
  ['6.2', '口径与零点'],
  ['8.4', '空间采样'],
  ['5.6', '栅瓣与空间采样'],
  ['1.2', '第一章试读'],
  ['1.3', '电子振荡与辐射'],
  ['1.4', '反射板实验'],
]);
assert.deepEqual([...trials.keys()].sort(), [...pilot].sort());
assert.equal(new Set(trials.values()).size, trials.size);
const transferQuestions = new Map([
  ['1.2', '保持直角，把探针从法线移开，读数还恰好是拉直时的一半吗？'],
  ['1.3', '只改变探针方向，能让仍在振荡的电子在远区读出零吗？'],
  ['1.4', '若改用磁场探针，金属板前原来的电场零点还有读数吗？'],
  ['1.5', '从 0.10 λ 到 0.40 λ，哪一项还剩最初的十六分之一？'],
  ['2.2', '从三项等长处把距离加倍，实际合成场幅能保留原来的一半吗？'],
  ['5.3', '只留六副时，第一次闭合需要多少相邻转角？它等于观察角吗？'],
  ['5.6', '若间距取 0.70 λ，目标方向仍为 +30°，另一个等高峰落在哪里？'],
  ['6.2', '口径两端的路差保持一个波长，压低边缘后，局部仍相消能说明全口径也相消吗？'],
  ['8.4', '把来向换成 ±90°，中点这支探头还能分辨两次记录吗？'],
]);
assert.deepEqual(new Set(transferQuestions.keys()), new Set(pilot));
const hashOf = id => formatPublicationHash(Number(id.split('.')[0]), id);
const reader = '全书试读.html';
const url = id => reader + hashOf(id);
// Four short classroom sequences. Start with a physical observation and give
// each chapter a visible entry instead of requiring a linear reading order.
const groups = [
  [
    '接收功率很低，先动哪一处？',
    ['1.9', '两台探针都读零，试着撤板'],
    ['4.9', '抬高天线，看看哪个零点会动'],
    ['12.8', '只改一项，排查三份低读数'],
  ],
  [
    '相位能从读数里看出来吗？',
    ['2.5', '错开两个波峰，比较能流'],
    ['3.3', '反转旋向，再扫一次功率'],
    ['7.5', '定格两次旋转的电场端点'],
  ],
  [
    '有限的口面能告诉我们什么？',
    ['8.4', '多一支探头，放在哪里？'],
    ['5.9', '转动半球，找出可见方向'],
    ['6.2', '把八支箭头铺成连续口径'],
  ],
  [
    '信号到底走了多远？',
    ['9.2', '升高天线，视距能增加多少？'],
    ['10.5', '沿轨道移动卫星，量出斜距'],
    ['11.0', '逐级升频，追踪首跳落地点'],
  ],
];
const featured = groups.flatMap(([, ...items]) => items.map(([id]) => id));
assert.deepEqual(new Set(featured.map(id => Number(id.split('.')[0]))), new Set(BOOK_CHAPTERS.map(c => c.id)));
const links = groups
  .map(
    ([label, ...items]) =>
      '<div><h3>' +
      html(label) +
      '</h3>' +
      items
        .map(([id, name]) => {
          assert(ids.has(id), '索引首屏未知节号 ' + id);
          return `<a href="${html(url(id))}" target="_blank" rel="noopener"><span>${id}</span>${html(name)}</a>`;
        })
        .join('') +
      '</div>',
  )
  .join('\n');
function current(q) {
  if (!q) return '';
  const ab = x => shown(x) + ' → ' + shown(q.evaluate(x));
  return `<details class="base"><summary>核对公式练习的两组读数</summary>
    <p>${html(q.question)}</p><p>${html(q.input)}　→　${html(q.output)}</p>
    <p class="samples">A　${ab(q.reference)}　　 B　${ab(q.trial)}</p>
    <small>读数按公式练习的固定条件计算。开场若改变了其他条件，请同时核对图注。</small></details>`;
}
function section({ num, title }, i, all) {
  const lab = chapterLabs.get(num);
  const fields = data.get(num);
  const [type, action, evidence, explain, to, teacherQuestion] = fields;
  assert(fields.length === (lab ? 6 : 5) && fields.every(Boolean) && labels[type] && ids.has(to), num);
  const q = inquiries.get(num);
  const stage = i === 0 ? '章首' : i === all.length - 1 ? '回顾' : '正文';
  assert.equal(!!q, stage === '正文', num);
  const study = studies.get(num);
  const transfer = teacherQuestion ?? study?.test[0] ?? transferQuestions.get(num);
  assert(transfer, '缺少迁移问题 ' + num);
  assert.equal(!!lab, stage === '章首', num);
  if (study) assert.equal(study.next[0], to, '联系小节与书内不符 ' + num);
  return `<article id="s${num}" data-type="${type}" data-stage="${stage}" data-ready="true">
    <div class="meta"><span>${num}</span><span>${labels[type]}</span><em>${stage}</em></div>
    <h3>${html(lab?.title ?? title)}</h3><dl>
    <div><dt>学生动手</dt><dd>${html(action)}。</dd></div>
    <div><dt>可见证据</dt><dd>${html(evidence)}。</dd></div>
    <div><dt>解释起点</dt><dd>${html(explain)}。</dd></div>
    <div><dt>换个条件</dt><dd>${html(transfer)}</dd></div>
    </dl>${current(q)}
    <footer><a href="#s${to}">联系 ${to}　${html(chapterLabs.get(to)?.title ?? catalog.find(s => s.num === to).title)} ↗</a>
    <a href="${url(num)}" target="_blank" rel="noopener">打开${lab ? '章首三维实验' : stage === '正文' ? '本节图解' : '回顾图解'} ↗</a></footer>
  </article>`;
}
const chapters = BOOK_CHAPTERS.map(
  ({ id, title, sections }, i) => `<section class="chapter" id="c${id}">
  <header><div>第 ${id} 章</div><h2>${html(title)}</h2><p>${themes[i]}</p></header>
  <div>${sections.map(section).join('')}</div></section>`,
).join('');
const select = (v, k) => `<option value="${v}">${k}</option>`;
const page = readFileSync('scripts/opening-guide.html', 'utf8')
  .replace('<!-- chapters -->', () => chapters)
  .replace('<!-- trials -->', () => links)
  .replaceAll('{{reader}}', reader)
  .replaceAll(/\{\{trial:([\d.]+)\}\}/g, (_, id) => {
    assert(trials.has(id), '未登记的试读链接 ' + id);
    return html(url(id));
  })
  .replace('<!-- chapterOptions -->', () =>
    BOOK_CHAPTERS.map(c => select('c' + c.id, c.id + '　' + c.shortTitle)).join(''),
  )
  .replace('<!-- typeOptions -->', () =>
    Object.entries(labels)
      .map(([v, k]) => select(v, k))
      .join(''),
  )
  .replaceAll('{{count}}', String(ids.size))
  .replaceAll('{{lessons}}', String(inquiries.size));
mkdirSync('build', { recursive: true });
const book = readFileSync('dist/AntennasPropagation.html', 'utf8');
const tag = '<script type="module">';
assert(
  book.includes(tag) && book.includes('opening-story') && book.includes('data-discovery'),
  '请先导出新版离线教材',
);
assert(!page.includes('{{'), '教师页占位符没有替换');
writeFileSync('build/' + reader, book);
for (const [id, name] of trials) {
  assert(inquiries.has(id), '缺少对应练习 ' + id);
  const hash = hashOf(id).slice(1);
  writeFileSync(
    'build/' + name + '.html',
    book.replace(tag, () => `<script>if(!location.hash)location.hash="${hash}"</script>` + tag),
  );
}
writeFileSync('build/全书开场规划.html', page);
console.log('开场索引校验通过', ids.size, '项，含', chapterLabs.size, '个章首三维实验，', inquiries.size, '组公式练习，', pilot.length, '个原有独立入口');
