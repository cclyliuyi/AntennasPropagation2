import { openingSummary } from './radiation.ts';
import { relations } from '../proof/relations.ts';
import { byLesson } from '../field/stories.ts';
import { inquiries, type Inquiry } from '../../data/inquiries.ts';

export interface Entry {
  prediction?: number;
  position?: number;
  mode?: number;
  measurement?: { x: number; value: number };
  note?: string;
}
const cache = new Map<string, Entry>();
const key = (id: string) => 'ap.inquiry.v1.' + id;

export function readEntry(id: string): Entry {
  const q = inquiries.get(id)!;
  const inRange = (x: number) => Number.isFinite(x) && x >= q.min && x <= q.max;
  if (cache.has(id)) return cache.get(id)!;
  try {
    const data = JSON.parse(localStorage.getItem(key(id)) || '{}');
    if (data && typeof data === 'object') {
      const entry: Entry = {};
      if ([-1, 0, 1].includes(data.prediction)) entry.prediction = data.prediction;
      if (Number.isInteger(data.mode) && byLesson.get(id)?.modes[data.mode]) entry.mode = data.mode;
      if (inRange(data.position)) entry.position = data.position;
      if (typeof data.note === 'string') entry.note = data.note;
      if (inRange(data.measurement?.x) && Number.isFinite(data.measurement?.value))
        entry.measurement = data.measurement;
      return entry;
    }
  } catch {
    /* A blocked or corrupt local record must not prevent reading. */
  }
  return {};
}

export function writeEntry(id: string, data: Entry) {
  cache.set(id, data);
  try {
    localStorage.setItem(key(id), JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function fmt(n: number) {
  if (Math.abs(n) < 1e-10) return '0';
  return String(Number(n.toPrecision(5)));
}
export function direction(model: Inquiry) {
  const a = model.evaluate(model.reference),
    b = model.evaluate(model.trial);
  return Math.abs(a - b) <= 1e-12 * Math.max(1, Math.abs(a), Math.abs(b)) ? 0 : Math.sign(b - a);
}
export const predictions = ['减小', '不变', '增大'];

export function notebook() {
  const lines = ['# 天线与电波传播 · 探究笔记', ''];
  for (const q of inquiries.values()) {
    const r = readEntry(q.id);
    if (r.prediction === undefined && !r.measurement && !r.note?.trim() && r.position === undefined)
      continue;
    lines.push(
      '## ' + q.id + '　' + q.question,
      '',
      q.intuition,
      '',
      '$$',
      relations[q.id].start,
      '$$',
      '',
      '$$',
      relations[q.id].bridge,
      '$$',
      '',
      '$$',
      q.tex,
      '$$',
      '',
      q.argument,
      '',
    );
    if (r.prediction !== undefined)
      lines.push(
        '从 ' +
          q.reference +
          ' 到 ' +
          q.trial +
          '，我的预测为「' +
          predictions[r.prediction + 1] +
          '」，模型结果为「' +
          predictions[direction(q) + 1] +
          '」。',
        '',
      );
    const x = r.position ?? q.reference;
    lines.push(
      '中间量　' + relations[q.id].label + ' = ' + fmt(relations[q.id].mid(x)),
      '',
      relations[q.id].check,
      '',
      '模型读数　' + q.input + ' = ' + fmt(x) + '，' + q.output + ' = ' + fmt(q.evaluate(x)),
      '',
    );
    const extra = openingSummary(q.id, x);
    if (extra) lines.push(extra, '');
    const plate = byLesson.get(q.id);
    if (plate && r.mode !== undefined && plate.modes[r.mode]) {
      lines.push(
        '图版观测　' +
          plate.modes[r.mode] +
          '　' +
          plate
            .read(x, r.mode)
            .map((pair) => pair.join(' '))
            .join('，'),
        '',
        plate.caption,
        '',
      );
    }
    if (r.measurement) {
      const m = r.measurement;
      lines.push(
        '对照记录　' +
          q.input +
          ' = ' +
          fmt(m.x) +
          '，' +
          q.output +
          ' = ' +
          fmt(m.value) +
          '，与模型之差为 ' +
          fmt(m.value - q.evaluate(m.x)),
        '',
      );
    }
    lines.push('**' + q.reflection + '**', '', r.note?.trim() || '（待补充）', '');
  }
  return lines.join('\n');
}
