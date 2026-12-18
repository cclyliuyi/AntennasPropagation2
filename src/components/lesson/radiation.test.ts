import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reflectionSign, waveSample, chargeSample, accelerationProjection, mirrorPhasors, openingPositions, openingSummary } from './radiation.ts';
import { inquiries } from '../../data/inquiries.ts';
import { mirrorWave } from '../../kernel/mirrorWave.ts';
import { dipoleReading } from '../../kernel/dipolePlate.ts';

const near = (x: number, y: number) => assert.ok(Math.abs(x - y) < 1e-10, x + ' vs ' + y);

test('Opening values use the inquiry grid or the exact equal-amplitude station at kr=1', () => {
  for (const [id, x] of Object.entries(openingPositions)) {
    const q = inquiries.get(id)!;
    assert.ok(x >= q.min && x <= q.max);
    if (id === '2.2') {
      // Rounding this preset to the workbook's 0.01 λ grid breaks exact cancellation.
      near(2 * Math.PI * x, 1);
      near(q.evaluate(x), 1);
      assert.match(openingSummary(id, x), /合成相量的模为 1\.000，相位为 -90\.0°/);
    } else {
      near((x - q.min) / q.step, Math.round((x - q.min) / q.step));
    }
  }
  const right = dipoleReading(90);
  near(100 * right.normal, inquiries.get('1.2')!.evaluate(90));
  assert.equal((100 * right.total).toFixed(1), '54.8');
});

test('Projected acceleration is transverse and its squared length gives the angular intensity', () => {
  for (let angle = 0; angle <= 180; angle++) {
    const { u, v, horizontal, vertical } = accelerationProjection(angle);
    near(horizontal * u + vertical * v, 0);
    near(100 * (horizontal ** 2 + vertical ** 2), inquiries.get('1.3')!.evaluate(angle));
  }
});

test('Incident and reflected arrows reproduce both readings in the Hertz experiment', () => {
  for (let i = 0; i <= 100; i++) {
    const x = i / 100;
    for (const magnetic of [false, true]) {
      const [a, b, sum] = mirrorPhasors(x, magnetic);
      near(a[0] + b[0], sum[0]);
      near(a[1] + b[1], sum[1]);
      near(Math.hypot(...sum), mirrorWave(x, true)[magnetic ? 'h' : 'e']);
      if (magnetic) near(Math.hypot(...sum), inquiries.get('1.4')!.evaluate(x));
    }
  }
});

test('Notes retain the original readings, include new experiments and ignore unknown sections', () => {
  assert.match(openingSummary('1.2', 90), /50\.0%.*54\.8%/);
  assert.match(openingSummary('1.4', .5), /0\.00 倍.*2\.00 倍/);
  assert.match(openingSummary('3.3', 45), /45°.*62\.5%/);
  assert.equal(openingSummary('unknown', 45), '');
});

test('Taking away the plate removes only the reflected wave at every probe position', () => {
  for (let i = 0; i <= 100; i++) {
    const x = i / 100;
    for (const magnetic of [true, false]) {
      const [a, b, sum] = mirrorPhasors(x, magnetic, 'open');
      near(Math.hypot(...b), 0);
      near(Math.hypot(...sum), mirrorWave(x, false)[magnetic ? 'h' : 'e']);
      near(a[0], sum[0]);
      near(a[1], sum[1]);
    }
  }
});

test('Electron acceleration is opposite displacement and decomposes into two orthogonal components',()=>{
  for(const angle of [0,13,30,90,135,150,180])for(const time of [0,.18,.25,.5,.76]){
    const s=chargeSample(angle,time);
    near(s.a,-s.displacement);
    near(s.parallelX+s.transverseX,0);
    near(s.parallelY+s.transverseY,s.a);
    near(s.parallelX*s.transverseX+s.parallelY*s.transverseY,0);
    near(Math.hypot(s.transverseX,s.transverseY),Math.abs(s.a*Math.sin(angle*Math.PI/180)));
  }
});
test('A returning wave cannot precede the trip to the plate and back',()=>{
  near(waveSample(.25,.6,-1).incident,0);
  near(waveSample(.25,1,-1).incident,1);
  near(waveSample(.25,1.2,-1).reflected,0);
  near(waveSample(.25,1.5,-1).reflected,-1);
});
test('Changing the reflection phase swaps the two standing waves, with the right field at the boundary',()=>{
  for(const boundary of ['metal','inPhase','open'] as const)for(const magnetic of [false,true]){
    const sign=reflectionSign(boundary,magnetic);
    for(let i=0;i<=100;i++){
      const x=i/100;
      const {e,h}=mirrorWave(x,boundary!=='open');
      const expected=(boundary==='inPhase')!==magnetic?h:e;
      const sum=mirrorPhasors(x,magnetic,boundary)[2];
      near(Math.hypot(...sum),expected);
      near(waveSample(x,2.25,sign).sum,sum[0]);
      near(waveSample(x,2,sign).sum,sum[1]);
    }
  }
  near(waveSample(0,1.25,reflectionSign('metal',false)).sum,0);
  near(waveSample(0,1.25,reflectionSign('inPhase',false)).sum,2);
});

test('A side reference, an axial null and a standing-wave null have distinct causes', () => {
  near(openingPositions['1.3'], 90);
  for (const t of [0, .125, .25, .5]) {
    const side = chargeSample(90, t);
    near(side.transverseY, side.a);
    near(chargeSample(30, t).a, side.a);
    near(chargeSample(0, t).transverseY, 0);
  }
  for (const [boundary, E, H] of [['metal',0,2], ['open',1,1], ['inPhase',2,0]] as const) {
    near(Math.hypot(...mirrorPhasors(.5, false, boundary)[2]), E);
    near(Math.hypot(...mirrorPhasors(.5, true, boundary)[2]), H);
  }
});
