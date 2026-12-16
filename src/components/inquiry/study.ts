import type { MethodId } from '../../utils/methodologyTransfer.ts';
import type { Method, Topic } from './methods.ts';

// The index and the chapter workshops point to the same experiments. An
// instrument can answer different questions depending on the starting case.
export interface Study {
  tool: MethodId;
  title: string;
  question: string;
  revisit: string;
}

export const studies:Record<Topic, Study[]>={
  zenith:[
    {tool:'T1',title:'只留下一个源',question:'先拿走一个振子。让剩下的水平振子离板 λ/2，再移到 λ/4。只有一个源，天顶还能出现零点吗？',
      revisit:'回到乙组。若把两个振子之间的相位差改为零也无效，你会优先改哪个条件？'},
    {tool:'T2',title:'只比较到达相位',question:'从两路波开始。固定每一路到达探针的幅度，比较同相和两两反相。再增加波源数，怎样还能使读数为零？',
      revisit:'回到甲组。怎样用两支相量解释两路电流同时增大却仍然收不到信号？'},
  ],
  mirror:[
    {tool:'T1',title:'检验镜像的边界',question:'从无限导体平面换到抛物面反射器。看形状和轴向读数，想一想，一个反向镜像还足以重现整个上半空间的场吗？',
      revisit:'回看探针实验。要验证一种替代方法，你会先说清保留哪些量、在哪个区域测量？'},
  ],
  terms:[
    {tool:'T3',title:'换一把波长尺',question:'固定走线的物理长度，只提高工作频率。长度相对波长增大时，忽略传播相位还可靠吗？',
      revisit:'一个实验里距离以波长计，另一个实验里线长以介质波长计。各自忽略的效应和允许的误差是什么？'},
  ],
  modes:[
    {tool:'T7',title:'正交能带来什么',question:'把目光从贴片的两个模式移到四发四收信道。提高空间相关性，观察子信道的强弱与功率分配。四副天线就一定能同时传四路数据吗？',
      revisit:'贴片用两个分量合成一种极化，通信系统用子信道传多路数据。“正交”在两个任务里各自帮了什么忙？'},
  ],
  friis:[
    {tool:'T5',title:'固定总辐射功率',question:'逐步收窄波束。比较峰值方向性和全空间平均值。接收端沿轴线获得的功率增加时，其他方向怎样变化？',
      revisit:'把“增益提高了”补成一条可以复测的结论。写清总功率、观测方向和天线效率的条件。'},
    {tool:'T8',title:'固定加工误差',question:'把反射面的加工误差固定在同一个毫米数，再提高频率。效率还会保持不变吗？',
      revisit:'回到固定有效口径的比较。实际反射面的几何面积不变，是否足以保证有效口径不变？'},
  ],
  synthesis:[
    {tool:'T4',title:'从口径正向验证',question:'先固定窗形，改变口径宽度，再固定宽度换窗。比较主瓣和副瓣的变化。哪些现象能解释你刚才画出的波束为什么难以实现？',
      revisit:'正向计算告诉你每种改变会带来什么代价。现在回到目标波束，你愿意放宽哪一段的误差？'},
    {tool:'T6',title:'约束与折衷',question:'换成间距为 λ/2 的 12 元直线阵。阵元数固定，一边压低副瓣，一边要求主瓣更窄。两项指标能同时做到什么程度？',
      revisit:'先排除被其他方案全面超过的点，再按任务做取舍。换成反射面，若分别只追求截获效率、口径均匀度或两者的乘积，你会选同一个照射电平吗？'},
  ],
  measure:[
    {tool:'T7',title:'数一数独立信息',question:'三副天线反测一次，未必多一条独立约束。换到四发四收信道，提高各路的相关性，比较天线数和有效秩的变化。',
      revisit:'从重复测量到相关信道，数量和独立性各自影响什么？有噪声时，重复还可能带来哪些益处？'},
  ],
  delay:[
    {tool:'T3',title:'换坐标找不变量',question:'在史密斯圆图里改变无耗线长度。阻抗在变，反射系数的哪一部分保持不变？再想想，双频观测为什么要改用 1/f² 作横轴？',
      revisit:'前者把变化化为旋转，后者把频率依赖化为直线。换个未知量，你会选什么坐标把它和其他因素分开？'},
  ],
  feedback:[
    {tool:'T8',title:'换一种应对波动的办法',question:'跟踪依赖之前的误差。遇到随机衰落，试着在同一时刻增加独立接收支路，比较中断概率。若各路同时衰落呢？',
      revisit:'时延限制了反馈速度，相关性限制了分集的作用。面对一次信号下降，怎样判断该改指向还是该增加观测？'},
    {tool:'T6',title:'约束与折衷',question:'跟踪时既要反应快，又要少超调。换到 12 元阵列，试着同时收窄主瓣、压低副瓣。先确定哪一项不能让步。',
      revisit:'回到跟踪曲线。怎样分别给响应时间和超调量设上限？再试一组增益，找出一项更好、另一项也没有变差的方案。'},
  ],
};

export function studyTopics(tool:MethodId) {
  return (Object.keys(studies) as Topic[]).filter(topic=>studies[topic].some(s=>s.tool===tool));
}

export type Reflection=Pick<Method,'concrete'|'abstract'|'elsewhere'|'reasoning'|'prompt'|'rule'|'transfer'|'limit'|'test'|'refs'> & {id:Topic|'tradeoff'};
export const tradeoff:Reflection={
  id:'tradeoff',
  concrete:['主瓣宽度与副瓣电平','图中的灰色方案','两项达标的阵列'],
  abstract:['写清指标和底线','排除全面落后的方案','在可行范围内取舍'],
  elsewhere:['即时答对与独立完成','两项都没有优势的教法','根据目标选择提示量'],
  reasoning:[
    '分辨两个相近方向需要较窄的主瓣，减弱其他方向的响应则希望副瓣低。先给两个指标分别设限。',
    '找到一个方案，至少一项更好，另一项也没有变差。若比较的成本和约束相同，原方案就可以排除。',
    '两项都达标后，继续压低副瓣可能使主瓣变宽。换一个任务，值得付出的代价也会改变。',
  ],
  prompt:'如果只能选一组参数，你会守住哪条底线，愿意让出多少余量？',
  rule:'先定约束，再排除被其他方案全面超过的选项。在余下的方案中，说明为了哪一项改善，你愿意承受什么代价。',
  transfer:'一次 AI 辅导要兼顾当堂答对和一周后独立完成。怎样决定给多少提示？',
  test:'在教学时间相同的条件下，比较几种提示量。记录当堂表现和一周后独立解新题的结果。先排除两项都更差的做法，再按教学目标选择。',
  limit:'图中是给定阵列和近似模型下的示例前沿。改变阵元数量、间距或允许的激励，原先的取舍可能随之改变。',
  refs:[['5.8','副瓣综合'],['6.2','口径与远场']],
};
export const furtherQuestions:Record<Reflection['id'],string>={
  tradeoff:'如果没有任何方案能同时达标，怎样判断该增加资源还是放宽指标？',
  zenith:'同一条推迟势公式里，除了源与环境，还可以从传播时间、各路相加或倒推电流看出什么？',
  mirror:'若只允许测一个位置，你会把探针放在哪里，最容易推翻错误的替代方案？',
  terms:'如果把 5% 改成 1%，你会怎样重新划定近似可用的范围？',
  modes:'不切角，改用两路独立馈电，你还能怎样得到相同的极化？',
  friis:'把接收功率换成覆盖范围，你还会固定同样的量吗？',
  synthesis:'想压低副瓣又不愿加宽主瓣，你愿意增加什么资源？',
  measure:'若多了一个未知的公共损耗，你会引入什么已知量？',
  delay:'如果把视角从分离误差换成检验模型，第三个频点可以检验什么？',
  feedback:'如果对方也会根据你的行动而调整，原来的单环模型还缺哪条关系？',
};
