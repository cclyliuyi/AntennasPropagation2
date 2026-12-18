import { sectionForActivity } from '../../data/ch01Outline.ts';
import { Activity, lazy, Suspense, useRef, useState, useSyncExternalStore } from 'react';
import { ArrowRight, ArrowLeft, ArrowUpRight, BookMarked, Check, ChevronDown, Download, PenLine, Plus } from 'lucide-react';
import { Formula } from '../Formula.tsx';
import { learningStages as stages } from '../lesson/transferCases.ts';
import { Matching } from './Matching.tsx';
import { usePublication } from '../../publication/PublicationContext.tsx';
import { downloadTextFile } from '../../utils/dataExport.ts';
import type { ActiveChapter } from '../../data/bookCatalog.ts';
import { chapterTasks, lenses, methodById, methods, type Method, type Topic } from './methods.ts';
import { furtherQuestions, studies, tradeoff, type Reflection } from './study.ts';
import type { MethodId } from '../../utils/methodologyTransfer.ts';
import { MethodologyInteractiveStage } from '../../publication/MethodologyInteractiveStage.tsx';
import { hasWriting, notebookPages, snapshot, subscribe, toMarkdown, writeNote, type PageKey } from './notebook.ts';

const labs = {
  zenith: lazy(()=>import('./LabsC.tsx').then(m=>({default:m.ZenithLab}))),
  mirror: lazy(()=>import('./LabsA.tsx').then(m=>({default:m.MirrorLab}))),
  terms: lazy(()=>import('./LabsA.tsx').then(m=>({default:m.TermsLab}))),
  modes: lazy(()=>import('./LabsA.tsx').then(m=>({default:m.ModesLab}))),
  friis: lazy(()=>import('./LabsB.tsx').then(m=>({default:m.FriisLab}))),
  synthesis: lazy(()=>import('./LabsC.tsx').then(m=>({default:m.SynthesisLab}))),
  measure: lazy(()=>import('./LabsB.tsx').then(m=>({default:m.MeasureLab}))),
  delay: lazy(()=>import('./LabsB.tsx').then(m=>({default:m.DelayLab}))),
  feedback: lazy(()=>import('./LabsC.tsx').then(m=>({default:m.FeedbackLab}))),
};
const CourseAtlas=lazy(()=>import('../../publication/BookMethodologyAtlas.tsx').then(m=>({default:m.BookMethodologyAtlas})));
const useNotes=()=>useSyncExternalStore(subscribe,snapshot,snapshot);
const number=(i:number)=>i===0?'序':String(i).padStart(2,'0');

function NoteField({page,field,label,hint}:{
  page:PageKey; field:'rule'|'application'|'name'|'further'; label:string; hint:string;
}) {
  const {notes,ephemeral}=useNotes();
  const value=notes[page]?.[field]??'';
  const input={value,placeholder:hint,onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>writeNote(page,{[field]:e.target.value})};
  return <label className="th-field">
    <span><PenLine size={15}/>{label}</span>
    {field==='name'?<input type="text" {...input}/>:<textarea rows={3} {...input}/>}
    {ephemeral && <small role="status">当前浏览器无法保存，请在离开前导出手册。</small>}
  </label>;
}

function LensGuide() {
  const [lens,setLens]=useState(0);
  return <div className="th-lenses">
    <div className="th-row" aria-label="从六个角度提问" role="group">
      {lenses.map(([label],i)=><button type="button" className="iq-choice" aria-pressed={i===lens}
        key={label} onClick={()=>setLens(i)}>{label}</button>)}
    </div>
    <p key={lens} className="th-fade" aria-live="polite">{lenses[lens][1]}</p>
  </div>;
}

type OpenStudy=(id:Topic,tool?:MethodId)=>void;
function Notebook({openMethod}:{openMethod:OpenStudy}) {
  const {notes,ephemeral}=useNotes();
  const pages=notebookPages(notes);
  const [edit,setEdit]=useState<PageKey|null>(null);
  const own=edit?.startsWith('own-');
  const inChapter=edit?.startsWith('chapter-');
  const current=pages.find(p=>p.key===edit);
  return <div className="th-book">
    <div className="th-row">
      <h3>我的方法论手册</h3>
      <button type="button" className="th-action" onClick={()=>setEdit(`own-${Date.now()}`)}><Plus size={16}/>自拟一种方法</button>
      <button type="button" className="th-link" disabled={!pages.length}
        onClick={()=>downloadTextFile('我的方法论手册.md',toMarkdown(notes),'text/markdown;charset=utf-8')}><Download size={16}/>导出手册</button>
    </div>
    <p className="th-small">{ephemeral?'本次会话结束前请导出手册。':'随写随存，仅在此浏览器保留。导出文件包含你的预测、章末思考与自拟方法。'}</p>
    {edit&&<div className="th-editor">
      {own?<NoteField page={edit} field="name" label="给这个方法取名" hint="从一个你刚发现的关系开始"/>:
        <h4>{current?.question}</h4>}
      <NoteField page={edit} field="rule" label={inChapter?'章末思考':'观察与归纳'} hint="哪两个现象让你得出这个判断？它在什么条件下成立？"/>
      {!inChapter&&<NoteField page={edit} field="application" label="迁移与反例" hint="换一个领域，写下新预测和足以推翻它的观察。"/>}
      {!own&&!inChapter&&<NoteField page={edit} field="further" label="我的另一种提炼" hint="同一个公式，还能提出什么方法？"/>}
      <button className="th-link" type="button" onClick={()=>setEdit(null)}><Check size={15}/>收起编辑</button>
    </div>}
    {!pages.length&&!edit&&<p>选择一项实验写下第一条发现，或从最近学过的知识中提炼一个新方法。</p>}
    {pages.filter(p=>p.key!==edit).map(p=><section className="th-entry" key={p.key}>
      <div className="th-row"><h4>{p.title}</h4>
        <button className="th-link" type="button" onClick={()=>setEdit(p.key)}>编辑</button>
        {methods.some(m=>m.id===p.key)&&<button type="button" className="th-link" onClick={()=>openMethod(p.key as Topic)}>重访实验 <ArrowUpRight size={15}/></button>}
        {p.key==='tradeoff'&&<button type="button" className="th-link" onClick={()=>openMethod('synthesis','T6')}>重访专题 <ArrowUpRight size={15}/></button>}
      </div>
      {p.question&&<p className="th-small">{p.question}</p>}
      {p.entry.prediction&&<p className="th-small">当时的预测　{p.entry.prediction}</p>}
      {p.entry.rule&&<p>{p.entry.rule}</p>}
      {p.entry.application&&<p>{p.entry.application}</p>}
      {p.entry.further&&<p><strong>我的另一种提炼　</strong>{p.entry.further}</p>}
    </section>)}
    <h4>遇到新公式时，还可以这样问</h4>
    <LensGuide/>
  </div>;
}

function Analogy({m}:{m:Reflection}) {
  const [level,setLevel]=useState(0);
  const [role,setRole]=useState(0);
  const layers=[m.concrete,m.abstract,m.elsewhere];
  return <div className="th-map">
    <div className="th-row" role="group" aria-label="从物理量到新情境">
      {['看物理量','隐去物理量','换个情境'].map((s,i)=><button type="button" className="iq-choice" key={s}
        onClick={()=>setLevel(i)} aria-pressed={level===i}>{s}</button>)}
    </div>
    <div className="th-columns" role="group" aria-label="逐项对照">
      {m.concrete.map((a,i)=><button type="button" key={a} aria-pressed={role===i} onClick={()=>setRole(i)}>
        <span className="th-tick">{'0'+(i+1)}</span>
        <span key={level} className="th-fade">{layers[level][i]}</span>
      </button>)}
    </div>
    <div className="th-fade" key={role} aria-live="polite">
      <div className="th-match">{m.concrete[role]} <span><ArrowRight size={16}/> {m.abstract[role]}</span>
        {level===2&&<span><ArrowRight size={16}/> {m.elsewhere[role]}</span>}</div>
      <p className="th-why">{m.reasoning[role]}</p>
    </div>
  </div>;
}

function Research({m,tool,choose}:{m:Method; tool?:MethodId; choose:(id?:MethodId)=>void}) {
  const paths=studies[m.id];
  const current=paths.find(p=>p.tool===tool);
  return <div className="th-research">
    <Activity mode={current?'hidden':'visible'}>
      <div className="th-scene">
        <div className="th-formula"><Formula tex={m.tex} display annotateSymbols={false}/></div>
        <p>{m.evidence}</p>
        {m.id==='zenith'&&<Matching/>}
        <div className="th-investigate">
          {paths.map(item=><button key={item.tool} type="button" data-tool={item.tool} onClick={()=>choose(item.tool)}>
            <span>{item.title}<ArrowRight size={15}/></span>{item.question}
          </button>)}
        </div>
      </div>
    </Activity>
    {current&&<div className="th-study" data-study={current.tool} key={current.tool}>
      <div className="th-row" role="group" aria-label="选择深入研究的问题">
        <button type="button" className="th-link" onClick={()=>choose()}><ArrowLeft size={15}/>回到公式</button>
        {paths.map(item=><button key={item.tool} type="button" className="iq-choice"
          onClick={()=>choose(item.tool)} aria-pressed={tool===item.tool}>{item.title}</button>)}
      </div>
      <p className="th-case">{current.question}</p>
      <MethodologyInteractiveStage methodId={current.tool} topic={m.id}/>
      <p className="th-tip"><strong>回看起初的问题　</strong>{current.revisit}</p>
    </div>}
  </div>;
}

type Position={stage:number;tool?:MethodId};
function Experiment({m:base,chapter,next,position,move}:{
  m:Method;chapter?:ActiveChapter;next?:()=>void;position:Position;move:(to:Position)=>void;
}) {
  const {stage,tool}=position;
  const [touched,touch]=useState(false);
  const panel=useRef<HTMLDivElement>(null);
  const {notes}=useNotes();
  const prediction=notes[base.id]?.prediction;
  const {onSelectChapter}=usePublication();
  const Lab=labs[base.id];
  const m:Reflection=tool==='T6'?tradeoff:base;
  function go(index:number,selected:MethodId|null|undefined=tool) {
    move({stage:index,tool:selected??undefined});
    const host=panel.current;
    if(host&&host.getBoundingClientRect().top<68) host.scrollIntoView({block:'start',behavior:'instant'});
  }
  const guess=<div className="th-prediction">
    <div><strong>先猜一猜</strong> {base.predict}</div>
    <div className="th-row" role="group" aria-label={base.predict}>
      {base.choices.map(answer=><button type="button" key={answer} className="iq-choice" aria-pressed={prediction===answer}
        onClick={()=>writeNote(base.id,{prediction:answer})}>{answer}</button>)}
    </div>
  </div>;
  return <div className="th-work" ref={panel} data-experiment={base.id}>
    <div className="th-steps" role="group" aria-label="提炼过程">
      {stages.map((s,i)=><button type="button" key={s} aria-current={stage===i?'step':undefined} onClick={()=>go(i)}><span>{i+1}</span>{s}</button>)}
    </div>
    <div className="th-content">
      <h3>{stage!==0&&tool==='T6'?'约束与折衷 · 哪个条件不能让步？':base.question}</h3>
      <Activity mode={stage===0?'visible':'hidden'}><div className="th-scene">
        <p>{base.setup}</p>
        <Suspense fallback={<p>正在准备实验…</p>}><Lab prediction={guess} onExplore={()=>touch(true)}/></Suspense>
        <p className="th-tip">{base.compare}</p>
      </div></Activity>
      <Activity mode={stage===1?'visible':'hidden'}><div className="th-scene">
        {prediction&&!tool&&<div className="th-tip">{base.predict}<br/>你的预测　<b>{prediction}</b>　　模型结果　<b>{base.choices[base.answer]}</b></div>}
        <Research m={base} tool={tool} choose={id=>go(1,id??null)}/>
      </div></Activity>
      {stage===2&&<div className="th-scene th-fade">
        <Analogy m={m}/>
        <NoteField page={m.id} field="rule" label={m.prompt} hint="把一次观察写成有条件、能验证的判断。"/>
        <details className="th-fold"><summary>对照一种归纳</summary><p>{m.rule}</p></details>
        <p className="th-case">{m.transfer}</p>
        <NoteField page={m.id} field="application" label="你的解法和反例" hint="写下你的预测。看到什么现象，你会改变判断？"/>
        <details className="th-fold"><summary>比较另一种解法</summary><p>{m.test}</p></details>
        {m.id==='zenith'&&<details className="th-fold">
          <summary>再把问题带回自己</summary>
          <p>选一件你很擅长、却暂时没有收到回应的事。谁会从这项长处中受益？他们什么时候需要它？若只允许改变一次做法，你会改进自己的能力、换个发挥长处的场合，还是去创造一个新的条件？</p>
          <p>给自己约定一个回看结果的时刻，记下什么证据会让你改变选择。人能改变环境，也会被经历改变。这正是线性卷积类比需要停下来的地方。</p>
        </details>}
        <div className="th-tip"><strong>回到物理，找出边界</strong>　{m.limit}</div>
        <NoteField page={m.id} field="further" label={m.id==='tradeoff'?'从这次取舍中，你还能提炼出什么？':'你还能从这个公式中提炼出什么？'} hint={furtherQuestions[m.id]}/>
        {!chapter&&<div className="th-row"><span className="th-small">回读原理</span>{m.refs.map(([section,label])=>
          <button type="button" className="th-link" key={section} onClick={()=>onSelectChapter(Number(section.split('.')[0]) as ActiveChapter,section)}>
            §{section} {label}<ArrowUpRight size={14}/></button>)}</div>}
      </div>}
      <div className="th-turn">
        {stage>0?<button type="button" className="th-link" onClick={()=>go(stage-1)}><ArrowLeft size={15}/>{stages[stage-1]}</button>:
          <details className="th-guide"><summary>怎样从公式里提问？</summary><LensGuide/></details>}
        {stage<2?<button type="button" className="th-action" onClick={()=>go(stage+1)}>
          {stage===0?(touched?'带着观察深入研究':'深入研究'):'提炼方法，换个情境试试'}<ArrowRight size={16}/></button>:
        <button type="button" className="th-action" onClick={()=>next?next():go(0)}>{!next?'再做一次实验':base.id==='feedback'?'打开我的手册':'下一项'}<ArrowRight size={16}/></button>}
      </div>
    </div>
  </div>;
}

// Keep the chosen experiment when following a reference into the book and back.
let lastTopic:Topic='zenith';
type View='experiments'|'notebook'|'courses';
export function MethodHub() {
  const [id,choose]=useState<Topic>(lastTopic);
  const [position,move]=useState<Position>({stage:0});
  const feature=position.tool==='T6'&&position.stage!==0;
  const [indexTool,setIndexTool]=useState<MethodId>('T1');
  const [view,show]=useState<View>('experiments');
  const {onSelectChapter}=usePublication();
  const hub=useRef<HTMLElement>(null);
  const body=useRef<HTMLDivElement>(null);
  const {notes}=useNotes();
  const total=notebookPages(notes).filter(p=>hasWriting(p.entry)).length;
  function select(topic:Topic,tool?:MethodId) {
    lastTopic=topic;
    move({stage:tool?1:0,tool});
    if(tool) setIndexTool(tool);
    choose(topic);
    show('experiments');
    requestAnimationFrame(()=>{
      const target=body.current?.querySelector('.th-work');
      if(target && (target.getBoundingClientRect().top<68 || target.getBoundingClientRect().top>window.innerHeight*.52))
        target.scrollIntoView({block:'start',behavior:'instant'});
    });
  }
  const index=methods.findIndex(m=>m.id===id);
  return <section id="methodology" className="pub-section pub-ruled-section th-root" data-no-math="true" aria-label="从公式到思想 · 全书方法论" ref={hub}>
    <div className="th-header">
      <div><div className="th-kicker">全书方法论　/　序篇与八种方法</div><h2>从公式到思想</h2></div>
      <div className="th-row" role="group" aria-label="方法论栏目">
        <button type="button" aria-pressed={view==='experiments'} className="iq-choice" onClick={()=>show('experiments')}>八种方法</button>
        <button type="button" aria-pressed={view==='notebook'} className="iq-choice" onClick={()=>show('notebook')}><BookMarked size={15}/>我的手册{total>0?' · '+total:''}</button>
        <button type="button" aria-pressed={view==='courses'} className="iq-choice" onClick={()=>show('courses')}>原理与课程索引</button>
      </div>
    </div>
    <div ref={body}>
      <Activity mode={view==='experiments'?'visible':'hidden'}><div className="th-layout">
        <nav className="th-index" aria-label="从公式到思想实验目录">
          {methods.map((m,i)=><button type="button" key={m.id} data-topic={m.id} aria-current={!feature&&id===m.id?'true':undefined} onClick={()=>select(m.id)}>
            <span className="th-no">{number(i)}</span><span>{m.name}<small>{m.example}</small></span>
            {hasWriting(notes[m.id])?<PenLine size={14} aria-label="已有手记"/>:!feature&&id===m.id?<ArrowRight size={16}/>:null}
          </button>)}
          <button type="button" className="th-feature" aria-current={feature?'true':undefined} onClick={()=>select('synthesis','T6')}><span>专题</span>约束与折衷 <ArrowUpRight size={15}/></button>
        </nav>
        <Experiment key={id} position={position} move={move} m={methods[index]} next={()=>{
          if(index<methods.length-1) select(methods[index+1].id);
          else {show('notebook');hub.current?.scrollIntoView({block:'start'});}
        }}/>
      </div></Activity>
      {view==='notebook'&&<Notebook openMethod={select}/>}
      {view==='courses'&&<Suspense fallback={<p>正在载入索引…</p>}><CourseAtlas onSelectChapter={onSelectChapter}
        activeMethodId={indexTool} setActiveMethodId={setIndexTool} openStudy={select}/></Suspense>}
    </div>
  </section>;
}

export function ChapterInquiry({chapter}:{chapter:ActiveChapter}) {
  const task=chapterTasks[chapter];
  const m=methodById(task.topic);
  const {onReturnToBook}=usePublication();
  const [expanded,setExpanded]=useState(chapter<5);
  const [position,move]=useState<Position>({stage:0});
  const level=chapter<5?'跟着示例提炼':chapter<9?'比较两种情境':'独立提出方法';
  return <section className="th-root th-chapter" tabIndex={-1} data-no-math="true" data-thought-chapter={chapter} aria-label={'从公式到思想 · 第 '+chapter+' 章'}>
    <div className="th-kicker">从公式到思想　/　§{sectionForActivity(task.section)}　·　{level}</div>
    <h3>{task.ask}</h3>
    {chapter<5?<p>{task.cue}</p>:<details className="th-guide"><summary>{chapter<9?'给我一条线索':'想好后看追问'}</summary><p>{task.cue}</p></details>}
    <div className="th-row">
      <button className="th-link" type="button" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
        {expanded?'收起实验':chapter<9?'动手对照 · '+m.name:'用一个相关实验检验想法'} <ChevronDown size={15}/></button>
      <button type="button" className="th-link" onClick={e=>{
        const lesson=e.currentTarget.ownerDocument.querySelector(`[data-lesson="${task.section}"]`);
        const reading = lesson?.closest('details.m3-more');
        if (reading) reading.setAttribute('open', '');
        lesson?.scrollIntoView({block:'start',behavior:'instant'});
        lesson?.querySelector<HTMLElement>('[aria-current="step"]')?.focus({preventScroll:true});
      }}><ArrowLeft size={15}/>回到 §{sectionForActivity(task.section)}</button>
      <button type="button" className="th-link" onClick={()=>{lastTopic=m.id;onReturnToBook('methodology');}}>主页研读全部方法 <ArrowUpRight size={15}/></button>
    </div>
    {expanded&&<Experiment chapter={chapter} position={position} move={move} m={m} key={m.id}/>}
    <NoteField page={`chapter-${chapter}`} field="rule" label={'第 '+chapter+' 章 · 我的提炼'} hint={chapter<5?'我改变了……观察到……所以在……条件下……':'给自己的方法命名。哪组证据支持它？什么情形下它会失效？'}/>
  </section>;
}
