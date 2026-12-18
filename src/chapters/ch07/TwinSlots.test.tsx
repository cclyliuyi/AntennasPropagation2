import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { slotEdges, slotProbe, TwinSlots } from './TwinSlots.tsx';
import { designPatch } from '../../kernel/patch/tlmodel.ts';
import { cavityWallCurrents, cavityFarFieldRaw } from '../../kernel/patch/cavity.ts';

const board = { ...designPatch(2.45e9, 4.4, 1.6), fGhz:2.45 };

test('7.2 预测前只显示电场。一个周期内电场和外法向分别反号，磁流与 S2 的两端电流一致', () => {
  const start = renderToStaticMarkup(<TwinSlots {...board}/>);
  assert.match(start, /我猜会相加/);
  assert.match(start, /我猜会抵消/);
  assert.doesNotMatch(start, /同相到达|磁流|法向/);
  const reference = cavityWallCurrents(1, 0, board.WMm, board.LeMm, 1);
  for (const phase of [0, 30, 90, 180, 270, 301]) {
    const { ends:[left,right], field } = slotEdges(board, phase, false);
    assert.equal(left.nx, -right.nx);
    assert.ok(left.ez === -right.ez);
    assert.equal(left.my, right.my);
    assert.equal(field(.5), 0);
    assert.ok(Math.abs(left.my - reference[0].my * Math.cos(phase*Math.PI/180)) < 1e-12);
    assert.ok(Math.abs(right.my - reference[1].my * Math.cos(phase*Math.PI/180)) < 1e-12);
  }
  assert.equal(slotEdges(board,0,false).ends[0].my,-2);
  assert.equal(slotEdges(board,180,false).ends[1].my,2);
  assert.equal(slotEdges(board,0,true).ends[1].my,2);
});

test('7.2 远场的幅相沿用双缝和腔模。正上方同相合成为 2，误用同向法向得到 0', () => {
  assert.equal(slotProbe(board,0,false).field,2);
  assert.equal(slotProbe(board,0,true).field,0);
  assert.ok(Math.abs(slotProbe(board,60,false).power - .611) < .001);
  const samples = cavityWallCurrents(1,0,board.WMm,board.LeMm);
  for (const theta of [-90,-60,0,30,90]) {
    const same = slotProbe(board,theta,false);
    const opposed = slotProbe(board,theta,true);
    assert.ok(Math.abs(same.power + opposed.power - 1) < 1e-12);
    assert.ok(same.lead === -slotProbe(board,-theta,false).lead);
    const raw = cavityFarFieldRaw(samples,Math.abs(theta)*Math.PI/180,theta<0 ? Math.PI : 0,same.lambda);
    assert.ok(Math.abs(same.field - raw.mag / (2*board.WMm)) < 1e-12);
  }
  assert.equal(slotProbe({...board,fGhz:4.9},60,false).lead,2*slotProbe(board,60,false).lead);
  assert.equal(slotProbe({...board,LMm:30},60,false).LeMm,30+2*board.dLMm);
});
