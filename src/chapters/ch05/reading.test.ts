import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripField, stripWidth } from './aperture.ts';
import { beamAmplitude, gratingReading, phaseTurns } from '../../components/lesson/grating.ts';

const chapter = readFileSync('public/ch05/index.html', 'utf8');

describe('第五章正文、实验与详细推导', () => {
  it('保留原有的 17 个实验位置与全部推导，逐一匹配所在小节', () => {
    const sections = Array.from(chapter.matchAll(/<section\b[^>]+data-n="5\.(\d+)"[\s\S]*?<\/section>/g));
    const labs = ['', 'S1 S9', 'S2', 'S3', 'S4', 'S5', 'S4 SA S5', 'S5', 'S6', 'S7 S5', 'S8', 'S5', 'S5', 'S10', ''];
    const ids = ['', 'D1', 'D2', 'D3 D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D11', 'D12', '', 'D13', ''];
    assert.equal(sections.length, labs.length);
    for (const [i, [html, num]] of sections.entries()) {
      assert.equal(Number(num), i);
      const attributes = (attr: string) => [...html.matchAll(new RegExp('data-' + attr + '="([^"]+)"', 'g'))].map(m => m[1]).join(' ');
      assert.equal(attributes('sb'), labs[i]);
      assert.equal(attributes('deriv'), ids[i]);
      assert.equal(attributes('array-proof'), ids[i]);
      for (const m of html.matchAll(/data-opts='([^']+)'/g)) assert.doesNotThrow(() => JSON.parse(m[1]));
    }
    for (const anchor of ['ch05-hero3d-root','ch05-antenna-gallery-root','ch05-unified-method-root','ch05-unified-kg-root','ch05-unified-srs-root']) {
      assert.equal(chapter.split('id="' + anchor + '"').length, 2);
    }
  });

  it('5.6 触边前有很高的场但没有等高峰，进入后两列复数样本逐项重合', () => {
    const before = gratingReading(30, .66);
    assert.equal(before.copies.length, 0);
    assert.ok(Math.abs(beamAmplitude(-1, before.main, .66) - .977) < .001);
    const touch = gratingReading(30, 2/3);
    assert.ok(touch.touches && touch.copies[0].edge);
    const after = gratingReading(30, .68);
    assert.ok(Math.abs(after.copies[0].angle + 76.07) < .01);
    for (let n = 0; n < 12; n++) {
      const delta = phaseTurns(n, after.main, .68) - phaseTurns(n, after.left, .68);
      assert.ok(Math.abs(delta) < 1e-10);
    }
    assert.equal(gratingReading(60,.54).copies.length,1);
    assert.equal(gratingReading(60,.5).copies.length,0);
  });

  it('5.14 固定口径的离散求和收敛到 sinc，端射副本与半功率点分开检查', () => {
    let last = 180;
    for (const n of [4,8,16,32,64]) {
      assert.equal(stripField(0,n),1);
      assert.ok(stripField(.25,n) < 1e-12);
      const width = stripWidth(n);
      assert.ok(width < last && width > stripWidth());
      assert.ok(Math.abs(stripField(Math.sin(width * Math.PI / 360),n)**2 - .5) < 1e-10);
      last = width;
    }
    assert.equal(stripField(-1,4),1);
    assert.ok(stripField(-1,8) < 1e-12 && last - stripWidth() < .002);
  });
});
