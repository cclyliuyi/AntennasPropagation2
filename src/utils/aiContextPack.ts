/**
 * "Copy for AI" Structured Context Pack Builder (Audit #33)
 * Builds rich, self-contained Markdown prompts containing section metadata,
 * physical problem, LaTeX equations, live slider readings, student prediction,
 * and model assumptions so students can paste directly into any external AI or
 * feed the built-in Socratic Tutor.
 */

import { BOOK_CHAPTERS, type ActiveChapter } from '../data/bookCatalog.ts';
import { studies } from '../components/lesson/discovery/registry.ts';
import type { Inquiry } from '../data/inquiries.ts';
import { relations } from '../components/proof/relations.ts';
import { direction, fmt, predictions, readingLines, type Entry } from '../components/lesson/record.ts';
import { toCleanLatex } from './dataExport.ts';

export function buildInquiryAiPrompt(params: {
  inquiry: Inquiry;
  entry: Entry;
  x: number;
  sectionTitle?: string;
}): string {
  const { inquiry: q, entry, x, sectionTitle } = params;
  const chNum = Number(q.id.split('.')[0]) as ActiveChapter;
  const chMeta = BOOK_CHAPTERS[chNum - 1];
  const rel = relations[q.id];
  const title = sectionTitle ?? chMeta?.sections.find((s) => s.num === q.id)?.title ?? q.question;
  const study=studies.get(q.id);
  const yVal = q.evaluate(x);
  const midVal = rel ? rel.mid(x) : null;
  const modelDir = predictions[direction(q) + 1];
  const myPred =
    entry.prediction !== undefined ? predictions[entry.prediction + 1] : '尚未作答';

  const lines = [
    `我正在学习《天线与电波传播》第 ${chNum} 章（${chMeta?.title ?? ''}）§${q.id}「${title}」。请用苏格拉底式教学方式启发我理解，不要直接抛干瘪答案，并指出公式适用边界。`,
    '',
    `### 1. 本节核心问题`,
    study?.lead ?? q.question,
    study ? '公式练习追问　' + q.question : '',
    '',
    `### 2. 物理直觉与公式链（LaTeX）`,
    `- 物理直觉：${q.intuition}`,
    rel ? `- 出发关系：$${toCleanLatex(rel.start)}$` : '',
    rel ? `- 关键变换：$${toCleanLatex(rel.bridge)}$` : '',
    `- 目标关系：$${toCleanLatex(q.tex)}$`,
    `- 模型边界与推导要点：${q.argument}`,
    '',
    `### 3. 我的当前实验参数与预测`,
    `- 自变量：${q.input} = ${fmt(x)}（对比基准 A = ${fmt(q.reference)}，试探点 B = ${fmt(q.trial)}）`,
    rel && midVal !== null ? `- 中间量：${rel.label} = ${fmt(midVal)}` : '',
    `- 公式练习读数（固定题设）　${q.output} = ${fmt(yVal)}`,
    ...readingLines(q.id, x, entry),
    study ? '若图解改了公式练习的固定条件，请分别解释这两个读数。请先让我说明图上哪一处变化支持判断。' : '',
    `- 我的方向预测：${myPred}（模型实际变化方向：${modelDir}）`,
    entry.measurement
      ? `- 我的对照核验值：${fmt(entry.measurement.value)}（与模型差值 ${fmt(entry.measurement.value - q.evaluate(entry.measurement.x))}）`
      : '',
    entry.note?.trim() ? `- 我的思考笔记：${entry.note.trim()}` : '',
    '',
    study ? '等我解释后，再让我尝试这个新问题　' + study.test[0] : '',
    entry.comparison
      ? '请先让我比较两次图解读数，指出哪些条件变了、哪些保持不变。再请我预测只改一个条件时会发生什么，等我回答后，用上面记录的证据检查我的解释。'
      : '请先帮我检查思路里可能忽略的物理机制，再提出一个可以动手验证的追问，等我回答后再解释。',
  ];

  return lines.filter((line) => line !== '').join('\n');
}

export function buildChapterTutorContext(params: {
  chapterId: ActiveChapter | 'book';
  sectionNum?: string;
  recentInquiryId?: string;
}): string {
  if (params.chapterId === 'book') {
    return '当前位于《天线与电波传播》全书扉页与目录总览（共 12 章：第 1–8 章天线篇，第 9–12 章电波传播篇）。';
  }
  const ch = BOOK_CHAPTERS[params.chapterId - 1];
  const sec = params.sectionNum
    ? ch?.sections.find((s) => s.num === params.sectionNum)
    : undefined;
  const lines = [
    `当前章节：第 ${ch.id} 章《${ch.title}》—— ${ch.subtitle}`,
    `本章核心驱动问题：${ch.polarisQuestion}`,
    sec ? `当前所在小节：§${sec.num} ${sec.title}` : '',
  ];
  return lines.filter(Boolean).join('\n');
}
