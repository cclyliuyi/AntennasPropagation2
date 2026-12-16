import { chapterTasks, methods, type Topic } from './methods.ts';
import type { ActiveChapter } from '../../data/bookCatalog.ts';

export const notebookKey = 'antenna.thoughts.v1';
export type PageKey = Topic | 'tradeoff' | `chapter-${ActiveChapter}` | `own-${number}`;
export type Entry = { name?: string; rule?: string; application?: string; prediction?: string; further?:string };
export type Notes = Partial<Record<PageKey, Entry>>;
export function hasWriting(entry?: Entry) {
  return !!(entry?.rule?.trim() || entry?.application?.trim() || entry?.name?.trim() || entry?.further?.trim());
}

export function parseNotes(raw: string | null): Notes {
  const notes: Notes = {};
  if (!raw) return notes;
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return notes;
  for (const [k,v] of Object.entries(parsed)) {
    if (!v || typeof v !== 'object') continue;
    if (k!=='tradeoff' && !methods.some(m=>m.id===k) && !/^(chapter-([1-9]|1[0-2])|own-\d{1,16})$/.test(k)) continue;
    const entry: Entry = {};
    for (const field of ['rule','application','name','prediction','further'] as const) {
      if (field in v) {
        const text = (v as Entry)[field];
        if (typeof text === 'string') entry[field]=text;
      }
    }
    notes[k as PageKey]=entry;
  }
  return notes;
}

export function notebookPages(notes: Notes) {
  const pages: {key:PageKey; title:string; question:string; entry:Entry}[]=[];
  function add(key:PageKey, title:string, question:string) {
    const entry=notes[key];
    if (entry && (hasWriting(entry)||entry.prediction)) pages.push({key,title,question,entry});
  }
  for (const m of methods) add(m.id,m.name,m.question);
  add('tradeoff','专题 · 约束与折衷','当两个指标无法同时达到最佳，怎样选择？');
  for (const [chapter,task] of Object.entries(chapterTasks)) {
    add(`chapter-${chapter}` as PageKey,`第 ${chapter} 章 · §${task.section}`,task.ask);
  }
  for (const key of Object.keys(notes) as PageKey[]) {
    if (key.startsWith('own-')) add(key,notes[key]?.name?.trim()||'自拟方法','');
  }
  return pages;
}

export function toMarkdown(notes: Notes): string {
  return ['# 我的方法论手册','《天线与电波传播》 · 从公式到思想',
    ...notebookPages(notes).map(({title,question,entry})=>[
      '## '+title, question, entry.prediction && '我的预测　'+entry.prediction,
      entry.rule && '### 观察与归纳\n\n'+entry.rule,
      entry.application && '### 迁移与反例\n\n'+entry.application,
      entry.further && '### 我的另一种提炼\n\n'+entry.further,
    ].filter(Boolean).join('\n\n'))].join('\n\n')+'\n';
}

// A single store for the book, including React portals inside the chapter 5 frame.
type Snapshot={notes:Notes; ephemeral:boolean};
let memory:Snapshot | undefined;
const listeners=new Set<()=>void>();
function read():Snapshot {
  try { return {notes:parseNotes(localStorage.getItem(notebookKey)),ephemeral:false}; }
  catch { return {notes:{},ephemeral:true}; }
}
export function snapshot():Snapshot { return memory??=read(); }
function refresh(e:StorageEvent) {
  if(e.key!==notebookKey || memory?.ephemeral) return;
  memory=read();
  listeners.forEach(notify=>notify());
}
export function subscribe(notify:()=>void) {
  if(!listeners.size) window.addEventListener('storage',refresh);
  listeners.add(notify);
  return ()=>{
    listeners.delete(notify);
    if(!listeners.size) window.removeEventListener('storage',refresh);
  };
}
export function writeNote(key:PageKey, patch:Entry) {
  const current=snapshot();
  const source=current.ephemeral ? current : read();
  const notes = {...(source.ephemeral ? current : source).notes};
  notes[key] = {...notes[key],...patch};
  if (!hasWriting(notes[key]) && !notes[key]?.prediction) delete notes[key];
  let ephemeral=source.ephemeral;
  if(!ephemeral) {
    try { localStorage.setItem(notebookKey,JSON.stringify(notes)); }
    catch { ephemeral=true; }
  }
  memory={notes,ephemeral};
  listeners.forEach(notify=>notify());
}
