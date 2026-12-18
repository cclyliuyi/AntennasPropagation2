import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaults, type LinkDesign } from '../chapters/ch10/designModel.ts';
import { evaluateIsacTradeoff } from '../kernel/frontier6g/isacTradeoff.ts';
import { availabilityFromMargin, marginAtExceedance } from '../kernel/propAtmo/availability.ts';
import { generateLabReportBundle } from './labReportGenerator.ts';
import { isacReport, rainBudgetReport } from './linkLabReports.ts';

function rainCase(changes: Partial<LinkDesign>) {
  const d = { ...defaults.W1, elDeg: 40, ...changes };
  const req = marginAtExceedance(d, Math.max(.001, 100 - d.targetAvailPct));
  const actual = availabilityFromMargin(d, d.proposedMarginDb);
  return rainBudgetReport(d, req, actual.availabilityPct);
}

test('10.6 目标可用度改变时，报告和两种脚本带入相同的超越概率与站点参数', () => {
  for (const [target, expected] of [[99.9, '6.71'], [99.99, '14.31'], [99.999, '24.50']] as const) {
    const report = rainCase({ targetAvailPct: target });
    assert.equal(report.metrics[0].value, expected);
    const { pythonCode, matlabCode, markdown } = generateLabReportBundle(report);
    assert.ok(markdown.includes('目标可用度 ' + target + '%'));
    for (const script of [pythonCode, matlabCode]) {
      for (const input of ['target_pct = ' + target, 'downlink = 1', 'tau_deg = 45', 'h0_km = 4.5', 'lat_deg = 31', '100-target_pct']) {
        assert.ok(script.includes(input), input);
      }
    }
  }
});

test('10.6 上行只计雨衰，改变极化、雨层高度和温度后导出保留设置', () => {
  const report = rainCase({ direction: 'uplink', pol: 'V', h0Km: 4.3, hsKm: .25, latDeg: -20, tMediumK: 292 });
  assert.ok(report.scenarioName.includes('上行'));
  assert.equal(report.formulaTex.endsWith('= A_p'), true);
  const { pythonCode, matlabCode } = generateLabReportBundle(report);
  for (const script of [pythonCode, matlabCode]) {
    for (const input of ['downlink = 0', 'tau_deg = 90', 'hs_km = 0.25', 'h0_km = 4.3', 'lat_deg = -20', 'T_m_K = 292']) {
      assert.ok(script.includes(input), input);
    }
  }
});

test('12.5 通信功率和回波功率分别使用 ρ 和 1−ρ，导出速率与测距下界', () => {
  for (const [powerSplitRho, rate, bound] of [[.5, '4.65', '0.11'], [.8, '4.92', '0.17']] as const) {
    const report = isacReport(evaluateIsacTradeoff({ powerSplitRho }));
    assert.equal(report.metrics.find(m => m.unit === 'Gbit/s')?.value, rate);
    assert.equal(report.metrics.find(m => m.unit === 'cm')?.value, bound);
    const { pythonCode, matlabCode } = generateLabReportBundle(report);
    for (const script of [pythonCode, matlabCode]) {
      for (const input of ['rho = ' + powerSplitRho, 'SNR_c = rho * P_full_W', 'P_echo_W = (1-rho)*Pt_W', 'sigma_cm = ', 'C_TDMA = ']) {
        assert.ok(script.includes(input), input);
      }
    }
  }
});

test('12.5 可调目标和噪声参数不会退回默认值', () => {
  const changed = { commRxGainDbi: 8, targetRangeM: 120, rcsM2: .2, noiseFigureDb: 5, integrationGainDb: 13 };
  const { pythonCode, matlabCode } = generateLabReportBundle(isacReport(evaluateIsacTradeoff(changed)));
  for (const script of [pythonCode, matlabCode]) {
    for (const input of ['Gr_dBi = 8', 'Rt_m = 120', 'RCS_m2 = 0.2', 'NF_dB = 5', 'Gint_dB = 13']) {
      assert.ok(script.includes(input), input);
    }
  }
});
