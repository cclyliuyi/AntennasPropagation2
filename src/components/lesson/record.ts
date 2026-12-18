import { sectionForActivity } from '../../data/ch01Outline.ts';
import { compareReadings } from './readingTable.ts';
import { gratingPresets } from './grating.ts';
import { BOOK_CHAPTERS } from '../../data/bookCatalog.ts';
import { studies } from './discovery/registry.ts';
import { openingPositions, openingSummary } from './radiation.ts';
import { readObservation, type Observation } from './observation.ts';
import { relations } from '../proof/relations.ts';
import { byLesson } from '../field/stories.ts';
import { inquiries, type Inquiry } from '../../data/inquiries.ts';
import { transferCases } from './transferCases.ts';

export interface Reading {
  position: number;
  observation?: Observation;
}

export interface Entry {
  observation?: Observation;
  comparison?: Reading;
  prediction?: number;
  transferPrediction?: number;
  position?: number;
  mode?: number;
  measurement?: { x: number; value: number };
  note?: string;
}
const cache = new Map<string, Entry>();
const key = (id: string) => 'ap.inquiry.v1.' + id;

// Only save model inputs. Recompute the description from those inputs so the
// notebook, the on-screen comparison and a copied prompt cannot diverge.
export function parseReading(id: string, raw: unknown): Reading | undefined {
  if ((!Object.hasOwn(openingPositions, id) && !studies.has(id)) || !raw || typeof raw !== 'object') return;
  const state = raw as Record<string, unknown>;
  const q = inquiries.get(id);
  const position = state.position;
  if (!q || typeof position !== 'number' || !Number.isFinite(position) || position < q.min || position > q.max) return;
  const observation = readObservation(id, state.observation);
  if (state.observation !== undefined && !observation) return;
  return observation ? { position, observation } : { position };
}

export function readingLines(id: string, x: number, entry: Entry) {
  const now = openingSummary(id, x, entry.observation);
  if (!now) return [];
  const ref = entry.comparison;
  if (!ref) return ['图解读数　' + now];
  const { changed, views } = compareReadings(id, ref, { position: x, observation: entry.observation });
  return [
    '保留的读数　' + openingSummary(id, ref.position, ref.observation),
    '当前读数　' + now,
    changed.length ? '改变的条件　' + changed.join('、') : '这两次图解的物理条件相同。',
    ...(views.length ? ['查看方式的变化　' + views.join('、')] : []),
  ];
}

export function readEntry(id: string): Entry {
  const q = inquiries.get(id)!;
  const inRange = (x: number) => Number.isFinite(x) && x >= q.min && x <= q.max;
  if (cache.has(id)) return cache.get(id)!;
  try {
    const data = JSON.parse(localStorage.getItem(key(id)) || '{}');
    if (data && typeof data === 'object') {
      const entry: Entry = {};
      const observation = readObservation(id, data.observation);
      if (observation) entry.observation = observation;
      if ([-1, 0, 1].includes(data.prediction)) entry.prediction = data.prediction;
      if ([-1, 0, 1].includes(data.transferPrediction)) entry.transferPrediction = data.transferPrediction;
      if (Number.isInteger(data.mode) && byLesson.get(id)?.modes[data.mode]) entry.mode = data.mode;
      if (id === '5.6' && !observation && entry.mode !== undefined)
        entry.observation = { kind: 'grating', spacing: gratingPresets[entry.mode] };
      if (inRange(data.position)) entry.position = data.position;
      const comparison = parseReading(id, data.comparison);
      if (comparison) entry.comparison = comparison;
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
export function direction(model: Inquiry, from = model.reference, to = model.trial) {
  const a = model.evaluate(from),
    b = model.evaluate(to);
  return Math.abs(a - b) <= 1e-12 * Math.max(1, Math.abs(a), Math.abs(b)) ? 0 : Math.sign(b - a);
}
export const predictions = ['减小', '不变', '增大'];

const tableText=(value:string)=>value.replaceAll('|','\\|').replaceAll('\n',' ');

export function notebook() {
  const lines = ['# 天线与电波传播 · 探究笔记', ''];
  const activities = Array.from(inquiries.values()).sort((a, b) =>
    sectionForActivity(a.id).localeCompare(sectionForActivity(b.id), 'en', { numeric: true }));
  for (const q of activities) {
    const r = readEntry(q.id);
    if (r.prediction === undefined && r.transferPrediction === undefined && !r.measurement && !r.note?.trim() && r.position === undefined && !r.comparison)
      continue;
    const section = sectionForActivity(q.id);
    const title = BOOK_CHAPTERS[Number(q.id.split('.')[0])-1].sections.find(s=>s.num===section)?.title;
    lines.push(
      '## ' + section + '　' + (title ?? q.question),
      '',
      ...(title ? [q.question, ''] : []),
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
    const x = r.position ?? (q.id === '2.2' ? openingPositions[q.id] : q.reference);
    lines.push(
      '中间量　' + relations[q.id].label + ' = ' + fmt(relations[q.id].mid(x)),
      '',
      relations[q.id].check,
      '',
      '公式练习读数（按本节固定条件）　' + q.input + ' = ' + fmt(x) + '，' + q.output + ' = ' + fmt(q.evaluate(x)),
      '',
    );
    if (r.comparison) {
      const { conditions, result, key } = compareReadings(q.id, r.comparison, { position: x, observation: r.observation });
      lines.push('| 图解对照 | 保留的读数 | 当前读数 |', '|:--|--:|--:|');
      for (const row of [...conditions, ...result])
        lines.push('| ' + tableText(row.label) + ' | ' + tableText(row.before) + ' | ' +
          (row.changed ? '**' + tableText(row.after) + '**' : tableText(row.after)) + ' |');
      lines.push('', key, '');
    } else {
      for (const line of readingLines(q.id, x, r)) lines.push(line, '');
    }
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
    const { c, principle } = transferCases[q.id];
    lines.push('### ' + principle, '');
    if (r.transferPrediction !== undefined) {
      lines.push(
        '迁移检验　' + q.input + ' 从 ' + fmt(q.trial) + ' 变为 ' + fmt(c) +
          '，我的预测为「' + predictions[r.transferPrediction + 1] + '」，' + q.output +
          ' 从 ' + fmt(q.evaluate(q.trial)) + ' 变为 ' + fmt(q.evaluate(c)) + '。', '',
      );
    }
    lines.push('**' + q.reflection + '**', '', r.note?.trim() || '（待补充）', '');
  }
  return lines.join('\n');
}
