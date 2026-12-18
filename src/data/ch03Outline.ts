// The last two DOM anchors predate the numbered workshop and recap.
export const metricsSections = [
  ['3.0', '怎样评价一副天线', 'shape', 3, '收音机、路由器和卫星地面站需要同一种天线吗？', 's3-0'],
  ['3.1', '从辐射场到方向图', 'shape', 9, '换了电流和距离，还能认出同一副天线的方向图吗？', 's3-1'],
  ['3.2', '从方向性系数到增益', 'shape', 15, '两副天线的方向图完全重合，为什么增益还会相差一倍？', 's3-2'],
  ['3.3', '端口匹配与实现增益', 'ledger', 12, '馈线送来 1 W，天线究竟接受了多少？', 's3-3'],
  ['3.4', '极化与接收方向', 'ledger', 9, '始终正对发射台，为什么转一下拉杆也能让信号消失？', 's3-4'],
  ['3.5', '有效长度与有效面积', 'link', 11, '三米处的探针换成一段导线，能取出多少功率？', 's3-5'],
  ['3.6', '两副天线之间的功率传输', 'link', 8, '收发距离加倍，接收功率会减半吗？', 's3-6'],
  ['3.7', '从接收功率到通信质量', 'link', 10, '收到同样强的信号，为什么有时听得清，有时听不清？', 's3-w'],
  ['3.8', '回到那台收音机', 'link', 6, '功率计只剩一半读数，下一步该测什么？', 's3-r'],
] as const;

// Keep the original keys of persisted measurements, proofs and transfer exercises.
export const metricsActivitySections: Record<string, string> = { '3.3': '3.4', '3.4': '3.3' };
