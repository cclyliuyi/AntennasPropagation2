// After node scripts/export-offline.mjs, run node --import tsx scripts/build-opening-guide.mjs
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { BOOK_CHAPTERS } from '../src/data/bookCatalog.ts';
import { inquiries } from '../src/data/inquiries.ts';
import { openingPositions } from '../src/components/lesson/radiation.ts';
import { formatPublicationHash } from '../src/utils/urlHashRouter.ts';
import { designs } from './opening-design.mjs';

const themes = [
  '从导线到探针。测不到场时，怎样分辨是源、方向还是反射造成的？',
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
  '保留同一段接收记录，改变观察尺度，从一次起伏走到统计决策。'
];
const labels = {'预测':'先估再量','对照':'只改一个条件','找零点':'寻找零点或临界值','换尺度':'更换尺度','追踪':'追踪变化','诊断':'排查原因','设计':'在约束下选择'};
const rows = designs.split('\n').map(r=>r.trim().split('|'));
const catalog = BOOK_CHAPTERS.flatMap(ch=>ch.sections);
assert.deepEqual(rows.map(r=>r[0]),catalog.map(s=>s.num));
assert.equal(themes.length,BOOK_CHAPTERS.length);
const ids = new Set(catalog.map(s=>s.num));
assert.equal(ids.size,catalog.length);
const html = s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const shown = v=>{assert(Number.isFinite(v));return Number(v.toPrecision(5))};
const data = new Map(rows.map(([id,...rest])=>[id,rest]));
const pilot = Object.keys(openingPositions);
const url = id=>'第一章试读.html'+formatPublicationHash(+id.split('.')[0],id);
function current(q){
  if(!q)return '';
  const ab=x=>shown(x)+' → '+shown(q.evaluate(x));
  return `<details class="base"><summary>对照教材现有计算</summary>
    <p>${html(q.question)}</p><p>${html(q.input)}　→　${html(q.output)}</p>
    <p class="samples">A　${ab(q.reference)}　　 B　${ab(q.trial)}</p>
    <small>这两点取自现有练习。上方方案可能还需增加画面、变量或模型。</small></details>`;
}
function section({num,title},i,all){
  const fields=data.get(num);
  const [type,action,evidence,explain,to]=fields;
  assert(fields.length===5 && fields.every(Boolean) && labels[type] && ids.has(to),num);
  const q=inquiries.get(num);
  const stage=i===0?'章首':i===all.length-1?'回顾':'正文';
  assert.equal(!!q,stage==='正文',num);
  const ready=pilot.includes(num);
  return `<article id="s${num}" data-type="${type}" data-stage="${stage}" data-ready="${ready}">
    <div class="meta"><span>${num}</span><span>${labels[type]}</span><em>${ready?'已试作':stage==='正文'?'待改编':stage+'构想'}</em></div>
    <h3>${html(title)}</h3><dl>
    <div><dt>学生动手</dt><dd>${html(action)}。</dd></div>
    <div><dt>可见证据</dt><dd>${html(evidence)}。</dd></div>
    <div><dt>解释起点</dt><dd>${html(explain)}。</dd></div>
    </dl>${current(q)}
    <footer><a href="#s${to}">联系 ${to}　${html(catalog.find(s=>s.num===to).title)} ↗</a>
    <a href="${url(num)}" target="_blank" rel="noopener">${ready?'试读本节':'查看原节'} ↗</a></footer>
  </article>`;
}
const chapters=BOOK_CHAPTERS.map(({id,title,sections},i)=>`<section class="chapter" id="c${id}">
  <header><div>第 ${id} 章</div><h2>${html(title)}</h2><p>${themes[i]}</p></header>
  <div>${sections.map(section).join('')}</div></section>`).join('');
const select=(v,k)=>`<option value="${v}">${k}</option>`;
const page=readFileSync('scripts/opening-guide.html','utf8')
  .replace('<!-- chapters -->',()=>chapters)
  .replace('<!-- chapterOptions -->',()=>BOOK_CHAPTERS.map(c=>select('c'+c.id,c.id+'　'+c.shortTitle)).join(''))
  .replace('<!-- typeOptions -->',()=>Object.entries(labels).map(([v,k])=>select(v,k)).join(''))
  .replaceAll('{{count}}',String(ids.size)).replaceAll('{{lessons}}',String(inquiries.size));
mkdirSync('build',{recursive:true});
const book = readFileSync('dist/AntennasPropagation.html','utf8');
const tag='<script type="module">';
assert(book.includes(tag) && book.includes('opening-story'), '请先导出离线教材');
for(const [id,name] of [['1.2','第一章试读'],['1.3','电子振荡与辐射'],['1.4','反射板实验']]){
  const hash=formatPublicationHash(1,id).slice(1);
  writeFileSync('build/'+name+'.html',book.replace(tag,()=>`<script>if(!location.hash)location.hash="${hash}"</script>`+tag));
}
writeFileSync('build/全书开场规划.html',page);
console.log('开场规划校验通过',ids.size,'项',inquiries.size,'组现有计算',pilot.length,'个正文试点');
