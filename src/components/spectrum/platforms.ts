import { withBaseUrl } from '../../utils/assetUrl.ts';

export type Platform = 'truck' | 'ship' | 'weather' | 'coast' | 'plane' | 'survey' | 'relay' | 'sar' | 'meteo';
type Antenna = [name: string, band: string, use: string, refs: string[]];
type PlatformInfo = {
  name: string;
  domain: string;
  // Centre and image width in percent of the compressed teaching panorama.
  pos: [number, number, number];
  antennas: Antenna[];
};

const blade: Antenna = ['机背刀形天线', 'VHF · 118–137 MHz', '低风阻外壳内的天线用于航空话音。它与机载雷达各有独立的射频通道。', ['blade', 'air']];
const airborneKu: Antenna = ['机背卫通天线', 'Ku 波段', '流线型整流罩下可安装低剖面阵列。飞机转弯时，阵列仍需让主波束指向通信卫星。', ['airKu','airKuCover','relayKu']];

export const platforms: Record<Platform, PlatformInfo> = {
  truck: {name:'卫星通信车',domain:'车载',pos:[21,74,14.5],antennas:[
    ['车顶偏馈反射面', 'Ku · 上行 13.75–14.50 GHz', '停车后展开天线。偏置的馈源避开口面，抛物面把辐射集中到卫星方向。下行接收覆盖 10.70–12.75 GHz。', ['ku']],
    ['低剖面跟踪天线', 'L 波段 · BGAN', '驾驶室顶的小圆罩保护移动卫星天线。使用独立的 L 波段终端和服务，可以在行驶中传送简报。', ['landL','relay']],
    ['车尾调谐鞭天线', 'HF · 设备覆盖 2.5–30 MHz', '车身为鞭天线提供射频回路。短鞭远短于许多短波波长，调谐可以改善匹配，辐射效率仍会受限。', ['landHf']],
  ]},
  ship: {name:'海洋科考船',domain:'海基',pos:[80,72,21],antennas:[
    ['大罩内卫通天线', 'Ku · 下行 10.70–12.75 GHz', '大白罩内有一面稳定跟踪的抛物面天线。船在浪中摇摆，天线仍要保持对星指向。', ['seaKu']],
    ['桅杆甚高频鞭', 'VHF · 约 156–162 MHz', '较短的直立天线用于近岸及船间通信。海面反射波与直达波叠加，让同一信号时强时弱。', ['vhf']],
    ['长鞭短波天线', 'HF · 设备覆盖 2–30 MHz', '甲板上的长鞭能接收远方海岸台的气象广播。电离层变化时，同一个频率的落区也会移动。', ['seaHf','hf']],
    ['小罩内卫通天线', 'L · 下行 1525–1559 MHz', '小罩代表独立的 FleetBroadband 终端。它需要相容的卫星服务及网络接续，适合交换语音和数据。', ['seaL']],
  ]},
  relay: {name:'通信卫星',domain:'天基',pos:[49,14,15],antennas:[
    ['用户链路反射面', 'Ku 或 L · 两种卫星实例', '全景用同一图标代表两套网络。Ku 业务参考 EUTELSAT 10B，L 业务参考 Inmarsat-4。反射面把辐射集中到服务区，蓝色展开板用于发电。', ['relayKu','feeder','relay']],
    ['网关链路反射面', 'C 波段 · 馈电链路', '以 Inmarsat-4 类系统为例，卫星通过网关与地面通信网络交换数据。图中两面天线用来区分用户端和网关端的功能。', ['feeder']],
    ['测控天线', 'Ku 波段实例', '测控链路回传平台状态，和承载用户数据的业务链路分工。这里以另一颗通信星的测控业务为例。', ['telemetry']],
  ]},
  plane: {name:'民航客机',domain:'空基',pos:[79,37,20],antennas:[
    ['机鼻气象雷达平板阵', 'X 波段 · GWX 68 实例', '机鼻罩让微波通过并保护阵面。阵面把能量集中到前方降水区，再接收雨滴散射回来的微弱回波。12 英寸配置的波束宽度为 7.8°。', ['nose','airframe']],blade,airborneKu,
  ]},
  survey: {name:'遥感飞机',domain:'空基',pos:[18,23,17],antennas:[
    ['机腹侧视阵列', 'L · 1.26 GHz', '参考 NASA UAVSAR。机腹吊舱内是 1.5 m × 0.5 m 的有源阵面。飞机沿航线采集一串回波，保留相位再合成孔径，观测地表变化。', ['survey']],blade,airborneKu,
  ]},
  sar: {name:'遥感卫星',domain:'天基',pos:[84,12,10.5],antennas:[
    ['展开式相控阵', 'C · 5.405 GHz', '参考 Sentinel-1。长条形有源阵面为 12.3 m × 0.821 m，向轨道一侧照射地表。通过不同位置的回波合成孔径，可昼夜观察水岸变化。', ['sar']],
    ['数传天线', 'X 波段', '把观测数据送回地面站。对地成像和数传使用不同的天线与频段。', ['sarLink']],
    ['定位接收天线', 'GPS L1 · 1575.42 MHz', '小贴片代表导航接收天线。它接收导航星信号，提供位置和时间信息。此处只举 L1 民用信号。', ['gnss']],
  ]},
  weather: {name:'气象雷达站',domain:'陆基',pos:[10.5,48,7.6],antennas:[
    ['罩内抛物面天线', 'S · 约 3 GHz', '以 WSR-88D 为例。球形罩保护直径 8.8 m 的反射面，窄波束在多个仰角扫描降水区。气象人员能把多次扫描拼成降水的空间分布。', ['weather']],
  ]},
  meteo: {name:'气象卫星',domain:'天基',pos:[49,14,15],antennas:[
    ['气象广播喇叭天线','L · 1686.6 MHz','参考 GOES-R 系列。近红外仪器从太空记录闪电，帮助预报员研判强对流。观测资料经地面处理后，卫星用双圆极化广播分发，用户以固定天线接收。',['grb','glm']],
    ['定向反射面天线','地面上行 · 7216.6 MHz','气象广播的资料先由地面站送回卫星。指向地面站的接收天线与面向广大用户的广播天线承担不同任务。',['grbLink','grb']],
  ]},
  coast: {name:'海岸电台',domain:'陆基',pos:[47,65,13],antennas:[
    ['水平折合偶极子', 'HF · 设备覆盖 1.9–30 MHz', '双塔悬挂两根相连的平行导线。较长的水平空间便于架设短波线天线，可通过电离层天波传递气象信息。', ['dipole','hf']],
    ['海事甚高频天线', 'VHF · 约 156–162 MHz', '机房旁竖直安装的鞭天线与船舶通信。岬角伸进传播路径时，即使几何视线刚好通畅，绕射也可能引入损耗。', ['vhf']],
  ]},
};
export const ids = Object.keys(platforms) as Platform[];
export function preview(id: Platform | 'panorama' | 'cloud') {
  return withBaseUrl('/spectrum/' + id + '.webp');
}
