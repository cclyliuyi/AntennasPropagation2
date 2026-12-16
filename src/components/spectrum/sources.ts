// 各条对应独立的实物、业务或标准。示意平台汇集了不同实例，不能据此推断设备互通。
export const sources: Record<string, { title: string; url: string; note: string }> = {
  glm: {
    title:'NOAA · 静止轨道闪电成像仪',
    url:'https://www.nesdis.noaa.gov/our-satellites/currently-flying/goes-east-west/geostationary-lightning-mapper-glm',
    note:'GLM 连续记录闪电。闪电活动快速增加可能提示雷暴增强，为强天气预警提供信息。',
  },
  grb: {
    title:'NOAA · GOES 气象资料广播',
    url:'https://ospo.noaa.gov/operations/goes/grb/',
    note:'GRB 以 1686.6 MHz 双圆极化下行，典型接收站使用固定抛物面天线与双圆极化馈源。',
  },
  grbLink: {
    title:'NOAA · GOES-R 气象广播链路预算',
    url:'https://ospo.noaa.gov/operations/goes/grb/pdf/budget.pdf',
    note:'收发表分别列出地面站上行 7216.6 MHz 和气象星下行 1686.6 MHz。',
  },
  led: {
    title: '美国海岸警卫队 · 13-18 号海事安全通报',
    url: 'https://www.dco.uscg.mil/Portals/9/DCO%20Documents/5p/CG-5PC/INV/Alerts/1318.pdf',
    note: '船员报告某些船用 LED 灯具附近出现甚高频接收性能下降。通报没有给出本题中的功率数值。',
  },
  rainLaw: {
    title: '国际电联 · ITU-R P.838-3',
    url: 'https://www.itu.int/rec/R-REC-P.838-3-200503-I/en',
    note: '用频率和极化相关的系数，将雨强换算为单位路径上的额外衰减。',
  },
  edgeLaw: {
    title: '国际电联 · ITU-R P.526',
    url: 'https://www.itu.int/rec/R-REC-P.526/en',
    note: '地形绕射传播方法。演练只采用单个理想刃形障碍物的模型。',
  },
  forest: {
    title: 'NASA · 合成孔径雷达手册第 2 章',
    url: 'https://earthdata.nasa.gov/s3fs-public/2025-04/SARHB_CH2_Content.pdf#page=6',
    note: '图 2.6 比较不同波长对植被等介质的穿透，讨论林下积水观测。',
  },
  airSea: {
    title: '国际电联 · 《无线电规则》第 51 条',
    url: 'https://search.itu.int/history/HistoryDigitalCollectionDocLibrary/1.49.48.en.101.pdf#page=425',
    note: '航空器与船台、岸台的直接海事通信有特定用途限制，必须具备相容设备与相应授权。图中空海线仅表示海上安全业务。',
  },
  ku: {
    title: 'Norsat · WAYFARER 车载 Ku 天线',
    url: 'https://www.norsat.com/products/wayfarer-1-2m-ku-band-driveaway-antenna',
    note: '这副 1.2 m 偏馈反射面天线在停车后展开，发射频段为 13.75–14.50 GHz，接收频段为 10.70–12.75 GHz。',
  },
  seaKu: {
    title: 'Intellian · v100NX 船载卫星天线',
    url: 'https://intelliantech.com/en/products/nx-maritime-vsat/v100nx',
    note: '天线罩内的反射面直径为 1.05 m。Ku 配置发射 13.75–14.50 GHz，接收 10.70–12.75 GHz。改用 Ka 需更换射频组件。',
  },
  relayKu: {
    title: 'Eutelsat · EUTELSAT 10B 通信卫星',
    url: 'https://www.eutelsat.com/satellite-network/GEO-fleet/eutelsat-10-east',
    note: '这颗地球静止卫星于 2023 年 7 月投入服务，搭载两套 Ku 波段多波束载荷，为航空和海运等提供通信容量。',
  },
  telemetry: {
    title: '美国联邦通信委员会 · Intelsat 10 测控',
    url: 'https://docs.fcc.gov/public/attachments/DA-25-385A1.pdf#page=2',
    note: 'Intelsat 10 使用 Ku 波段与地面测控站交换遥测和指令等信息。不同卫星的测控频率和天线布局可以不同。',
  },
  landL: {
    title: 'Hughes · 9450-C11 车载 BGAN 终端',
    url: 'https://www.hughes.com/what-we-offer/mobile-connectivity/bgan-terminals/hughes-9450-c11-bgan',
    note: '小型跟踪天线可固定或磁吸在车顶，在移动中接入 Inmarsat BGAN。厂商列出的最高 IP 速率为 464 kbit/s。',
  },
  seaL: {
    title: 'FURUNO · FELCOM250/500 船载终端',
    url: 'https://www.furunousa.com/-/media/sites/furuno/document_library/documents/brochures/brochures/felcom250_felcom500_brochure.pdf#page=2',
    note: '这两款 FleetBroadband 终端在 L 波段收发。基本频率范围为发射 1626.5–1660.5 MHz，接收 1525–1559 MHz。',
  },
  relay: {
    title: 'Inmarsat · BGAN 卫星网络',
    url: 'https://developer.inmarsat.com/technology/bgan/',
    note: 'BGAN 使用地球静止卫星，通过 L 波段向移动和便携终端提供数据、短信及语音服务。',
  },
  feeder: {
    title: '欧洲空间局 · Inmarsat-4 卫星天线',
    url: 'https://resilience.esa.int/archives/projects/ng-mss',
    note: '以 Inmarsat-4 为参照的系统使用 9 m 可展开反射面。面向用户终端的链路使用 L 波段，连接地面网关的馈电链路使用 C 波段。',
  },
  hf: {
    title: '澳大利亚气象局 · 海上短波气象广播',
    url: 'https://www.bom.gov.au/marine/radio-sat/voice-services.shtml',
    note: 'Wiluna 台在白天和夜间的播报时段都使用 8.113 和 12.362 MHz，另有只在白天或夜间使用的频率。',
  },
  landHf: {
    title: 'Icom · AH-740 自动调谐鞭状天线',
    url: 'https://www.icomjapan.com/lineup/options/AH-740/',
    note: '原配鞭杆长 1.54 m，配合底座中的调谐装置，工作频率覆盖 2.5–30 MHz。',
  },
  seaHf: {
    title: 'Shakespeare · 390 船用单边带天线',
    url: 'https://shakespeare-marine.com/product/classic-ssb-antenna/',
    note: '这副船用长鞭天线高 23 英尺（约 7 m），导体封装在玻璃纤维管内，标称频率范围为 2–30 MHz。',
  },
  dipole: {
    title: 'Icom · AH-710 折合偶极天线',
    url: 'https://www.icomjapan.com/lineup/options/AH-710/',
    note: '这副线天线展开后长 24.5 m，标称频率范围为 1.9–30 MHz，可与中短波海事电台配套。',
  },
  vhf: {
    title: '国际电联 · 《无线电规则》附录 18',
    url: 'https://search.itu.int/history/HistoryDigitalCollectionDocLibrary/1.49.48.en.102.pdf#page=332',
    note: '海上移动业务的 VHF 频道分布在约 156–162 MHz。表中分别列出船台和岸台的发射频率，两者可能不同。',
  },
  air: {
    title: '国际民航组织 · 航空频谱手册第 II 卷',
    url: 'https://www.icao.int/sites/default/files/FSMP/Doc.9718-Vol-II-2nd-Edition-2022_corr000.pdf#page=43',
    note: '第 2 章介绍 117.975–137 MHz 频段内的航空 VHF 空地语音和数据通信。',
  },
  airKu: {
    title: '松下航空电子 · 机载 Ku 卫星通信',
    url: 'https://www.panasonic.aero/our-offerings/in-flight-connectivity/hardware',
    note: '机载电子扫描阵列可用 Ku 波段接入卫星网络，为乘客提供互联网连接。贴近机身的低矮外形有助于降低风阻。',
  },
  airKuCover: {
    title: '阿拉斯加航空 · 机背卫星天线罩',
    url: 'https://news.alaskaair.com/newsroom/alaska-airlines-working-with-row-44-to-launch-inflight-wireless-internet-service/',
    note: '航空公司公布的 Row 44 客舱上网方案把收发 Ku 波段信号的卫星天线装在机背轻质天线罩内。',
  },
  blade: {
    title: 'RAMI · AVT-4 航空通信天线',
    url: 'https://www.rami.com/product/avt-4/',
    note: '这副航空 VHF 天线采用低风阻刀形外壳，工作频率范围为 118–137 MHz。',
  },
  nose: {
    title: 'Garmin · GWX 68 机载气象雷达',
    url: 'https://www8.garmin.com/aviation/brochures/0711Panel_Mount/Panel_Mount.pdf#page=10',
    note: 'GWX 68 工作在 X 波段。直径 12 英寸的平板阵列天线波束宽度为 7.8°，10 英寸版本为 9.0°。',
  },
  airframe: {
    title: '空客 · A340 机体天线位置图',
    url: 'https://www.airbus.com/sites/default/files/2022-08/Airbus-Commercial-Aircraft-AC-A340-500_600.pdf#page=123',
    note: '图中气象雷达位于机鼻，GPS 和 VHF 天线分布在机身上。机体布局和雷达产品取自不同实例。',
  },
  weather: {
    title: '美国国家气象局 · NEXRAD 气象雷达',
    url: 'https://www.weather.gov/roc/WindFarms',
    note: 'WSR-88D 使用直径 8.8 m 的抛物面天线，波长约 10 cm（约 3 GHz），波束宽度约 0.95°，在多个仰角上旋转扫描大气。',
  },
  survey: {
    title: 'NASA 喷气推进实验室 · 机载 UAVSAR',
    url: 'https://uavsar.jpl.nasa.gov/publications/hongKong2010_shensley.pdf#page=3',
    note: '湾流 III 飞机的机腹吊舱装有 L 波段合成孔径雷达。论文给出的频率为 1.26 GHz，有源阵面尺寸为 1.5 m × 0.5 m。',
  },
  sar: {
    title: '哥白尼计划 · Sentinel-1 雷达载荷',
    url: 'https://sentiwiki.copernicus.eu/web/s1-mission',
    note: 'Sentinel-1 的 C 波段合成孔径雷达采用 12.3 m × 0.821 m 有源相控阵，中心频率为 5.405 GHz，可昼夜观测陆地、海岸和冰面。',
  },
  sarLink: {
    title: '欧洲空间局 · Sentinel-1 数据下传',
    url: 'https://eof.esa.int/docs/api/eof-doc/get-html-sph/58130736',
    note: '第 9.1.3 节说明了 Sentinel-1 如何通过两个 X 波段信道向地面下传雷达观测数据。对地成像使用 C 波段。',
  },
  gnss: {
    title: 'GPS · 标准定位服务性能标准第 5 版',
    url: 'https://www.gps.gov/sites/default/files/2025-07/2020-SPS-performance-standard.pdf#page=19',
    note: 'GPS L1 民用 C/A 信号的载波频率为 1575.42 MHz，采用右旋圆极化。用户定位天线接收卫星播发的信号。',
  },
};
