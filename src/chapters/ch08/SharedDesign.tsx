import { useMemo, useState } from 'react';
import {decodeDesign, describe, encodeDesign, names, storeKey, type Design, type Lab, type LabValues} from './design.ts';
import {scrollToChapterTarget} from '../scrollToChapterTarget.ts';

function initial():Design {
  try {return decodeDesign(localStorage.getItem(storeKey))} catch {return {}}
}
export function useDesign() {
  const [saved,setSaved]=useState(initial);
  const [prev,setPrev]=useState<Design>({});
  const [temporary,warn]=useState(false);
  const captions=useMemo(()=>describe(saved),[saved]);
  function adopt(update:Design) {
    const next={...saved,...update};
    const undo={...prev};
    for(const k of Object.keys(update) as Lab[]) if(saved[k]&&encodeDesign({[k]:saved[k]})!==encodeDesign({[k]:update[k]})) Object.assign(undo,{[k]:saved[k]});
    setPrev(undo);
    setSaved(next);
    try {localStorage.setItem(storeKey,encodeDesign(next));warn(false)} catch {warn(true)}
  }
  return {saved,prev,captions,temporary,adopt};
}
export type DesignBook=ReturnType<typeof useDesign>;
export function useTrial<K extends Lab>(book:DesignBook,id:K,afterLoad?:(p:LabValues[K])=>void) {
  const [preset,send]=useState<LabValues[K]|undefined>(()=>book.saved[id] ??
    (id==='S7' && book.saved.gain ? {dutMag:book.saved.gain.dutMag} as LabValues[K]:undefined));
  const [live,snap]=useState<LabValues[K]>();
  const old=book.saved[id], previous=book.prev[id];
  const equal=old&&encodeDesign({[id]:old})===encodeDesign({[id]:live});
  function load(value:LabValues[K]){
    send({...value});
    afterLoad?.(value);
  }
  const label=names[id];
  // Keep dynamic captions out of the surrounding prose parser. A changing
  // math token must never change the sibling lab’s React key and reset it.
  const bar=<div data-no-math="true" className="wide e8-save" data-record={id}>
    <div><b>{label}</b>　<span aria-live="polite">{book.temporary?'本次仅在当前页保留':equal?'已采用，8.8 可复核':old?'试调中，已采用的记录未变':'这次试验还未记入本章设计'}</span>
      {old&&!equal&&<small>已存　{book.captions[id]}</small>}</div>
    <div className="e8-row">
      <button type="button" disabled={!live||!!equal} onClick={()=>live&&book.adopt({[id]:live})}>{id==='plan'?'保存验证计划':'采用这次设计'}</button>
      {old&&!equal&&<button type="button" onClick={()=>load(old)}>恢复已采用值</button>}
      {previous&&<button type="button" onClick={()=>{book.adopt({[id]:previous});load(previous)}}>换回上一版</button>}
      {id!=='plan'&&<button type="button" onClick={()=>scrollToChapterTarget('sb-workshop')}>去 8.8 复核</button>}
    </div>
  </div>;
  return {preset,send,live,snap,bar};
}

const decisions = {
  second: ['只要求第二路贡献至少 1 bit/s/Hz。总信噪比 20 dB，下面哪一档够用？', [
    ['0°，总容量已经很大','两个端口都只读到和。第二奇异值为 0，总容量全部来自第一路。'],
    ['5°，方程已可逆','第二奇异值约为 0.0309。噪声仍淹没了差异，第二路只贡献约 0.067 bit/s/Hz。'],
    ['180°，一路读和，一路读差','对。两个奇异值相等，按 S1 的归一化各为 1。每路都约有 5.672 bit/s/Hz。']]],
  proof: ['复测后增益差为 0.20 dB，差值的扩展不确定度已降到 0.08 dB。可以签哪一项？', [
    ['增益确有提高，两路也能分开','差值区间确实离开零。但把 8.1 的相位切到 0°，即使每一路接收更强，仍然只有一条独立方程。'],
    ['能分辨增益提高，两路仍待核验','对。差值区间从 0.12 到 0.28 dB。复核两路还要用导频测出信道，再用噪声判断第二模态。'],
    ['增益变化也无法分辨','0.08 dB 已经是差值的扩展不确定度。用 0.20 减去 0.08，区间下限仍为正。']]],
  training: ['干扰更强了，沿用刚才达标的步长，训练却开始发散。先改什么？', [
    ['把步长加倍','先看协方差矩阵的最大特征值。它变大时，允许的步长上界反而变小。'],
    ['减小步长再看末段均值','对。先恢复稳定，再看 1000 步内能否收敛。步长过小也会错过这段训练时间。']]],
  grid: ['网格取 λ/32，S = 0.5。路径从 20λ 加长到 40λ，累计误差仍能小于 10° 吗？', [
    ['能，网格没变','网格只决定每个波长积累多少误差。路径上的波长数又增加了一倍。'],
    ['需要加密','对。相同的一维均匀网格上，约 8.71° 变成 17.42°。加密后还要复查时间步和边界条件。']]],
  scan: ['探头保存了复电场，步长已是 λ/3。边缘角度的误差仍大，怀疑是扫描面截断。先做哪次复测？', [
    ['步长不变，向外多扫几行','对。保持探头和距离不变，逐次扩大扫描面。边缘角度的结果趋于稳定，才有理由把变化归到截断。'],
    ['只把步长减半','加密能检验采样混叠，却没有补到原扫描面以外的场。']]],
  blind: ['看过测试角的真值后，反复调正则化直到预测吻合。这个角度还能证明外推可靠吗？', [
    ['不能，另留一组角度','对。它已参与选参数。冻结模型，用未见过的角度复核幅度和相位，注明可用角域。'],
    ['能，误差已经很小','小误差只说明这一点被调准了。想判断新方向，还需要未参与选参数的实测值。']]],
  gain: ['只有 AB 的读数增加 2 dB，AC 和 BC 不动。求得的 C 天线增益改变多少？', [
    ['保持不变','AC、BC 固定的是两个增益之和。A、B 的解一起改变，C 也得跟着变。'],
    ['下降 1 dB','对。把 AC 和 BC 的分贝式相加再减 AB，左边只剩两倍的 C 增益。A、B 各升 1 dB。'],
    ['增加 1 dB','AB 那一项要减掉。若 C 升高，为保持 AC、BC 不变，AB 反而会减小。']]],
  reference: ['重接电缆后回波损耗看起来更好。如何区分天线变化与校准漂移？', [
    ['先在原参考面复测已知件','对。独立核查件也偏移时，保持新姿态重做校准。随后再接天线复测。'],
    ['直接更新增益报告','回波损耗只约束失配修正。电缆姿态改变后，原校准可能已失效。']]],
  elevator: ['换一部手机。两端口反射都低于 −15 dB，三维 ECC 只有 0.04。走进电梯后，第二路仍很慢。下一步测什么？', [
    ['再把匹配调好 3 dB','反射变小能减少失配损失，仍不知道两个输入在接收端能否区分。试着分别发 A 和 B。'],
    ['测两组导频响应和噪声','对。分别发 A 和 B，得到 H 的两列。对比进出电梯前第二奇异值和噪声，才知道弱模态变小了，还是噪声变大了。'],
    ['只在暗室重测一次 ECC','暗室能复核天线在指定来波分布下的相关性。电梯里的传播条件变了，去现场测一遍两列响应。']]],
} as const;

export function TransferQuestion({ topic='elevator' }: { topic?: keyof typeof decisions }){
  const [choice,pick]=useState<number>();
  const [question, options]=decisions[topic];
  return <div className="e8-action" role="group" aria-label={question} data-no-math="true">
    <strong>{question}</strong>
    <div className="e8-row">{options.map(([label],i)=>
      <button type="button" key={label} aria-pressed={choice===i} onClick={()=>pick(i)}>{label}</button>)}</div>
    <output aria-live="polite">{choice===undefined ? '' : options[choice][1]}</output>
  </div>;
}
