import {
  buildProfileLUT, electronDensityFromFpMhz, evalDiurnalWindowAt, mufMirror,
  SINGLE_F2_LAYER, skipDistance, teachingAbsorptionDb,
} from '../../kernel/propIono/index.ts';

export function frequencyWindow(
  period: '白天' | '午夜', foF2: number, frequency: number, distanceKm: number,
  profile?: ReturnType<typeof buildProfileLUT>,
) {
  const day = period === '白天';
  const mirror = mufMirror(foF2, distanceKm, 300);
  const { lufMhz, chiDeg } = evalDiurnalWindowAt(day ? 12 : 0, {
    distanceKm, hVirtKm: 300, latDeg: 30, season: 'equinox', A0: 430, LmaxDb: 20,
  });
  const loss = teachingAbsorptionDb({ freqMhz: frequency, chiDeg, elevDeg: mirror.geom.elevDeg });
  const skipKm = frequency > 35 ? null
    : frequency <= (profile?.foPeakMhz ?? foF2) ? 0
    : skipDistance(frequency, profile ?? buildProfileLUT([
      { ...SINGLE_F2_LAYER[3], Nm: electronDensityFromFpMhz(foF2) },
    ], 0), false).skipKm;
  const skipLabel = skipKm === null ? '超出追迹范围' : !Number.isFinite(skipKm)
    ? '未找到返回射线' : skipKm === 0 ? '无最小跳距限制' : skipKm.toFixed(0) + ' km';
  const misses = skipKm !== null && skipKm > distanceKm + 15;
  const alerts: Array<{id: string; level: 'error' | 'warn'; title: string; body: string}> = [];
  if (frequency > mirror.mufMhz || frequency > 35) {
    alerts.push({
      id: period + '-muf', level: 'error', title: period + '频点超过可用上限',
      body: frequency > 35 ? '该频率超出本实验的短波追迹范围（最高 35 MHz）。'
        : '当前 ' + frequency + ' MHz 高于这条路径的镜面估计上限 ' + mirror.mufMhz.toFixed(1) +
          ' MHz。可从 ' + mirror.fotMhz.toFixed(1) + ' MHz 附近试起，再核对跳距和吸收。',
    });
  }
  if (misses && (!alerts.length || Number.isFinite(skipKm))) {
    alerts.push({
      id: period + '-skip', level: 'error', title: period + '首跳未覆盖目标',
      body: Number.isFinite(skipKm)
        ? '射线追迹给出的最小跳距约为 ' + skipLabel + '，超过目标距离 ' + distanceKm + ' km。试着降低频率，观察最小跳距是否缩短。'
        : '当前剖面的射线追迹没有找到返回射线。请降低频率并核查剖面。',
    });
  }
  if (frequency < lufMhz) alerts.push({
    id: period + '-luf', level: 'warn', title: period + '频点低于可用下限',
    body: '教学模型给出的下限为 ' + lufMhz.toFixed(1) + ' MHz，当前 D 层吸收约为 ' +
      loss.lossDb.toFixed(1) + ' dB/跳。试着提高频率，再检查是否超过上限。',
  });
  return { mirror, lufMhz, loss, skipKm, skipLabel, misses, alerts };
}
