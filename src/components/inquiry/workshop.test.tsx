import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { Formula } from '../Formula.tsx';
import { Matching, weights, unitEnergy } from './Matching.tsx';
import { BOOK_CHAPTERS } from '../../data/bookCatalog.ts';
import { methods, chapterTasks, lenses } from './methods.ts';
import { hasWriting, parseNotes, notebookPages, toMarkdown } from './notebook.ts';
import { MirrorLab, TermsLab, ModesLab } from './LabsA.tsx';
import { FriisLab, MeasureLab, DelayLab } from './LabsB.tsx';
import { ZenithLab, SynthesisLab, FeedbackLab } from './LabsC.tsx';
import { ZenithSetup } from './ZenithSetup.tsx';
import { studies, studyTopics, furtherQuestions, tradeoff } from './study.ts';
import { CORE_METHODOLOGIES } from '../../data/methodologyTransferData.ts';
import { T2CoherenceStage } from '../../publication/MethodologyStagesA.tsx';
import { T6ParetoStage } from '../../publication/MethodologyStagesB.tsx';

test('Every workshop shows the physical arrangement before asking for a prediction',()=>{
  const labs={zenith:ZenithLab,mirror:MirrorLab,terms:TermsLab,modes:ModesLab,friis:FriisLab,
    synthesis:SynthesisLab,measure:MeasureLab,delay:DelayLab,feedback:FeedbackLab};
  for(const m of methods) {
    const Lab=labs[m.id];
    const html=renderToStaticMarkup(<Lab onExplore={()=>{}} prediction={<div data-guess="guess"/>}/>);
    const start=html.indexOf('<figure class="th-setup');
    const end=html.indexOf('</figure>',start);
    const guess=html.indexOf('data-guess="guess"');
    assert.ok(start>=0&&end>start&&end<guess&&guess<html.indexOf('class="iq-lab'),m.id);
    assert.match(html.slice(start,end),/role="img" aria-label=|aria-label=.*role="img"/s);
    assert.doesNotMatch(html,/NaN|Infinity/);
  }
});

test('The setup reveals only the selected currents and plate distance, including after an intervention',()=>{
  const setup=(group:number|null,change:'initial'|'plate'|'phase'='initial')=>renderToStaticMarkup(
    <ZenithSetup group={group} choose={()=>{}} third={group===2} change={change} progress={1}/>);
  assert.doesNotMatch(setup(null),/λ\/2|λ\/4|180°/);
  assert.match(setup(0),/相位差 180°　板距 λ\/4/);
  assert.match(setup(1),/相位差 0°　板距 λ\/2/);
  assert.match(setup(1,'plate'),/相位差 0°　板距 λ\/4/);
  assert.match(setup(2,'phase'),/相位差 0°　板距 λ\/2/);
});

test('The course index and guided questions reach the same eight principle experiments',()=>{
  const ids=CORE_METHODOLOGIES.map(t=>t.id);
  assert.deepEqual(new Set(Object.values(studies).flat().map(p=>p.tool)),new Set(ids));
  for (const m of methods){
    assert.ok(studies[m.id].length>0&&furtherQuestions[m.id]);
    for (const path of studies[m.id]){
      assert.ok(studyTopics(path.tool).includes(m.id));
      assert.ok(path.question&&path.revisit);
    }
  }
  assert.deepEqual(studyTopics('T6'),['synthesis','feedback']);
  assert.ok(furtherQuestions[tradeoff.id]);
  const phase=renderToStaticMarkup(<T2CoherenceStage/>);
  assert.match(phase,/<input[^>]+min="2"[^>]+aria-label="波源数量 N"[^>]+value="2"/);
  const exercise=renderToStaticMarkup(<T6ParetoStage/>);
  assert.match(exercise,/优先分辨/);
  assert.match(exercise,/优先抑制/);
  assert.match(exercise,/data-met="true"/);
  assert.match(exercise,/data-met="false"/);
});

test('A second interpretation and a tradeoff entry keep their own notes on export',()=>{
  const notes=parseNotes(JSON.stringify({
    zenith:{further:'改变观察时刻'},synthesis:{rule:'反算目标'},
    tradeoff:{rule:'先确定底线',application:'比较提示量',further:'改变资源约束'},
  }));
  assert.equal(notebookPages(notes).length,3);
  assert.ok(hasWriting(notes.zenith));
  const md=toMarkdown(notes);
  for(const phrase of ['改变观察时刻','反算目标','专题 · 约束与折衷','先确定底线','比较提示量','改变资源约束']) assert.ok(md.includes(phrase));
});

test('A fixed-energy input attains its response bound only when matched to the delayed kernel',()=>{
  const w=weights(2,.6);
  const x=unitEnergy(w);
  const output=(v:number[])=>x.reduce((s,a,i)=>s+a*v[i],0);
  assert.deepEqual(w.slice(5),[1,0,0]);
  assert.ok(Math.abs(Math.hypot(...x)-1)<1e-12);
  assert.ok(Math.abs(output(w)-Math.hypot(...w))<1e-12);
  const shifted=weights(3,.6);
  assert.ok(output(shifted)<Math.hypot(...shifted));
  assert.match(renderToStaticMarkup(<Matching/>),/∑/);
});

test('Every chapter leads to a working method, and every method leads back to the text',()=>{
  const topics = new Set(methods.map(m=>m.id));
  assert.equal(topics.size,9);
  assert.equal(methods[0].id,'zenith');
  assert.equal(lenses.length,6);
  assert.deepEqual(new Set(Object.values(chapterTasks).map(q=>q.topic)),topics);
  for(const chapter of BOOK_CHAPTERS){
    const task=chapterTasks[chapter.id];
    assert.ok(chapter.sections.some(s=>s.num===task.section), task.section);
  }
  for(const m of methods){
    for(const [section] of m.refs) assert.ok(BOOK_CHAPTERS.some(ch=>ch.sections.some(s=>s.num===section)),section);
    assert.equal(m.concrete.length,m.abstract.length);
    assert.equal(m.elsewhere.length,m.abstract.length);
    assert.equal(m.reasoning.length,m.concrete.length);
    assert.ok(m.choices[m.answer]);
    const html=renderToStaticMarkup(<Formula tex={m.tex} display/>);
    assert.match(html,/class="katex"/,m.id);
    assert.doesNotMatch(html,/katex-error/,m.id);
  }
});

test('Personal notes keep predictions, chapter answers and original methods separate',()=>{
  const data = {
    friis:{prediction:'约 −6 dB',rule:'先锁定比较条件',application:'比较同一预算'},
    zenith:{prediction:'只有甲'},
    'chapter-3':{rule:'章节对照'},
    'own-53':{name:'反过来问',rule:'一次观察'},
    'chapter-13':{rule:'无效章节'},
    ignore:{rule:'不在书中'},
    modes:{name:63,rule:'  '},
  };
  const parsed=parseNotes(JSON.stringify(data));
  assert.equal(hasWriting(parsed.zenith),false);
  assert.equal(hasWriting(parsed.friis),true);
  assert.equal(hasWriting(parsed.modes),false);
  assert.equal(notebookPages(parsed).length,4);
  const md=toMarkdown(parsed);
  for(const s of ['约 −6 dB','比较同一预算','第 3 章','反过来问','一次观察']) assert.ok(md.includes(s));
  assert.doesNotMatch(md,/无效章节|不在书中|undefined/);
  assert.deepEqual(parseNotes(null),{});
});
