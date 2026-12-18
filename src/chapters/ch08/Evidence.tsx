import {useMemo, useState} from 'react';
import {type Design, type Lab, type Plan, names, linkResult, phoneResult} from './design.ts';
import type {DesignBook} from './SharedDesign.tsx';
import {scrollToChapterTarget as jump} from '../scrollToChapterTarget.ts';

const routes:Record<Lab,string>={S1:'sb-s1',S2:'sb-s2',S3:'sb-s3',S4:'sb-s4',S5:'sb-s5',S6:'sb-s6',S7:'sb-s7',gain:'sb-gain',XL:'sb-t2-nearfield-focus',AI:'sb-t2-ai-inversion',plan:'sb-workshop'};
const proto={dLambda:20*3.5/299.792458, lossOhm:0, scattering:'3d',matchMode:'conjugate'} as const;
const checks=[
  ['同样匹配，收到两份和',0,20,0],
  ['同样匹配，收到和与差',180,20,0],
  ['把间距挤到 10 mm',180,10,0],
  ['加电阻，隔离变好',180,0.1*299.792458/3.5,30],
] as const;

export function Evidence({book,current,caseId,onApply,onMesh,onRange}:{
  book:DesignBook;current:Design;caseId:Plan['caseId'];onApply:(eta:number)=>void;
  onMesh:(n:number)=>void; onRange:(r:Plan['testRange'],m?:number)=>void;
}){
  const [sample,select]=useState<number|null>(null);
  const [decision,choose]=useState<number>();
  const {saved,captions}=book;
  const {S1:a,S2:b,S4:e,S5:f,S6:g}=saved;
  const demo=sample===null?undefined:checks[sample];
  const s1=demo?{mode:'phase' as const,phaseDeg:demo[1],nt:2,nr:2,snrDb:20}:a;
  const s2=demo?{...proto,dLambda:demo[2]*3.5/299.792458,lossOhm:demo[3]}:b;
  const link=useMemo(()=>s1&&linkResult(s1),[s1]);
  const phone=useMemo(()=>s2&&phoneResult(s2),[s2]);
  const ready=phone&&!phone.issues.length&&link&&s1?.nt===2&&s1.nr===2;
  const rangeMatch=f?.freqGhz===12 && Math.abs((f.daM??0)-1.2)<.001;
  const scanMatch=g?.autPreset==='circ_dish' && Math.abs((g.daLambda??0)-1.2*12/.299792458)<.05;
  return <div className="e8-evidence">
    {caseId==='W1'&&<>
      <strong>现在能承诺手机一直传两路吗？</strong>
      <div className="e8-row">
        <button type="button" aria-pressed={!demo} onClick={()=>{select(null);choose(undefined)}}>我采用的设计</button>
        {checks.map(([title],i)=><button key={title} type="button" aria-pressed={sample===i} onClick={()=>{select(i);choose(undefined)}}>{title}</button>)}
      </div>
      <div className="e8-proof">
        <div><b>① 端口与空间</b>
          {phone?<><output>{phone.mm.toFixed(2)} mm　{ s2?.lossOhm } Ω</output>S₁₁ = S₂₂ = {phone.reflection.toFixed(2)} dB。{phone.mm>20.00001?'装不进 20 mm。':'间距合格。'}反射小能证明辐射强吗？</>:'还没有双振子记录。'}</div>
        <div><b>② 辐射与重叠</b>
          {phone?<><output>η = {(100*phone.eta).toFixed(1)}%　ECC = {phone.ecc.toFixed(3)}</output>
            S 参数估计 {phone.estimate.toFixed(3)}。{phone.issues.join('、')||'参照模型达标。还须装壳测整机。'}</>:'需要总效率和复方向图。'}</div>
        <div><b>③ 两路消息</b>
          {link?<><output>σ₂ = {link.second.toFixed(4)}</output>
            在 {s1?.snrDb} dB 下，第二路贡献 {link.contribution.toFixed(3)} bit/s/Hz。{link.message}。</>:'需要两组导频和噪声读数。'}</div>
      </div>
      <p>{demo?'当前是临时对照，不改变设计与导出。前两组只改信道相位。':'这里读取已采用的 S1 和 S2。'}信道样本和振子模型分开计算。低 ECC 不能保证每个地点都能传两路，第二模态 0 dB 仅作读图参考。</p>
      <div className="e8-row">
        <button type="button" disabled={!current.S1||!current.S2} onClick={()=>{
          book.adopt({S1:current.S1,S2:current.S2});select(null);choose(undefined);
        }}>采用当前 S1 和 S2</button>
        <button type="button" onClick={()=>jump('two-messages')}>回去交换两数</button>
        <button type="button" onClick={()=>jump('sb-s2')}>回去调间距</button>
        {phone&&!demo&&<button type="button" onClick={()=>onApply(phone.eta)}>用参照效率试算计划</button>}
      </div>
      <div className="e8-question">
        <b>凭以上三项，你会建议先做哪一步？</b>
        <div className="e8-row">{['补齐或修正参照方案','到多个地点测导频和噪声','承诺所有地点都能传两路'].map((title,i)=>
          <button type="button" key={title} aria-pressed={decision===i} onClick={()=>choose(i)}>{title}</button>)}</div>
        <output aria-live="polite">{decision===undefined?'切换上面的对照组，看看你的建议是否改变。':decision===2?
          '一个地点、一次采样支持不了这个承诺。试着只在前两组之间切换，看看哪个读数变了。':
          !ready ? (decision===0?'先解决参照方案的问题。':'测信道很有用，但还要检查左边两项。')+
            (phone?.issues.length?phone.issues.join('、')+'。调整后重新采用 S2。':'把 S1 设为 2×2，再连同 S2 一起采用。'):
          (decision===1?'这一步能验证传播环境的影响。':'当前参照条件已经满足，继续调端口不能回答现场问题。')+
            (link.second<1e-7?'此刻两路混在一起。换地点测，才能区分环境影响和天线本身的问题。':'比较各地点第二模态的信噪比，并用整机复测效率和方向图。')}</output>
      </div>
    </>}
    {caseId==='W2'&&<>
      <strong>封装里没有外露端口，如何复核 60° 扫描边缘？</strong>
      <p>先测正向与 ±60° 的空中辐射功率和指向，再复核整个扫描区。S3 演示接收赋权，不能充当这块 8×8 有源阵的发射测试。</p>
      <div className="e8-row"><button type="button" onClick={()=>jump('sb-s3')}>回看赋权</button>
        <button type="button" onClick={()=>jump('sb-t2-nearfield-focus')}>比较近场与远场条件</button></div>
    </>}
    {caseId==='W3'&&<>
      <strong>复核 12 GHz、1.2 m 的场地和扫描记录</strong>
      <p>{captions.S5??'在 S5 载入 1.2 m 口径。'}　{captions.S6??'将尺寸送入 S6，试扫 ±30°。'}</p>
      <div className="e8-row">
        <button type="button" onClick={()=>jump('sb-s5')}>回 S5 选场地</button>
        <button type="button" onClick={()=>jump('sb-s6')}>回 S6 扫描</button>
        <button type="button" onClick={()=>book.adopt({S5:current.S5,S6:current.S6})}>采用当前 S5 和 S6</button>
        {rangeMatch&&<button type="button" onClick={()=>onRange(f.mode!,f.rangeM)}>按 S5 试算</button>}
        {scanMatch&&<button type="button" onClick={()=>onRange('planar_nf')}>用 S6 扫描方案</button>}
      </div>
      {(!rangeMatch||!scanMatch)&&<small>载入按钮仅在频率与口径或归一化圆口径相符时出现。S5 核对测距，S6 核对扫描。</small>}
    </>}
    <details><summary>查看本章全部记录，回到实验复测</summary>
      {(Object.keys(routes) as Lab[]).map(k=>k!=='plan'&&<div key={k} className="e8-row">
        <button type="button" onClick={()=>jump(routes[k])}>{names[k]}</button>
        <span>{captions[k]??'尚未采用'}</span>
      </div>)}
    </details>
    {e?.nLambda&&<div className="e8-row">S4 的一维收敛练习只提供网格起点。整机还须重新检查收敛与三维稳定性。
      <button type="button" disabled={e.courant!>1} onClick={()=>onMesh(e.nLambda!)}>以 λ/{e.nLambda} 试算</button>
    </div>}
  </div>;
}
