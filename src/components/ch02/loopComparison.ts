import { evaluateSmallLoop, hertzRadiationResistance } from '../../kernel/radiation/index.ts';

export const maxLoopRadius = 0.1 / (2 * Math.PI); // a/λ when each turn has circumference λ/10
const target = hertzRadiationResistance(0.1, 'uniform');

export function compareLoop(radius: number, turns: number, relativeCurrent = 1) {
  const loop = evaluateSmallLoop(radius, turns);
  const single = evaluateSmallLoop(radius, 1);
  return {
    ...loop,
    // The reference loop always has the same radius as the selected loop and a fixed 1 A peak current.
    momentRatio: turns * relativeCurrent * loop.areaOverLambda2 / single.areaOverLambda2,
    powerRatio: (loop.rrOhm / single.rrOhm) * relativeCurrent ** 2,
    radiatedW: 0.5 * loop.rrOhm * relativeCurrent ** 2,
    resistanceRatio: loop.rrOhm / single.rrOhm,
  };
}

export function gradeLoop(radius: number, turns: number) {
  if (!Number.isFinite(radius) || radius <= 0 || !Number.isSafeInteger(turns) || turns < 1)
    return { score: 0, msg: '半径应大于零，匝数应为正整数。' };
  if (radius > 0.05)
    return { score: 0, msg: '直径超过外壳允许的 0.1λ。缩小半径后还要检查每匝周长。' };

  const loop = evaluateSmallLoop(radius, turns);
  if (!loop.approxValid)
    return { score: 0, msg: `直径虽能放下，每匝周长约 ${loop.circumferenceLambda.toFixed(5)}λ，超过 A6 的 0.1λ 上限。${loop.rrOhm.toFixed(2)} Ω 只能作外推对照。试用周长上限再选匝数。` };

  // At C = λ/10 and N = 20 the loop and the reference element are equal analytically.
  const minTurns = Math.ceil(Math.sqrt(target / evaluateSmallLoop(maxLoopRadius, 1).rrOhm) - 1e-12);
  if (loop.rrOhm < target * (1 - 1e-12))
    return { score: 0, msg: `辐射电阻 ${loop.rrOhm.toPrecision(6)} Ω 低于目标 ${target.toPrecision(6)} Ω。半径取周长上限时别先舍入，再试着增加匝数。` };
  const score = turns === minTurns ? 100 : turns === minTurns + 1 ? 85 : 70;
  return {
    score,
    msg: `模型内达标（${score} 分）。${turns} 匝约 ${loop.rrOhm.toFixed(4)} Ω。每匝周长取 0.1λ 时单匝约 ${evaluateSmallLoop(maxLoopRadius, 1).rrOhm.toFixed(5)} Ω，按匝数平方放大，至少要 ${minTurns} 匝。实物还需验证各匝电流、损耗与自谐振。`,
  };
}
