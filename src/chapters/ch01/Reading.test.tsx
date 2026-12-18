import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { CH01_SECTIONS } from '../../data/ch01Data.ts';
import { Introduction } from './Introduction.tsx';
import { ScaleLesson, WireLesson } from './Wire.tsx';
import { WaveLesson, DistanceLesson, EnergyLesson } from './Fields.tsx';
import { SignalLesson, ContinuityLesson, PlaneWaveLesson } from './Foundations.tsx';
import { AccelerationLesson, OscillationLesson } from './Radiation.tsx';
import { ReceptionLesson, ReviewLesson, ReceivingProbe } from './Reception.tsx';
import { BOOK_CHAPTERS, BOOK_SEARCH_INDEX } from '../../data/bookCatalog.ts';
import { sectionForActivity } from '../../data/ch01Outline.ts';
import { DesignLesson, FrontierLesson } from './Practice.tsx';
import type { LessonSlots } from './Reading.tsx';

const slots: LessonSlots = {
  opening: <div data-slot="opening" />,
  lab: <div data-slot="lab" />,
  checks: <div data-slot="checks" />,
  extras: <div data-slot="extras" />,
};

test('The introduction carries the 3D frequency into a question for every section in book order', () => {
  const html = renderToStaticMarkup(<Introduction frequency={1e9} />);
  const [intro, contents] = html.split('<nav');
  assert.match(intro, /1 GHz.*7\.495 cm/s);
  const entries = Array.from(contents.matchAll(/<button\b[^>]*>(.*?)<\/button>/gs), m => m[1]);
  assert.equal(entries.length, 9);
  entries.forEach((entry, i) => {
    const { num, title } = CH01_SECTIONS[i + 1];
    assert.ok(entry.includes(num) && entry.includes(title), num);
    assert.match(entry, /<small>[^<]+？<\/small>/, num);
  });
});

const lessons = [
  [SignalLesson, /电流/],
  [ContinuityLesson, /位移电流/],
  [PlaneWaveLesson, /麦克斯韦/],
  [AccelerationLesson, /匀速.*辐射/],
  [OscillationLesson, /加速度.*投影/],
  [WireLesson, /相消|抵消/],
  [ScaleLesson, /电尺寸/],
  [ReceptionLesson, /电压反相/],
  [ReviewLesson, /方向.*反射/],
] as const;

test('Catalogue and search point to the new sections, even for pre-existing notebook records', () => {
  assert.deepEqual(BOOK_CHAPTERS[0].sections, CH01_SECTIONS.map(({num,title})=>({num,title})));
  for (const [activity, section] of [['1.1','1.7'],['1.2','1.6'],['1.3','1.5'],['1.4','1.3'],['1.5','1.4'],['1.6','1.8']]) {
    assert.equal(sectionForActivity(activity), section);
    assert.equal(BOOK_SEARCH_INDEX.find(x => x.id === 'inquiry-' + activity)?.section, section);
  }
  assert.equal(sectionForActivity('11.1'), '11.1');
});

test('The receiving experiment starts aligned. The advanced examples remain available separately', () => {
  assert.match(renderToStaticMarkup(<ReceivingProbe/>), /100\.0%.*100\.0%/s);
  for (const [Lesson, result] of [[WaveLesson, /波节.*波腹/], [DistanceLesson,/0\.159/], [EnergyLesson,/157/],
    [DesignLesson, /10\.71/], [FrontierLesson, /48°.*96°/]] as const) {
    const html = renderToStaticMarkup(<Lesson {...slots}/>);
    assert.match(html.replace(/<[^>]+>/g, ''), result);
    assert.doesNotMatch(html, /katex-error|NaN|Infinity/);
  }
});

for (const [i, [Lesson, conclusion]] of lessons.entries()) {
  const { num, title } = CH01_SECTIONS[i + 1];
  test(num + ' teaches the result without input and keeps activities in reading order', () => {
    const html = renderToStaticMarkup(<Lesson {...slots} value={i === 6 ? 500 : 180} setValue={() => {}} />);
    // Ignore optional answers and closed supplements when looking for the explanation.
    const visible = html.replace(/<details\b[^>]*>.*?<\/details>|<fieldset\b[^>]*>.*?<\/fieldset>/gs, '');
    assert.ok(visible.includes(title), num);
    assert.ok(visible.includes('class="katex"'), num + ' missing formulas');
    assert.deepEqual(html.match(/(?:katex-error|NaN|Infinity).{0,220}/g), null, num);
    const order = ['ch1-head', 'ch1-goal', 'data-slot="checks"', 'data-slot="extras"'];
    assert.ok(html.includes('data-slot="lab"') && html.includes('data-slot="opening"'), num);
    let previous = -1;
    for (const marker of order) {
      const index = visible.indexOf(marker);
      assert.ok(index > previous, num + ' missing or misplaced ' + marker);
      previous = index;
    }
    const prose = visible.slice(visible.indexOf('ch1-goal'), visible.indexOf('data-slot="checks"'));
    assert.ok(conclusion.test(prose.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ')), num + ' missing explanation');
    const next = CH01_SECTIONS[i + 2];
    if (next) {
      const bridge = visible.indexOf('ch1-bridge');
      assert.ok(bridge > previous && visible.slice(bridge).includes(next.title), num);
    }
  });
}

test('The live ruler and projection read their supplied settings independently of the worked examples', () => {
  const ruler = renderToStaticMarkup(<ScaleLesson {...slots} value={1000} setValue={() => {}} />);
  const output = ruler.match(/<output\b[^>]*>(.*?)<\/output>/s)?.[1] ?? '';
  assert.match(output, /1\.00 ns.*29\.98 cm.*0\.50 λ/s);
  const wire = renderToStaticMarkup(<WireLesson {...slots} value={90} setValue={() => {}} />);
  const projection = wire.match(/<figure class="ch1-projection">(.*?)<\/figure>/s)?.[1] ?? '';
  assert.match(projection, /45°.*0\.707.*50\.0%.*54\.8%/s);
});
