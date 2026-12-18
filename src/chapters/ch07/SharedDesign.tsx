import { useEffect, useMemo, useState, type SetStateAction } from 'react';
import { analyzePatch } from '../../kernel/patch/index.ts';
import { asTrials, initialBoard, isBoard, type Board } from './design.ts';
import { scrollToChapterTarget } from '../scrollToChapterTarget.ts';
const key='em_ch07_design_v1';
type History = { current: Board; previous?: Board; source:string };
function load():History {
  try {
    const saved=JSON.parse(localStorage.getItem(key)??'null');
    if (isBoard(saved?.current)) return {current:saved.current,previous:isBoard(saved.previous)?saved.previous:undefined,source:'已保存'};
  } catch { /* file tabs may forbid local storage */ }
  return {current:initialBoard,source:'起始板'};
}
export function useDesign() {
  const [history,set]=useState(load);
  const [localOnly,setLocalOnly]=useState(false);
  useEffect(()=>{
    try { localStorage.setItem(key,JSON.stringify(history));setLocalOnly(false) } catch { setLocalOnly(true) }
  },[history]);
  const commit=(current:Board,source:string)=>{
    if(!isBoard(current))return;
    set(prev=>({current,source,previous:prev.current}));
  };
  const undo=()=>history.previous&&commit(history.previous,'上次设计');
  const trials=useMemo(()=>asTrials(history.current),[history.current]);
  return { ...history, localOnly, commit, undo, trials };
}
export type Book=ReturnType<typeof useDesign>;
export function useTrial<T>(initial:T,board:Board) {
  const [draft,set]=useState<{value:T; origin:Board}|null>(null);
  const change=(next:SetStateAction<T>)=>set(prev=>({
    value:typeof next==='function'?(next as (v:T)=>T)(prev?.value??initial):next,origin:prev?.origin??board
  }));
  return [draft?.value??initial,change,{
    load:()=>set(null), dirty:!!draft, stale:!!draft&&board!==draft.origin, base:draft?.origin??board
  }] as const;
}
type Trial={load:()=>void;dirty:boolean;stale:boolean};
export function DesignLink({book,trial,next,lab,tip,go}:{
  book:Book;trial:Trial;next:Board;lab:string;tip?:string;go?:[string,string];
}) {
  const b=book.current;
  const d=analyzePatch(b.WMm,b.LMm,b.epsR,b.hMm);
  const old=book.previous;
  const acceptable=isBoard(next);
  const label=lab==='S5'?'保存圆极化方案':lab==='S6'?'采用双谐振方案':'采用这次设计';
  return <div className="p7-share" data-lab={lab}>
    <div><b>本章设计</b>　{b.WMm.toFixed(2)} × {b.LMm.toFixed(2)} mm　εᵣ {b.epsR.toFixed(2)}　h {b.hMm.toFixed(3)} mm　谐振 {d.f0Ghz.toFixed(4)} GHz</div>
    <small aria-live="polite">{trial.stale?'这次试验用的是上一次的板。载入可跟随最新设计。':trial.dirty?'正在试调，采用后同步到其他未改动的实验。':book.localOnly?'仅本页保留':book.source==='已保存'?'已载入本机记录':book.source+' · 本机保存'}{tip&&'　'+tip}</small>
    <div className="p7-tools">
      <button type="button" disabled={!trial.dirty||!acceptable} onClick={()=>{book.commit(lab==='S5'?{...b,cp:next.cp}:lab==='S6'?{...b,pair:next.pair,multi:true}:
        {...next,guide:b.guide,terminal:b.terminal,cp:lab==='7.7'?next.cp:b.cp,pair:lab==='7.7'?next.pair:b.pair},lab);trial.load()}}>{trial.stale&&lab!=='S5'&&lab!=='S6'?'用这次试验替换当前板':label}</button>
      {trial.dirty&&<button type="button" onClick={trial.load}>载入本章设计</button>}
      {old&&<button type="button" onClick={()=>{book.undo();trial.load()}}>换回上一版</button>}
      {go&&<button type="button" onClick={()=>scrollToChapterTarget(go[0])}>{go[1]} →</button>}
    </div>
    {!acceptable&&<small role="alert">当前参数超出可保存范围，先检查频率、尺寸和板厚。</small>}
    {old&&<details><summary>与上一版对照</summary><div>{[old,b].map((a,i)=>{
      const r=analyzePatch(a.WMm,a.LMm,a.epsR,a.hMm);
      return <p key={i}>{i?'此版':'上版'}　{a.WMm.toFixed(2)} × {a.LMm.toFixed(2)} mm · {r.f0Ghz.toFixed(4)} GHz · 馈点 {a.x0Mm.toFixed(2)} mm · {a.multi?'双谐振 J = '+a.pair.J:'单谐振'} · 圆极化备选 Δ = {a.cp.splitPct.toFixed(2)}%</p>
    })}</div></details>}
  </div>
}

export function ReferenceLink({book,kind,value,load}:{book:Book;kind:'guide'|'terminal';value:Board['guide']|Board['terminal'];load:()=>void}) {
  const guide=kind==='guide';
  const name=guide?'波导':'终端';
  const saved=book.current[kind];
  const same=saved&&JSON.stringify(saved)===JSON.stringify(value);
  return <div className="p7-ref">
    <div className="p7-tools">
      <button type="button" disabled={!!same} onClick={()=>book.commit({...book.current,[kind]:value},guide?'S8':'S7')}>
        {same?'已记录':'记入本章设计'} · {name}对照
      </button>
      {saved&&!same&&<button type="button" onClick={load}>恢复{name}记录</button>}
    </div>
    <small>{guide?'保留缝位、间距和频扫参数。':'保留净空、封装阵与相位设置。'}在 7.7 对照使用，贴片尺寸保持不变。</small>
  </div>
}
