import { metricsActivitySections } from './ch03Outline.ts';
import { radiationActivitySections } from './ch02Outline.ts';

// Canonical reading order. The original activity IDs are persisted in local notebooks
// and must not be renumbered when an experiment moves to a different section.
export const introSections = [
  ['1.0', '无处不在的天线', 'scale', 3],
  ['1.1', '一条语音怎样送到天线上', 'scale', 4],
  ['1.2', '导线断开了，电流从哪里来', 'scale', 5],
  ['1.3', '从熟悉的电磁波回到波源', 'scale', 6],
  ['1.4', '电子改变速度，远处怎样知道', 'escape', 8],
  ['1.5', '电子来回振荡，什么时候辐射最强', 'escape', 7],
  ['1.6', '馈线和天线，差别在哪里', 'escape', 5],
  ['1.7', '为什么有的天线长，有的天线短', 'ledger', 6],
  ['1.8', '电波到达以后，接收机得到了什么', 'ledger', 5],
  ['1.9', '回到最初的那条语音', 'ledger', 4],
] as const;

const activitySections: Record<string, string> = {
  ...radiationActivitySections,
  ...metricsActivitySections,
  '1.1': '1.7', // spectrum ruler
  '1.2': '1.6', // opening a balanced pair
  '1.3': '1.5', // charge direction
  '1.4': '1.3', // electromagnetic waves
  '1.5': '1.4', // optional field-zone analysis
  '1.6': '1.8', // energy budget
};

export function sectionForActivity(id: string) {
  return activitySections[id] ?? id;
}

export const introActivityTitles: Record<string, string> = {
  '1.1': '频率、波长与电尺寸',
  '1.6': '从发射端到接收端的能量传递',
  '1.7': '手表里能放下多长的天线',
  '1.8': '从太赫兹到太空太阳能输电',
  '1.9': '两支探针为什么都读零',
};
