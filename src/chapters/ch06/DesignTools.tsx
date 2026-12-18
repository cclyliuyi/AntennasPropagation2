import { useMemo, useState } from 'react';
import { archLabels, canAdopt, designKey, evaluateDesign, isMirror, OFFICIAL_CASES, recoverDesign, type DesignSpec, type Portfolio } from './design.ts';

export type Destination = 'S2' | 'S3' | 'S4' | 'S5' | 'S6' | '6.W';
export type Keeper = {
  book: Portfolio;
  status: string;
  go: (target: Destination, plan: DesignSpec) => void;
  commit: (plan: DesignSpec, source: string, target?: Destination) => void;
};
export function usePortfolio(go: Keeper['go']): Keeper {
  const [book, update] = useState<Portfolio>(() => {
    try { return recoverDesign(localStorage.getItem(designKey)); } catch { return recoverDesign(null); }
  });
  const [status, write] = useState('');
  function commit(plan: DesignSpec, source: string, target?: Destination) {
    if (!canAdopt(plan)) { write('结构遮挡超出模型范围，请先调整构型。'); return; }
    const same = JSON.stringify(plan) === JSON.stringify(book.current);
    const next = {current:plan, previous:same ? book.previous : book.current, source};
    update(next);
    try {
      localStorage.setItem(designKey, JSON.stringify(next));
      write('已保存到本机');
    } catch { write('本机存储不可用，仅本次阅读有效'); }
    if (target) go(target, plan);
  }
  return { book, status, go, commit };
}

function details(s: DesignSpec) {
  return s.arch === 'horn' ? [s.guide, s.hornA.toFixed(1)+' × '+s.hornB.toFixed(1)+' mm', '长 '+s.hornP.toFixed(1)+' mm'] :
    ['F/D '+s.fOverD.toFixed(2), 'n '+s.feedN.toFixed(2), '遮挡 '+(s.blockRatio*100).toFixed(1)+'%', '面误差 '+s.epsMm.toFixed(2)+' mm'];
}
export const nameOf = (s: DesignSpec) => [s.caseId, archLabels[s.arch],
  s.arch === 'horn' ? s.guide : s.diameterM.toFixed(2)+' m', +s.freqGhz.toFixed(2)+' GHz'].join(' · ');

const labels: Record<Destination,string> = { S2:'6.2 对照口面', S3:'6.3 调整喇叭', S4:'6.4 配馈源', S6:'6.5 选结构', S5:'6.6 验公差', '6.W':'6.7 验收' };
export function PlanStrip({ keeper, here, compact = false }: { keeper: Keeper; here?: Destination; compact?: boolean }) {
  const { book:{current:s,previous,source}, go, commit, status } = keeper;
  const r = useMemo(() => evaluateDesign(s),[s]);
  const [hint, say] = useState('');
  const compatible = (id:Destination) => id === '6.W' || (s.arch === 'horn' ? id === 'S3' : isMirror(s) && id !== 'S3');
  return <div className="ap6-plan" data-no-math="true">
    <div className="ap6-flex">
      <div><small>我的设计　{source}　{status}</small><b>{nameOf(s)}　{r.finalGainDbi.toFixed(2)} dBi</b></div>
      <div className="ap6-actions">
        {here && compatible(here) && <button type="button" className="ap6-strong" onClick={()=>{
          go(here,s); say('已载入 '+nameOf(s));
        }}>载入我的设计</button>}
        {!here && <button type="button" onClick={()=>go('6.W',s)}>继续上次设计</button>}
        {s.caseId !== 'W1' && <button type="button" onClick={()=>commit(OFFICIAL_CASES.W1,'W1 起点',here !== 'S3' ? here : undefined)}>回到屋顶天线</button>}
      </div>
    </div>
    {here && !compatible(here) && <p>当前构型不能直接套用这台仪器。可先独立试验，或在 6.7 切换任务。</p>}
    <details>
      <summary>{compact ? '设计参数与上一次方案' : '查看参数、切换实验或恢复上一次设计'}</summary>
      <p>{details(s).join('　')}。{isMirror(s) && <>轴向、横向焦移分别为 {s.axialLambda.toFixed(2)} λ、{s.lateralLambda.toFixed(2)} λ。{s.arch === 'offset' ? '偏置净空比 '+s.offsetClearance.toFixed(2)+'。' : '副镜控制比 '+s.dsOverD.toFixed(2)+'。'}</>}</p>
      <p>投影面积 {areaText(r.area)}，有效面积 {areaText(r.effective)}。目标 {s.targetGainDbi.toFixed(1)} dBi，余量 {signed(r.marginDb)} dB。点“采用”后更新设计。未改动的反射面实验和验收会跟随更新，已改动的试算保留。点“载入”可替换试算。</p>
      <div className="ap6-actions">
        {(Object.keys(labels) as Destination[]).filter(id=>id!==here && compatible(id)).map(id=>
          <button type="button" key={id} onClick={()=>go(id,s)}>{labels[id]}</button>)}
      </div>
      {previous && <div className="ap6-undo">
        <span>上一次　{nameOf(previous)}　{evaluateDesign(previous).finalGainDbi.toFixed(2)} dBi</span>
        <button type="button" onClick={()=>commit(previous,'恢复上次方案',here && (here==='6.W'||(here==='S3' ? previous.arch==='horn':isMirror(previous)))?here:undefined)}>恢复上一次设计</button>
      </div>}
    </details>
    <span role="status" className="ap6-sr">{hint}</span>
  </div>;
}

export const areaText = (v:number) => v === 0 ? '0 m²' : v < .01 ? +(v*1e4).toPrecision(4)+' cm²' : +v.toPrecision(4)+' m²';
export const signed = (n:number) => (n > 0 ? '+' : '') + n.toFixed(2);

export function Adopt({ keeper, plan, section, next, children }: {
  keeper: Keeper; plan: DesignSpec; section:string; next?: Destination; children?: React.ReactNode;
}) {
  const result = useMemo(()=>evaluateDesign(plan),[plan]);
  const [last, saved] = useState<DesignSpec | null>(null);
  const unchanged = last && keeper.book.current === last && JSON.stringify(last) === JSON.stringify(plan);
  const take = (go?: Destination) => { keeper.commit(plan, section, go); saved(plan); };
  if (!canAdopt(plan)) return <p className="ap6-task">当前副镜遮挡直径超过主镜的 95%，不适合沿用这份预算。请回到 6.5 调整构型。</p>;
  return <div className="ap6-adopt"  data-no-math="true">
    <b>如采用这次试验　{nameOf(plan)}</b>
    <p>{children}</p>
    <p>合并全部损耗后，目标方向增益 <b>{result.finalGainDbi.toFixed(2)} dBi</b>，有效面积 {areaText(result.effective)}，距 {plan.targetGainDbi} dBi 的余量为 {signed(result.marginDb)} dB。</p>
    <div className="ap6-actions">
      {next && <button type="button" className="ap6-strong" onClick={()=>take(next)}>采用并去 {labels[next]} →</button>}
      <button type="button" onClick={()=>take()}>采用本次参数</button>
      {next && next!=='6.W' && <button type="button" onClick={()=>take('6.W')}>采用并去 6.7 验收</button>}
      <span role="status">{unchanged ? keeper.status : ''}</span>
    </div>
  </div>;
}

export function Results({ plan, reference }: {plan:DesignSpec; reference?:DesignSpec}) {
  const r = useMemo(()=>evaluateDesign(plan),[plan]);
  const prior = useMemo(()=>reference && evaluateDesign(reference),[reference]);
  const within = r.reqEta <= 1;
  const horn = plan.arch === 'horn';
  const verdict = !canAdopt(plan) ? '遮挡超出模型范围，请调整构型' : !within ? '面积不够' : r.marginDb >= 0 ? '增益达标' : '仍有缺口';
  return <div className="ap6-results" data-no-math="true">
    <div className="ap6-flex"><h3>{verdict}　{signed(r.marginDb)} dB</h3><span>{nameOf(plan)}</span></div>
    <p>目标 {plan.targetGainDbi.toFixed(1)} dBi 至少需要 {areaText(r.required)} 的有效面积。{horn?'矩形开口':'圆形投影'}有 {areaText(r.area)}，也就是要用到 {(100*r.reqEta).toFixed(1)}%。</p>
    <div className="ap6-scale" aria-label="相对于物理口径的有效面积">
      <div style={{width:Math.min(100,100*r.etaTotal)+'%'}}/>
      <i style={{left:Math.min(100,100*r.reqEta)+'%'}}/>
    </div>
    <div className="ap6-flex"><span>实得 {areaText(r.effective)} · {(100*r.etaTotal).toFixed(1)}%</span>
      <span>{within ? '竖线为目标' : '目标超出口径上限'} · {r.finalGainDbi.toFixed(2)} dBi</span></div>
    <p>{!within ? '即使效率为 100%，也只有 '+r.areaLimitDbi.toFixed(2)+' dBi。先改尺寸或指标，再谈优化。' :
      horn ? '由矩形尺寸和轴长计算菲涅耳积分。试着只缩短轴长，检查边缘相差。' :
      r.maxEps === null ? '即使把表面磨到理想光滑也达不到目标。先检查照明、遮挡和焦点。' :
      '其他条件不变，表面均方根误差的临界值约为 '+r.maxEps.toFixed(3)+' mm。先预测超过它时会发生什么。'}</p>
    {prior && reference && <details open><summary>与保留方案对照</summary>
      <div className="ap6-table">
      <table><thead><tr><th>同一口径指标</th><th>保留方案</th><th>当前试算</th></tr></thead><tbody>
        {[
          ['构型',archLabels[reference.arch],archLabels[plan.arch]],
          ['目标 / dBi',reference.targetGainDbi,plan.targetGainDbi],
          ['频率 / GHz',reference.freqGhz,plan.freqGhz],
          ...(horn && reference.arch==='horn' ? [['轴长 / mm',reference.hornP.toFixed(1),plan.hornP.toFixed(1)]] : []),
          ...(isMirror(plan) && isMirror(reference) ? [
            ['焦径比',reference.fOverD.toFixed(2),plan.fOverD.toFixed(2)],
            ['馈源指数',reference.feedN.toFixed(2),plan.feedN.toFixed(2)],
            ['轴移 / λ',reference.axialLambda,plan.axialLambda],
            ['横移 / λ',reference.lateralLambda,plan.lateralLambda],
            ['调焦效率',(100*prior.etaFocus).toFixed(1)+'%',(100*r.etaFocus).toFixed(1)+'%'],
          ] : []),
          ['投影面积',areaText(prior.area),areaText(r.area)],
          ['遮挡直径比',reference.blockRatio.toFixed(3),plan.blockRatio.toFixed(3)],
          ['面误差 / mm',reference.arch==='horn'?'—':reference.epsMm.toFixed(2),horn?'—':plan.epsMm.toFixed(2)],
          ['总效率', (100*prior.etaTotal).toFixed(2)+'%',(100*r.etaTotal).toFixed(2)+'%'],
          ['有效面积',areaText(prior.effective),areaText(r.effective)],
          ['增益 / dBi',prior.finalGainDbi.toFixed(2),r.finalGainDbi.toFixed(2)],
          ['余量 / dB',signed(prior.marginDb),signed(r.marginDb)],
        ].map(([key,a,b])=><tr key={key}><th>{key}</th><td>{a}</td><td>{b}</td></tr>)}
      </tbody></table></div>
    </details>}
  </div>;
}
