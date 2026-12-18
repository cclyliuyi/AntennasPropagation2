import { test } from 'node:test';
import assert from 'node:assert/strict';
import { designPatch } from './tlmodel.ts';
import {
  cavityBroadside, cavityFarFieldRaw, cavityFootprint, cavityPatternCuts, cavityWallCurrents, listCavityModes,
} from './cavity.ts';

const { WMm:W, LMm:L, LeMm:Le } = designPatch(2.45e9,4.4,1.6);
const walls = ['x0','xL','yPos','yNeg'] as const;
const all = new Set(walls);

test('S2 每条边的场贡献与其直接积分吻合，四边任意组合满足矢量叠加', () => {
  const modes = listCavityModes(W,L,4.4,1.6);
  assert.equal(modes.length,8);
  for (const { m,n,fCorrGhz } of modes) {
    const samples = cavityWallCurrents(m,n,W,Le);
    const sums = cavityBroadside(samples,W);
    for (let bits=0;bits<16;bits++) {
      const set = new Set(walls.filter((_,i)=>bits & (1 << i)));
      const result = sums.selected(set);
      const raw = cavityFarFieldRaw(samples,0,0,299.792458/fCorrGhz,set);
      assert.ok(Math.abs(result.x + raw.eThetaRe / (2*W)) < 1e-10);
      assert.ok(Math.abs(result.y + raw.ePhiRe / (2*W)) < 1e-10);
      assert.ok(Math.abs(result.mag - raw.mag / (2*W)) < 1e-10);
    }
  }
});

test('S2 同板场幅参考不随开关变化。TM10 侧壁半边相消，TM20 两端相消', () => {
  const sums = cavityBroadside(cavityWallCurrents(1,0,W,Le),W);
  assert.equal(sums.selected(all).mag.toFixed(3),'2.000');
  assert.equal(sums.selected(new Set(['x0'])).mag.toFixed(3),'1.000');
  assert.equal(sums.selected(new Set(['yPos'])).mag,0);
  assert.ok(Math.abs(sums.topRight+sums.topLeft) < 1e-12 && sums.topLeft < -.25);
  const tm20 = cavityBroadside(cavityWallCurrents(2,0,W,Le),W);
  assert.equal(tm20.selected(all).mag,0);
  assert.equal(tm20.byWall.x0,-tm20.byWall.xL);
  const reference = cavityPatternCuts(1,0,W,L,4.4,1.6);
  const left = cavityPatternCuts(1,0,W,L,4.4,1.6,new Set(['x0']),181,reference.maxMag);
  assert.ok(Math.abs(left.ePlaneLin[90]-.5) < 1e-12);
});

test('S2 方片两轴使用相同的边缘延伸。交换模式后频率相同，两个主切面互换', () => {
  const { WeMm, LeMm } = cavityFootprint(L,L,4.4,1.6);
  assert.equal(WeMm,LeMm);
  const a = cavityPatternCuts(1,0,L,L,4.4,1.6);
  const b = cavityPatternCuts(0,1,L,L,4.4,1.6);
  assert.equal(a.fCorrGhz,b.fCorrGhz);
  for (const [i,v] of a.ePlaneLin.entries()) assert.ok(Math.abs(v-b.hPlaneLin[i])<1e-10);
  const c = cavityPatternCuts(2,2,W,L,4.4,1.6);
  assert.ok(Math.max(...c.diagonalLin) > .9);
});
