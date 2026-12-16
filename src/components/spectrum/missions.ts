import { C0 } from '../../kernel/constants.ts';
import { specificRain } from '../../kernel/propAtmo/rain.ts';
import { nuFromFreqKm, diffractionF } from '../../kernel/propGround/knifeedge.ts';
import { ray } from '../field/models.ts';
import type { Platform } from './platforms.ts';

export type MissionID = 'rain' | 'sky' | 'ridge' | 'sea' | 'air' | 'cloud' | 'image' | 'noise';
export interface Mission {
  id: MissionID;
  name: string;
  title: string;
  prompt: string;
  knob: [string, number, number, number, string];
  choices: [string,string][];
  lesson: string;
  refs: string[];
  method: string;
  targets: Platform[];
}
export const missions: Mission[] = [
  {
    id:'rain', name:'卫星通信', title:'暴雨中的海陆接力',
    prompt:'通信车要把水情简报送到远海科考船。两套卫通服务都可用，哪套车载终端的上行雨衰更小？',
    knob:['车端雨强',0,100,50,'mm/h'],
    choices:[['Ku 波段','14 GHz · 车顶反射面'],['L 波段','1.64 GHz · 跟踪天线']],
    lesson:'10.3', refs:['ku','landL','relayKu','relay','seaKu','seaL','rainLaw'],
    method:'采用 ITU-R P.838-3 的 γ = kRᵅ，统一按圆极化比较每千米的比衰减。频点取自两类业务的上行范围。车、船分别接入相容的卫星网络，图中省略地面网关。这里只比较车端雨衰，未计算全链路余量、吞吐率或可用度。',
    targets:['truck','relay','ship'],
  },{
    id:'sky', name:'短波天波', title:'越过地平线的广播',
    prompt:'海岸台播发远海天气。改变入射角，从两个实际播报频点中选出此时能折返的最高频率。',
    knob:['入射角（相对法线）',45,70,60,'°'],
    choices:[['8.113 MHz','短波广播'],['12.362 MHz','短波广播']],
    lesson:'11.3', refs:['hf','dipole','seaHf'],
    method:'频率取自澳大利亚气象局 Wiluna 台。沿用教材第 11.3 节的平面抛物层，峰值等离子体频率 6 MHz，高度范围 100–400 km。条件为 f cos i < 6 MHz。全景压缩射程，折返不保证船恰在落区。忽略吸收、碰撞、地磁场和地球曲率。',
    targets:['coast','ship'],
  },{
    id:'ridge', name:'山脊绕射', title:'岬角后面的声音',
    prompt:'船靠近山岬，海岸台的甚高频信号受到遮挡。让接收场幅至少达到自由空间的 50%，优先选较低的架设位置。',
    knob:['山脊高出原视线',-25,20,12,'m'],
    choices:[['原高度','岸台竖直天线'],['升高 40 m','移动至更高的站址']],
    lesson:'9.5',refs:['vhf','edgeLaw'],
    method:'教学剖面中，单个理想刃顶距两端各 2 km，频率取海事 VHF 范围内的 156.8 MHz。抬高一端 40 m 后，中点视线上移 20 m。按 ν = h√[2(d₁+d₂)/(λd₁d₂)] 计算菲涅耳绕射场。50% 是本题的场幅判据，实际地形和接收门限另计。',
    targets:['coast','ship'],
  },{
    id:'sea', name:'海面双径', title:'海面送来第二个信号',
    prompt:'直达波和海面反射波同时到达船上。改变两路的相位差，判断接收功率相对仅有直达波时怎样变化。',
    knob:['到达相位差',0,360,170,'°'],
    choices:[['增强','功率至少等于直达波'],['减弱','功率低于直达波']],
    lesson:'9.4',refs:['vhf'],
    method:'两路相干叠加。把直达场归一为 1，反射场幅取 0.7 作为教学例子，Δφ 包含传播和反射相移。相对功率等于 |1 + 0.7 exp(jΔφ)|²。海况、极化和掠射角会改变反射系数。',
    targets:['coast','ship'],
  },{
    id:'air', name:'空中通话', title:'倾斜的接收天线',
    prompt:'在空空通话的线极化模型中，接收机噪声保持不变。哪一路正交接收分量保留的信号更多？',
    knob:['电场偏离竖直轴',0,90,30,'°'],
    choices:[['竖直分量','与竖直轴投影'],['水平分量','与水平轴投影']],
    lesson:'3.3',refs:['air','blade','airSea'],
    method:'按两个理想正交线极化通道分解来波，归一功率分别为 cos²ψ 与 sin²ψ。若两路噪声相同，信号功率越高，信噪比越高。这里只转动极化矢量，不把真实飞机姿态等同于极化角，也不假设飞机标配两路正交电台。',
    targets:['survey','plane'],
  },{
    id:'cloud', name:'气象雷达', title:'谁能看清这片雨区？',
    prompt:'地面雷达距雨区 100 km，客机正在接近。比较两副天线，哪束波在雨区的横向宽度更小？',
    knob:['飞机距雨区',3,40,20,'km'],
    choices:[['地面 S 波段','8.8 m 反射面 · 0.95°'],['机鼻 X 波段','12 英寸平板阵 · 7.8°']],
    lesson:'3.1',refs:['weather','nose','airframe','glm','grb'],
    method:'用 W = 2R tan(θ/2) 估计半功率波束的截面宽度。公开实例分别为 WSR-88D 和 GWX 68 的 12 英寸配置。只比较几何波束宽度，不代表测量精度或安全距离。忽略降水衰减和折射，地图扇面作了放大。',
    targets:['weather','plane','meteo'],
  },{
    id:'image', name:'对地成像', title:'林冠下的洪水',
    prompt:'沿河谷寻找林冠下的积水。比较两种成像雷达，优先选波长较长、通常能更深入植被的一种。',
    knob:['植被结构的参考尺寸',1,40,10,'cm'],
    choices:[['星载 C 波段','Sentinel-1 · 5.405 GHz'],['机载 L 波段','UAVSAR · 1.26 GHz']],
    lesson:'5.5',refs:['sar','survey','forest'],
    method:'波长 λ = c/f。将可调的参考尺寸与波长并排比较，不从比值反推穿透深度。合成孔径雷达利用平台运动合并不同位置回波的幅度和相位。植被含水率、极化、入射角和地表粗糙度也会影响图像亮暗。',
    targets:['sar','survey'],
  },{
    id:'noise', name:'船上干扰', title:'灯亮了，声音变小了？',
    prompt:'科考船收到的岸台信号功率不变。某些灯具引入额外电磁干扰，哪一项能解释通话变得难辨？',
    knob:['附加干扰功率 / 本底噪声',0,20,9,'倍'],
    choices:[['来波衰减','有用信号功率变小'],['背景抬高','噪声和干扰总功率增加']],
    lesson:'3.5', refs:['led','vhf'],
    method:'案例来自美国海岸警卫队的船用 LED 照明干扰通报。演算采用归一化功率，设本底噪声为 1，有用信号为 100，附加干扰与本底不相关。信干噪比为 10 log₁₀[100/(1 + I)] dB。数值仅用于理解相加关系，不代表任何特定船舶实测结果。',
    targets:['ship','coast'],
  },
];

export const broadcast = [8.113,12.362];
export const beamSpan = (km:number, degrees:number) => 2 * km * Math.tan(degrees * Math.PI / 360);
export function ridgeAmplitude(height:number) {
  return diffractionF(nuFromFreqKm(height,2,2,156.8e6)).mag;
}
export function seaPower(phase:number) {
  return 1.49 + 1.4 * Math.cos(phase * Math.PI / 180);
}
export const sinrDb = (interference:number) => 10*Math.log10(100/(1+interference));
export function reading(id: MissionID, x: number, choice: number) {
  const first = choice === 0;
  const result = (label:string, value:string, note:string, ok:boolean, why:string) => ({label,value,note,ok,why});
  switch(id) {
    case 'noise':
      return result('信干噪比',sinrDb(x).toFixed(2)+' dB','无附加干扰时为 20 dB',x>0&&!first,
        x===0?'现在没有附加干扰。请提高干扰读数，再观察信干噪比。':'天线接收的有用信号没变，额外的干扰功率却抬高了背景。接收质量不能只看信号强度。');
    case 'rain': {
      const r = specificRain(first ? 14 : 1.64,x,'C');
      return result('上行比衰减',r.toFixed(first ? 3 : 5) + ' dB/km',
        x === 0 ? '晴空基线 · 两者均无雨衰' : '每千米雨区的附加损耗', x > 0 && !first,
        !x ? '先调高雨强，晴空下无法区分两套设备的雨衰。' : '在这两个频点，L 波段雨衰更小。切换需要另一套相容的天线、终端和卫星服务。');
    }
    case 'sky': {
      const r = ray(x,broadcast[choice]);
      return result('等效垂直频率',r.vertical.toFixed(2)+' MHz',r.turn ? '折返高度约 '+Math.round(r.turn)+' km' : '穿过电离层',
        r.kind === 'return' && (!first || ray(x,broadcast[1]).kind !== 'return'),
        '等效垂直频率低于 6 MHz 才能折返。若两者都折返，按任务选较高者，仍需检查落区。');
    }
    case 'ridge': {
      const a = ridgeAmplitude(x - (first ? 0 : 20));
      return result('相对场幅',(a*100).toFixed(1)+'%', '刃顶相对视线 '+(x-(first ? 0 : 20))+' m',
        a >= .5 - 1e-9 && (first || ridgeAmplitude(x) < .5),
        '刃顶与视线平齐时，场幅仍有一半。只升高岸端，中点的视线只升高一半。');
    }
    case 'sea': {
      const p = seaPower(x);
      return result('相对接收功率',p.toFixed(3)+' 倍','直达场幅 1 · 反射场幅 0.7', first === (p >= 1),
        '两路要先按相位相加，再取模平方。相差 180° 时相互抵消最多，功率仍有直达波的 9%。');
    }
    case 'air': {
      const v = Math.cos(x*Math.PI/180)**2;
      return result('分量功率占比', ((first ? v : 1-v)*100).toFixed(1)+'%', x === 45 ? '两路等强 · 两者均可' : '两路接收噪声相同',
        first ? x <= 45 : x >= 45,'线极化失配按投影的平方减小功率。转至 45° 时，两路各占一半。');
    }
    case 'cloud': {
      const s = beamSpan(100,.95), a = beamSpan(x,7.8);
      return result('雨区波束宽度', (first ? s : a).toFixed(2)+' km',first ? '地面雷达距雨区 100 km' : '机载雷达距雨区 '+x+' km',
        first === (s <= a),'大口径地面天线的角宽度很小。飞机足够近时，较宽的机载波束也能照亮更窄的雨区。');
    }
    case 'image': {
      const wave = C0 / ((first ? 5.405 : 1.26) * 1e7);
      return result('自由空间波长',wave.toFixed(2)+' cm','约为参考尺寸的 '+(wave/x).toFixed(2)+' 倍', !first,
        '机载 L 波段的波长约 24 cm，通常比 C 波段更深入植被。能否识别水面还取决于散射条件。');
    }
  }
}
