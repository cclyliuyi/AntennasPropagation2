import { useRef } from 'react';
import { Maximize2, X } from 'lucide-react';
import { AntennaShowcasePlate } from '../../components/AntennaShowcasePlate.tsx';
import { getAntennaById } from '../../data/antennaGalleryData.ts';
import { withBaseUrl } from '../../utils/assetUrl.ts';
import { scrollToChapterTarget } from '../scrollToChapterTarget.ts';

const guides = {
  'dipole-loop': [
    { title:'先找两根铜臂', caption:'看左侧直杆。中间的白色绝缘块把铜臂隔开，馈线从下方接到两臂。右侧的环留到 4.5 再看。' },
    { title:'野外接收站', caption:'在左侧支架上找到横放的振子。把它转成竖直，再拉长两臂，远处接收机的读数会一直增大吗？' },
  ],
  'monopole-ground': [
    { title:'竖杆下面的四根斜杆', caption:'找到馈线接头。内导体接顶端的竖杆，外导体接伸向四周的地网杆。这些杆为电流提供回路。' },
    { title:'车顶没有这四根斜杆', caption:'看鞭状天线的底座。若底座与金属车身导通，回流可以沿车身分布。换成绝缘车顶会怎样？' },
  ],
  'helical-axial': [
    { title:'一圈铜线的两个尺寸', caption:'沿铜线走一圈，量圆周有多长，再量这一圈沿轴线前进了多少。后者叫螺距。' },
    { title:'跟踪移动的卫星', caption:'找出支架的转轴。即使天线的极化与卫星匹配，若支架没能及时转过来，增加匝数一定有利吗？' },
  ],
  'log-periodic': [
    { title:'从长端数到短端', caption:'观察相邻振子之间的距离。与八木天线不同，这些振子通过交叉馈线连接，长度和间距逐级缩小。' },
    { title:'宽带测量', caption:'测量人员要连续改变频率，又不想反复更换天线。哪一端的杆先响应低频信号？' },
  ],
  'planar-spiral': [
    { title:'把长短不同的杆换成连续曲线', caption:'从馈点沿铜箔向外走，留意相邻两圈的间距。哪一种近似不变，哪一种越走越宽？' },
    { title:'宽带接收', caption:'想象用不同颜色标出各频率下辐射最强的一圈。外圈被截断后，频带的哪一端先受影响？' },
  ],
};
const hardware = {
  3: {
    image:'hw_dipole_balun_fixture_1797091509470.jpg', name:'振子馈点与同轴套筒',
    caption:'先看横向的铜管，再沿同轴线往下找黄铜套筒。改变振子结构、给馈线加套筒，两种做法分别影响哪一路电流？',
    hint:'在测试台上移动馈线时，理想的平衡振子应该保持原来的方向图。若波束也跟着走，先检查外导体的外表面。',
  },
  7: {
    image:'workshop_smartwatch_antenna_cutaway_1797005548561.jpg', name:'拆开一只智能手表',
    caption:'在表壳、边框和电路板之间找天线能占用的空间。若电路板也承担了辐射电流，计算尺寸时能只量一小段天线走线吗？',
    hint:'手表让我们看清空间约束。下面仍用本章的 100 MHz 做尺寸实验，数值不代表这只手表的工作频率。',
  }
};
function DetailPhoto({index}:{index:3|7}) {
  const item = hardware[index];
  const src = withBaseUrl('/src/assets/images/'+item.image);
  const modal = useRef<HTMLDialogElement>(null);
  return <figure className="wa-object">
    <button type="button" onClick={()=>modal.current?.showModal()} aria-label={'放大查看'+item.name}>
      <img loading="lazy" src={src} width="800" height="450" alt={item.name+'，结构示意图'}/>
      <Maximize2 size={16}/>
    </button>
    <figcaption><b>{item.name}</b><p>{item.caption}</p><p>{item.hint}</p></figcaption>
    <dialog aria-label={item.name} ref={modal} onClick={e=>{if(e.target===e.currentTarget) modal.current?.close()}}>
      <button type="button" onClick={()=>modal.current?.close()} aria-label="关闭大图"><X size={20}/></button>
      <img loading="lazy" src={src} alt={item.name}/>
    </dialog>
  </figure>;
}

type AtlasProps = {index:1|2|3|5|7; spiral?:never; show?:never}
  | {index:6; spiral:boolean; show:(value:boolean)=>void};
export function WireAtlas({index,spiral,show}:AtlasProps) {
  const id = index===1 ? 'dipole-loop' : index===2 ? 'monopole-ground' : index===5 ? 'helical-axial'
    : index===6 ? (spiral?'planar-spiral':'log-periodic') : null;
  const entry = id && getAntennaById(id);
  const lab = ({1:'S1',2:'S2',3:'S4',5:'S6',6:'S7',7:'S8'})[index];
  return <div className="wa-atlas" id={'wire-atlas-'+index} data-no-math="true">
    <div className="wa-heading"><strong>工程图谱</strong>
      {index===6 && <span>
        <button type="button" aria-pressed={!spiral} onClick={()=>show(false)}>对数周期</button>
        <button type="button" aria-pressed={spiral} onClick={()=>show(true)}>平面螺旋</button>
      </span>}
      <div><button type="button" onClick={()=>scrollToChapterTarget(lab)}>直达 {lab} 旗舰实验 ↓</button>
      {index===1 && <button type="button" onClick={()=>scrollToChapterTarget('S3')}>S3 调谐 ↓</button>}</div>
    </div>
    {index===3 || index===7 ? <DetailPhoto index={index}/> : id &&
      <AntennaShowcasePlate key={id} antennaId={id} reading={guides[id]}/>}
    {entry && index!==1 && <details key={id} className="wa-spec">
      <summary>查阅典型参数与工程限制</summary>
      <p>{entry.nameZh}　{entry.distinctive.band}　{entry.distinctive.gain}　{entry.distinctive.polarization}</p>
      <p>{entry.distinctive.tradeoff}</p>
    </details>}
  </div>;
}
