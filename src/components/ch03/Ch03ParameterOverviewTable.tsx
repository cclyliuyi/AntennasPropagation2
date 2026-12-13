import { ArrowRight } from 'lucide-react';
import { Formula } from '../Formula.tsx';

export interface Ch03ParameterOverviewRow {
  secNum: string;
  secId: string;
  name: string;
  symbolTex: string;
  measuresWhat: string;
  whyStandard: string;
  applicationRole: string;
}

export const CH03_PARAMETER_OVERVIEW_ROWS: Ch03ParameterOverviewRow[] = [
  {
    secNum: '3.1',
    secId: 's3-1',
    name: '方向图、主瓣宽度与副瓣电平',
    symbolTex: String.raw`F(\theta,\varphi),\ \mathrm{HPBW},\ \mathrm{SLL}`,
    measuresWhat: '远场辐射能量随空间俯仰角与方位角的分布轮廓',
    whyStandard: '天线极少向全空间均匀辐射；必须定量描述“主能量集中多窄”以及“非目标方向漏泄多强”。',
    applicationRole: '决定雷达角分辨率、蜂窝基站扇区覆盖范围及邻小区同频干扰抑制能力。',
  },
  {
    secNum: '3.2',
    secId: 's3-2',
    name: '方向性系数、辐射效率与增益',
    symbolTex: String.raw`D,\ e_{cd},\ G,\ G_{\mathrm{re}}`,
    measuresWhat: '波束空间汇聚能力，以及扣除导体介质热损耗与端口失配后的净辐射能力',
    whyStandard: '天线是无源器件不凭空造能，必须把“方向集中带来的提升”与“内部发热和反射掉的损失”严格拆账。',
    applicationRole: '工程选型的第一硬指标，直接决定发射机功放功率需求与通信/探测的最大作用距离。',
  },
  {
    secNum: '3.3',
    secId: 's3-3',
    name: '极化、轴比与极化失配损耗',
    symbolTex: String.raw`\mathrm{AR},\ \mathrm{PLF}`,
    measuresWhat: '远场电场矢量端点随时间描出的轨迹（线/圆/椭圆）及旋向',
    whyStandard: '即便方向对准、增益很高，若收发天线极化正交，理论接收功率仍可跌至零，必须量化极化纯度与匹配度。',
    applicationRole: '卫星导航与通信采用圆极化抵御电离层法拉第旋转和姿态偏转；基站用双正交极化实现 MIMO 复用。',
  },
  {
    secNum: '3.4',
    secId: 's3-4',
    name: '输入阻抗、反射系数与驻波比',
    symbolTex: String.raw`Z_{\mathrm{in}},\ \Gamma,\ \mathrm{VSWR},\ S_{11}`,
    measuresWhat: '天线馈电端口呈现给射频传输线的复阻抗匹配程度及工作带宽',
    whyStandard: '辐射之前必须先把功率从馈线“吃进”天线；严重失配不仅浪费功率，大反射波还会损伤发射机末级功放。',
    applicationRole: '指导 50 Ω 匹配网络调谐，并用回波损耗 S₁₁ ≤ −10 dB（VSWR ≤ 2）界定天线的有效阻抗带宽。',
  },
  {
    secNum: '3.5',
    secId: 's3-5',
    name: '有效接收面积与天线噪声温度',
    symbolTex: String.raw`A_e,\ T_{\mathrm{A}},\ G/T`,
    measuresWhat: '接收天线截获入射平面波的等效口径面积，以及主副瓣“看到”的环境热噪声',
    whyStandard: '弱信号接收的成败取决于信噪比而非绝对信号电平；副瓣扫到 290 K 温暖地面会抬高底噪，抵消高增益。',
    applicationRole: '卫星地面站、射电天文与深空测控链路中，用品质因数 G/T 衡量接收系统的极限灵敏度。',
  },
  {
    secNum: '3.6',
    secId: 's3-6',
    name: '弗里斯传输方程与链路预算',
    symbolTex: String.raw`\mathrm{EIRP},\ \mathrm{FSPL},\ P_{\mathrm{r}}`,
    measuresWhat: '从发射端口经自由空间传播到接收端解调信噪比的完整功率账本',
    whyStandard: '把孤立的单元电参数串联成端到端能量守恒关系，验证整套无线系统在目标距离与速率下能否可靠连通。',
    applicationRole: '完成无线通信与雷达系统的链路余量核算、覆盖半径预测及发射功率/口径联合权衡。',
  },
];

interface Ch03ParameterOverviewTableProps {
  onJumpSection: (secId: string) => void;
}

export function Ch03ParameterOverviewTable({ onJumpSection }: Ch03ParameterOverviewTableProps) {
  return (
    <div
      style={{
        marginTop: 22,
        background: 'var(--c-panel)',
        border: '1px solid var(--c-rule)',
        borderRadius: 12,
        padding: '20px 22px',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          gap: '6px 16px',
          marginBottom: 10,
        }}
      >
        <h2
          style={{
            margin: 0,
            fontSize: '1.15rem',
            fontWeight: 700,
            color: 'var(--c-beam)',
            letterSpacing: '-0.01em',
          }}
        >
          3.0 天线电参数体系总览：为什么要建立这套评价标准？
        </h2>
        <span style={{ fontSize: 12, color: 'var(--c-ink3)', fontFamily: 'var(--font-mono)' }}>
          空间辐射 · 端口传输 · 链路闭环
        </span>
      </div>

      <p
        style={{
          margin: '0 0 16px',
          fontSize: 14,
          lineHeight: 1.72,
          color: 'var(--c-ink2)',
        }}
      >
        天线位于射频电路与自由空间的交界处：向内看它是一个复阻抗负载，向外看它是一台空间电磁能量整形器。离开这些定量电参数，工程师既无法在纸面上对比不同天线的优劣，也无法在暗室中验收样机或核算整条无线链路能否通联。下表先从“为何定义”与“工程干什么用”两个维度立起全章骨架：
      </p>

      <div style={{ overflowX: 'auto' }}>
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontSize: 13,
            lineHeight: 1.62,
            minWidth: 720,
          }}
        >
          <thead>
            <tr
              style={{
                borderTop: '1.5px solid var(--c-beam)',
                borderBottom: '1px solid var(--c-rule)',
                background: 'color-mix(in srgb, var(--c-beam) 5%, transparent)',
                textAlign: 'left',
              }}
            >
              <th style={{ padding: '10px 10px', fontWeight: 700, color: 'var(--c-beam)', width: '21%' }}>
                电参数与核心符号
              </th>
              <th style={{ padding: '10px 10px', fontWeight: 700, color: 'var(--c-ink)', width: '19%' }}>
                刻画什么物理量
              </th>
              <th style={{ padding: '10px 10px', fontWeight: 700, color: 'var(--c-ink)', width: '28%' }}>
                为何作为评价标准（为什么要学）
              </th>
              <th style={{ padding: '10px 10px', fontWeight: 700, color: 'var(--c-ink)', width: '25%' }}>
                工程应用中解决什么问题
              </th>
              <th style={{ padding: '10px 8px', fontWeight: 700, color: 'var(--c-ink2)', width: '7%', textAlign: 'right' }}>
                章节
              </th>
            </tr>
          </thead>
          <tbody>
            {CH03_PARAMETER_OVERVIEW_ROWS.map((row) => (
              <tr
                key={row.secNum}
                style={{
                  borderBottom: '1px solid var(--c-rule)',
                  verticalAlign: 'top',
                }}
              >
                <td style={{ padding: '11px 10px' }}>
                  <div style={{ fontWeight: 600, color: 'var(--c-ink)', marginBottom: 4 }}>
                    {row.name}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--c-copper, #b85220)' }}>
                    <Formula tex={row.symbolTex} />
                  </div>
                </td>
                <td style={{ padding: '11px 10px', color: 'var(--c-ink2)' }}>{row.measuresWhat}</td>
                <td style={{ padding: '11px 10px', color: 'var(--c-ink)' }}>{row.whyStandard}</td>
                <td style={{ padding: '11px 10px', color: 'var(--c-ink2)' }}>{row.applicationRole}</td>
                <td style={{ padding: '11px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <button
                    type="button"
                    className="ibtn sm ghost"
                    style={{
                      padding: '4px 8px',
                      fontSize: 12,
                      fontFamily: 'var(--font-mono)',
                      color: 'var(--c-beam)',
                    }}
                    onClick={() => onJumpSection(row.secId)}
                    title={`跳转到 ${row.secNum} ${row.name}`}
                  >
                    {row.secNum} <ArrowRight size={11} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div
        style={{
          marginTop: 12,
          paddingTop: 10,
          borderTop: '1px dashed var(--c-rule)',
          fontSize: 12.5,
          color: 'var(--c-ink2)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <span>
          <strong style={{ color: 'var(--c-beam)' }}>阅读主线：</strong>
          先看空间能量怎么分布（3.1–3.2），再核对极化与端口损耗（3.3–3.4），最后汇总接收噪声并完成整条链路闭环（3.5–3.7）。
        </span>
        <button
          type="button"
          className="ibtn sm ghost"
          style={{ fontSize: 12, color: 'var(--c-copper, #b85220)' }}
          onClick={() => onJumpSection('s3-w')}
        >
          直达 3.7 链路预算综合设计实验 <ArrowRight size={12} />
        </button>
      </div>
    </div>
  );
}
