import { useEffect, useMemo, useState } from 'react';
import { Cable, CheckCircle2, RotateCcw } from 'lucide-react';
import {
  VnaComplex,
  DEFAULT_VNA_ERRORS,
  IDEAL_SOL_STANDARDS,
  cDb,
  cMag,
  cPhaseDeg,
  cPolar,
  correctGamma,
  flexCableErrorTerms,
  gainComparison,
  mismatchLossDb,
  rawFromTrueGamma,
  solveSolErrorTerms,
  threeAntennaGain,
} from '../../kernel/mimo/index.ts';
import { MathProse } from '../RichText.tsx';
import { HardwareSpecimenStrip } from '../HardwareSpecimenStrip.tsx';
import { SANDBOX_HARDWARE } from '../../data/hardwareRealismCatalog.ts';

type ConnectedPort = 'none' | 'short' | 'open' | 'load' | 'dut';

export interface GainPreset {
  gSghDbi: number; deltaPDb: number; applyMismatch: boolean; sAbDb: number; sAcDb: number; sBcDb: number;
  gainDbi: number; uncertaintyDb: number; dutMag: number; common: number; bias: number;
}

export function S7GainBench({preset, dutMag, onSnapshot}: {
  preset?: GainPreset; dutMag: number; onSnapshot: (s:GainPreset)=>void;
}) {
  // Gain measurement bench controls (Gain Comparison + Three-Antenna)
  const [gSghDbi, setGSghDbi] = useState(15.0);
  const [deltaPDb, setDeltaPDb] = useState(-2.4);
  const [applyMismatch, setApplyMismatch] = useState(true);

  const [sAbDb, setSAbDb] = useState(-32.0);
  const [sAcDb, setSAcDb] = useState(-35.0);
  const [sBcDb, setSBcDb] = useState(-38.0);

  const [common, setCommon] = useState(0);
  const [bias, setBias] = useState(0);
  useEffect(()=>{
    if (!preset) return;
    setGSghDbi(preset.gSghDbi); setDeltaPDb(preset.deltaPDb); setApplyMismatch(preset.applyMismatch);
    setSAbDb(preset.sAbDb); setSAcDb(preset.sAcDb); setSBcDb(preset.sBcDb);
    setCommon(preset.common); setBias(preset.bias);
  },[preset]);
  // Gain measurement calculations (G-14)
  const gainComp = useMemo(
    () =>
      gainComparison({
        gSghDbi,
        deltaPDb: deltaPDb + bias,
        gammaAutMag: dutMag,
        gammaSghMag: 0.08,
        applyMismatchCorrection: applyMismatch,
      }),
    [gSghDbi, deltaPDb, bias, dutMag, applyMismatch],
  );

  const threeAnt = useMemo(
    () =>
      threeAntennaGain({
        sAbDb,
        sAcDb,
        sBcDb,
        freqGhz: 10,
        rangeM: 5,
      }),
    [sAbDb, sAcDb, sBcDb],
  );

  useEffect(()=>{
    onSnapshot({gSghDbi, deltaPDb, applyMismatch, sAbDb, sAcDb, sBcDb, dutMag, common, bias,
      gainDbi:gainComp.gainDbi, uncertaintyDb:gainComp.uncertaintyDb});
  }, [onSnapshot, gSghDbi, deltaPDb, applyMismatch, sAbDb, sAcDb, sBcDb, dutMag, gainComp, common, bias]);
  return <div className="sb wide" id="sb-gain">
    <div className="sb-h"><span className="sb-title">8.6 · S7 · 增益比较和三天线互测</span>
      <button type="button" className="ibtn sm" onClick={()=>{setCommon(0);setBias(0);setDeltaPDb(-2.4);setGSghDbi(15);setApplyMismatch(true);setSAbDb(-32);setSAcDb(-35);setSBcDb(-38)}}>复位比较</button></div>
    <div className="e8-action">
      <strong>两次测量都多读 6 dB，增益会跟着多 6 dB 吗？</strong>
      <div className="e8-row">
        <button type="button" aria-pressed={!!common} onClick={()=>setCommon(common?0:6)}>两次都加 6 dB</button>
        <button type="button" aria-pressed={!!bias} onClick={()=>setBias(bias?0:1)}>只给待测加 1 dB</button>
      </div>
      <output>标准 {common-40} dBm　待测 {(common-40+deltaPDb+bias).toFixed(1)} dBm　相减 {(deltaPDb+bias).toFixed(1)} dB</output>
      <div aria-live="polite">未修正时 {(gSghDbi + deltaPDb + bias).toFixed(2)} dBi，
        {applyMismatch ? '加入两端失配修正后 ' + gainComp.gainDbi.toFixed(2) + ' dBi。' : '失配修正已关闭。'}
        下方 ±{gainComp.uncertaintyDb.toFixed(2)} dB 是一次增益测量的标准不确定度。</div>
      <div>取标准天线初始功率 −40 dBm。先把待测端 |Γ| = {dutMag.toFixed(3)} 和标准端 |Γ| = 0.08 当作输入。待测值与 8.7 校准台的负载设定联动，完成校准后再核对它。</div>
    </div>
    <div className="sb-b">
        {/* Lower Section: Gain Comparison & Three-Antenna Gain Cards (Iron Rule #4: every gain has ± u_c dB + .unc-bar) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(275px, 1fr))',
            gap: 14,
            marginTop: 14,
          }}
        >
          {/* Card 1: Gain Comparison Method */}
          <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-ink)' }}>
                增益比较法（标准增益喇叭定标）
              </span>
              <button
                type="button"
                className={`ibtn sm${applyMismatch ? ' on' : ''}`}
                style={{ height: 22, fontSize: 11 }}
                onClick={() => setApplyMismatch((m) => !m)}
              >
                失配修正：{applyMismatch ? '开' : '关'}
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
              <label className="ctrl-item">
                <div className="ctrl-top" data-no-math="true">
                  <span>标准喇叭 G_SGH</span>
                  <span className="num">{gSghDbi.toFixed(1)} dBi</span>
                </div>
                <input type="range" min={10} max={25} step={0.5} value={gSghDbi} onChange={(e) => setGSghDbi(Number(e.target.value))} />
              </label>
              <label className="ctrl-item">
                <div className="ctrl-top" data-no-math="true">
                  <span>功率差 P_AUT − P_SGH</span>
                  <span className="num">{deltaPDb.toFixed(1)} dB</span>
                </div>
                <input type="range" min={-15} max={10} step={0.2} value={deltaPDb} onChange={(e) => setDeltaPDb(Number(e.target.value))} />
              </label>
            </div>

            <div className="ro">
              <div className="ro-k">AUT 增益测量值（含失配修正 {gainComp.mismatchCorrDb >= 0 ? '+' : ''}{gainComp.mismatchCorrDb.toFixed(2)} dB）</div>
              <div className="ro-v num" style={{ color: 'var(--c-beam)', fontSize: 16 }}>
                {gainComp.gainDbi.toFixed(2)} ± {gainComp.uncertaintyDb.toFixed(2)} dBi
                <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--c-ink3)', marginLeft: 6 }}>
                  (k=2: ±{gainComp.expandedK2Db.toFixed(2)} dB)
                </span>
              </div>
              <div className="unc-bar" style={{ marginTop: 5 }}>
                <div className="unc-bar-fill" style={{ width: `${Math.min(100, (gainComp.uncertaintyDb / 1.0) * 100)}%` }} />
              </div>
            </div>
          </div>

          {/* Card 2: Three-Antenna Method */}
          <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-ink)' }}>
                三天线法（无标准喇叭 · 10 GHz, R = 5 m）
              </span>
              <span className="num" style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                FSPL = {threeAnt.fsplDb.toFixed(2)} dB
              </span>
            </div>

            <div className="e8-row">
              {[-32,-30].map(ab => <button key={ab} type="button"
                aria-pressed={sAbDb===ab && sAcDb===-35 && sBcDb===-38}
                onClick={() => {setSAbDb(ab);setSAcDb(-35);setSBcDb(-38)}}>AB 为 {ab} dB</button>)}
            </div>
            <p>两次均固定 AC 为 −35 dB、BC 为 −38 dB。先记下三副天线的增益，猜一猜 AB 增加 2 dB，哪一副反而会下降？</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 8, marginBottom: 10 }}>
              <label className="ctrl-item">
                <div className="ctrl-top" data-no-math="true">
                  <span>S₂₁(AB)</span>
                  <span className="num">{sAbDb.toFixed(0)}</span>
                </div>
                <input type="range" min={-50} max={-20} step={1} value={sAbDb} onChange={(e) => setSAbDb(Number(e.target.value))} />
              </label>
              <label className="ctrl-item">
                <div className="ctrl-top" data-no-math="true">
                  <span>S₂₁(AC)</span>
                  <span className="num">{sAcDb.toFixed(0)}</span>
                </div>
                <input type="range" min={-50} max={-20} step={1} value={sAcDb} onChange={(e) => setSAcDb(Number(e.target.value))} />
              </label>
              <label className="ctrl-item">
                <div className="ctrl-top" data-no-math="true">
                  <span>S₂₁(BC)</span>
                  <span className="num">{sBcDb.toFixed(0)}</span>
                </div>
                <input type="range" min={-50} max={-20} step={1} value={sBcDb} onChange={(e) => setSBcDb(Number(e.target.value))} />
              </label>
            </div>

            <div className="ro">
              <div className="ro-k">联立反解三副天线增益（均带 ±{threeAnt.uncertaintyDb.toFixed(2)} dB 不确定度）</div>
              <div className="ro-v num" style={{ fontSize: 13.5, display: 'flex', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                <span>G_A = {threeAnt.gADbi.toFixed(2)} ± {threeAnt.uncertaintyDb.toFixed(2)}</span>
                <span>G_B = {threeAnt.gBDbi.toFixed(2)} ± {threeAnt.uncertaintyDb.toFixed(2)}</span>
                <span>G_C = {threeAnt.gCDbi.toFixed(2)} ± {threeAnt.uncertaintyDb.toFixed(2)}</span>
              </div>
              <div className="unc-bar" style={{ marginTop: 5 }}>
                <div className="unc-bar-fill" style={{ width: `${Math.min(100, (threeAnt.uncertaintyDb / 1.0) * 100)}%` }} />
              </div>
            </div>
          </div>
        </div>
    </div>
  </div>;
}

export interface S7Preset {
  calibrated?: boolean; loadRlDb?: number; dutMag?: number; dutPhaseDeg?: number;
  e00Mag?: number; e11Mag?: number; trackPhaseDeg?: number; cableFlexed?: boolean; lineOnly?: boolean;
  calShort?: VnaComplex|null; calOpen?: VnaComplex|null; calLoad?: VnaComplex|null;
  residual?: number; _nonce?: number;
}

export function S7VnaCalBench({preset, onSnapshot}: {preset?:S7Preset; onSnapshot?:(s:S7Preset)=>void}) {
  // True physical VNA error box parameters (starts at G-13 golden benchmark)
  const [e00Mag, setE00Mag] = useState(0.054);
  const [e11Mag, setE11Mag] = useState(0.112);
  const [trackPhaseDeg, setTrackPhaseDeg] = useState(-34.4);
  const [loadRlDb, setLoadRlDb] = useState(60); // 60 dB ~ ideal, 20 dB = defective Load standard!
  const [cableFlexed, setCableFlexed] = useState(false);

  // True DUT Gamma (default G-13: 0.30 ∠ 45° => -10.46 dB)
  const [dutMag, setDutMag] = useState(0.3);
  const [dutPhaseDeg, setDutPhaseDeg] = useState(45);

  // SOL Calibration workflow state
  const [connected, setConnected] = useState<ConnectedPort>('dut');
  const [calShort, setCalShort] = useState<VnaComplex | null>(null);
  const [calOpen, setCalOpen] = useState<VnaComplex | null>(null);
  const [calLoad, setCalLoad] = useState<VnaComplex | null>(null);

  const [lineOnly, setLineOnly] = useState(false);
  const baseErrors = useMemo(() => {
    if (lineOnly) return {
      e00: cPolar(0,0), e11: cPolar(0,0), e10e01: cPolar(10 ** (-4/20),0),
    };
    // Match G-13 exactly when sliders are at default
    const isDefault =
      Math.abs(e00Mag - 0.054) < 0.002 &&
      Math.abs(e11Mag - 0.112) < 0.002 &&
      Math.abs(trackPhaseDeg - -34.4) < 0.2;
    if (isDefault) return DEFAULT_VNA_ERRORS;
    return {
      e00: cPolar(e00Mag, 21.8),
      e11: cPolar(e11Mag, -26.6),
      e10e01: cPolar(0.9, trackPhaseDeg),
    };
  }, [e00Mag, e11Mag, trackPhaseDeg, lineOnly]);

  // Live error box (includes +18° cable flex if toggled after calibration)
  const liveErrors = useMemo(
    () => (cableFlexed ? flexCableErrorTerms(baseErrors, 18) : baseErrors),
    [baseErrors, cableFlexed],
  );

  // Physical Load standard reflection (60 dB = near ideal 0.001; 20 dB = defective 0.10!)
  const actualLoadGamma: VnaComplex = useMemo(() => {
    if (loadRlDb >= 58) return [0, 0];
    return cPolar(Math.pow(10, -loadRlDb / 20), 15);
  }, [loadRlDb]);

  const dutTrue: VnaComplex = useMemo(() => cPolar(dutMag, dutPhaseDeg), [dutMag, dutPhaseDeg]);

  const solvedCal = useMemo(() => {
    if (!calShort || !calOpen || !calLoad) return null;
    return solveSolErrorTerms(calShort, calOpen, calLoad, IDEAL_SOL_STANDARDS);
  }, [calShort, calOpen, calLoad]);

  const isCalibrated = solvedCal !== null;

  // Live raw reading of DUT through liveErrors
  const dutRaw = useMemo(() => rawFromTrueGamma(dutTrue, liveErrors), [dutTrue, liveErrors]);
  const dutCal = useMemo(
    () => (solvedCal ? correctGamma(dutRaw, solvedCal) : null),
    [dutRaw, solvedCal],
  );

  // Measure & store calibration standard at current (current cable position) error box
  const connectAndMeasure = (port: ConnectedPort) => {
    setConnected(port);
    if (port === 'short') {
      setCalShort(rawFromTrueGamma(IDEAL_SOL_STANDARDS.shortStd, liveErrors));
    } else if (port === 'open') {
      setCalOpen(rawFromTrueGamma(IDEAL_SOL_STANDARDS.openStd, liveErrors));
    } else if (port === 'load') {
      setCalLoad(rawFromTrueGamma(actualLoadGamma, liveErrors));
    }
  };

  const quickCompleteSol = () => {
    setCalShort(rawFromTrueGamma(IDEAL_SOL_STANDARDS.shortStd, liveErrors));
    setCalOpen(rawFromTrueGamma(IDEAL_SOL_STANDARDS.openStd, liveErrors));
    setCalLoad(rawFromTrueGamma(actualLoadGamma, liveErrors));
    setConnected('dut');
  };

  const resetCal = () => {
    setCalShort(null);
    setCalOpen(null);
    setCalLoad(null);
    setCableFlexed(false);
    setConnected('dut');
  };

  // A saved session includes the old standards. Replaying it must preserve
  // any error introduced *after* SOL (e.g. moving the cable).
  useEffect(()=>{
    if (!preset) return;
    setE00Mag(preset.e00Mag ?? .054); setE11Mag(preset.e11Mag ?? .112); setTrackPhaseDeg(preset.trackPhaseDeg ?? -34.4);
    setLoadRlDb(preset.loadRlDb ?? 60); setCableFlexed(preset.cableFlexed ?? false);
    setDutMag(preset.dutMag ?? .3); setDutPhaseDeg(preset.dutPhaseDeg ?? 45);
    setLineOnly(preset.lineOnly ?? false); setConnected('dut');
    if ('calShort' in preset) {
      setCalShort(preset.calShort ?? null); setCalOpen(preset.calOpen ?? null); setCalLoad(preset.calLoad ?? null);
    } else if (preset.calibrated) {
      setCalShort(rawFromTrueGamma(IDEAL_SOL_STANDARDS.shortStd, DEFAULT_VNA_ERRORS));
      setCalOpen(rawFromTrueGamma(IDEAL_SOL_STANDARDS.openStd, DEFAULT_VNA_ERRORS));
      const rl=preset.loadRlDb ?? 60;
      setCalLoad(rawFromTrueGamma(rl>=58 ? [0,0] : cPolar(10**(-rl/20),15), DEFAULT_VNA_ERRORS));
    } else resetCal();
  },[preset]);

  // Smith chart coordinate helper
  const sCx = 110;
  const sCy = 110;
  const sR = 92;
  const toSmith = (g: VnaComplex) => [sCx + g[0] * sR, sCy - g[1] * sR];
  const [tX, tY] = toSmith(dutTrue);
  const [rX, rY] = toSmith(dutRaw);
  const [cX, cY] = dutCal ? toSmith(dutCal) : [0, 0];

  const errAfterCal = dutCal ? Math.hypot(dutCal[0] - dutTrue[0], dutCal[1] - dutTrue[1]) : Math.hypot(dutRaw[0] - dutTrue[0], dutRaw[1] - dutTrue[1]);

  useEffect(()=>{
    onSnapshot?.({dutMag,dutPhaseDeg,calibrated:isCalibrated,loadRlDb,e00Mag,e11Mag,trackPhaseDeg,
      cableFlexed,lineOnly,calShort,calOpen,calLoad,residual:errAfterCal});
  },[onSnapshot,dutMag,dutPhaseDeg,isCalibrated,loadRlDb,e00Mag,e11Mag,trackPhaseDeg,cableFlexed,
    lineOnly,calShort,calOpen,calLoad,errAfterCal]);
  const drifted = isCalibrated && errAfterCal > 1e-6;
  const correction = (gamma: number) => {
    if (gamma >= 1 || !Number.isFinite(gamma)) return '需检查反射系数';
    const db = mismatchLossDb(gamma) - mismatchLossDb(.08);
    return (db >= 0 ? '+' : '') + db.toFixed(3) + ' dB';
  };

  return (
    <MathProse>
    <div className="sb wide" id="sb-s7">
      <div className="sb-h">
        <div className="sb-h-l">
          <span className="sb-tag">8.7 · S7</span>
          <span className="sb-title">VNA 单端口 SOL 校准与电缆弯折</span>
        </div>
        <div className="sb-h-r">
          <button type="button" className="ibtn sm on" onClick={quickCompleteSol}>
            一键完成 SOL 校准
          </button>
          <button
            type="button"
            className={`ibtn sm${cableFlexed ? ' on' : ''}`}
            style={{
              borderColor: 'var(--c-warn)',
              color: cableFlexed ? '#fff' : 'var(--c-warn)',
              background: cableFlexed ? 'var(--c-warn)' : 'transparent',
            }}
            onClick={() => setCableFlexed((f) => !f)}
          >
            <Cable size={12} />
            {cableFlexed ? '已弯折电缆 (+18°)' : '弯折电缆 (+18°)'}
          </button>
          <button type="button" className="ibtn sm ghost" onClick={resetCal}>
            <RotateCcw size={13} />
            重置校准
          </button>
        </div>
      </div>

      <HardwareSpecimenStrip
        specimen={SANDBOX_HARDWARE.S7VnaCalBench}
        variant="sandbox"
        liveStatus={`当前端口：${connected === 'dut' ? '待测天线 DUT' : connected.toUpperCase()} · SOL 校准 ${[calShort, calOpen, calLoad].filter(Boolean).length}/3 · 电缆${cableFlexed ? '已弯折 (+18°)' : '稳定'}`}
      />

      <div className="e8-action">
        <div className="e8-row">
          <button type="button" aria-pressed={lineOnly} onClick={()=>{resetCal();setLineOnly(true);setLoadRlDb(60);setDutMag(10**(-.5));setDutPhaseDeg(0)}}>只接单程损耗 2 dB 的电缆</button>
          <button type="button" aria-pressed={!lineOnly} onClick={()=>{resetCal();setLineOnly(false);setLoadRlDb(60);setDutMag(.3);setDutPhaseDeg(45);setE00Mag(.054);setE11Mag(.112);setTrackPhaseDeg(-34.4)}}>恢复三项误差</button>
        </div>
        <output>回波损耗　天线端 {(-cDb(dutTrue)).toFixed(2)} dB　仪器端 {(-cDb(dutRaw)).toFixed(2)} dB　校准后 {dutCal ? (-cDb(dutCal)).toFixed(2)+' dB' : '待接三个标准件'}</output>
        <div aria-live="polite">
          带回 8.6，仍取标准端 |Γ| = 0.08。若误用仪器端读数，失配修正为 {correction(cMag(dutRaw))}。
          {dutCal ? <>按 SOL 后的 |Γ| = {cMag(dutCal).toFixed(3)} 计算，修正为 <strong>{correction(cMag(dutCal))}</strong>。
            {drifted ? '复反射系数仍有残差。先核对标准件和电缆状态，再判断修正是否可信。' : '与本例输入一致，标准端仍需单独核验。'}</> :
            '完成 SOL 后，再与 8.6 使用的修正值比较。'}
        </div>
        <div>{lineOnly?'去程和回程各损失 2 dB。这里忽略电缆相移与其他误差。':'完成校准后再弯折电缆。保持弯折重做 SOL，观察蓝点能否回到真值圈内。'}</div>
      </div>

      {/* Interactive Port Connection Bar (Short / Open / Load / DUT) */}
      <div className="sb-ctrl" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink2)' }}>依次把标准件拧到参考面：</span>
        {(
          [
            ['short', '1. 接短路件 Short (−1)', !!calShort],
            ['open', '2. 接开路件 Open (+1)', !!calOpen],
            ['load', `3. 接负载件 Load (${loadRlDb >= 58 ? '理想' : `−${loadRlDb} dB`})`, !!calLoad],
            ['dut', '4. 接回待测天线 DUT', false],
          ] as const
        ).map(([port, label, done]) => (
          <button
            key={port}
            type="button"
            className={`ibtn sm${connected === port ? ' on' : ''}`}
            onClick={() => connectAndMeasure(port)}
            style={done && connected !== port ? { borderColor: 'var(--c-ok)', color: 'var(--c-ok)' } : undefined}
          >
            {done && <CheckCircle2 size={12} />}
            {label}
          </button>
        ))}
      </div>

      {/* Sliders for Error Box, Defective Load & DUT */}
      <div
        className="sb-ctrl"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 14,
          borderTop: 'none',
          paddingTop: 0,
        }}
      >
        <label className="ctrl-item">
          <div className="ctrl-top" data-no-math="true">
            <span>待测天线真值 |Γ| / 相位</span>
            <span className="num">
              {dutMag.toFixed(2)} ∠ {dutPhaseDeg}° ({(20 * Math.log10(Math.max(dutMag, 1e-4))).toFixed(1)} dB)
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <input type="range" min={0.05} max={0.85} step={0.05} value={dutMag} onChange={(e) => setDutMag(Number(e.target.value))} />
            <input type="range" min={-180} max={180} step={5} value={dutPhaseDeg} onChange={(e) => setDutPhaseDeg(Number(e.target.value))} />
          </div>
        </label>

        <label className="ctrl-item">
          <div className="ctrl-top" data-no-math="true">
            <span>负载标准件品质（劣质负载将污染校准）</span>
            <span className="num" style={{ color: loadRlDb < 35 ? 'var(--c-warn)' : 'var(--c-ok)' }}>
              {loadRlDb >= 58 ? '理想 (∞ dB)' : `回波损耗 ${loadRlDb} dB`}
            </span>
          </div>
          <input
            type="range"
            min={20}
            max={60}
            step={2}
            value={loadRlDb}
            onChange={(e) => {
              const v = Number(e.target.value);
              setLoadRlDb(v);
              if (calLoad) {
                const g = v >= 58 ? ([0, 0] as VnaComplex) : cPolar(Math.pow(10, -v / 20), 15);
                setCalLoad(rawFromTrueGamma(g, liveErrors));
              }
            }}
          />
        </label>

        <label className="ctrl-item">
          <div className="ctrl-top" data-no-math="true">
            <span>方向性 |e₀₀| / 源匹配 |e₁₁|</span>
            <span className="num">
              {cMag(baseErrors.e00).toFixed(3)} · {cMag(baseErrors.e11).toFixed(3)}
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <input type="range" disabled={lineOnly} min={0.01} max={0.18} step={0.005} value={e00Mag} onChange={(e) => setE00Mag(Number(e.target.value))} />
            <input type="range" disabled={lineOnly} min={0.02} max={0.25} step={0.005} value={e11Mag} onChange={(e) => setE11Mag(Number(e.target.value))} />
          </div>
        </label>

        <label className="ctrl-item">
          <div className="ctrl-top" data-no-math="true">
            <span>电缆跟踪相位 ∠e₁₀e₀₁</span>
            <span className="num">{cPhaseDeg(baseErrors.e10e01).toFixed(1)}°</span>
          </div>
          <input type="range" min={-180} max={180} disabled={lineOnly} step={5} value={trackPhaseDeg} onChange={(e) => setTrackPhaseDeg(Number(e.target.value))} />
        </label>
      </div>

      {/* Main Bench: Smith Chart + Live VNA Readouts */}
      <div className="sb-b">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(275px, 1fr))',
            gap: 14,
          }}
        >
          {/* Left: Interactive Smith Chart */}
          <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-ink)' }}>
                史密斯圆图：真值（绿圈）· 原始（橙）· 校准后（蓝）
              </span>
              {!isCalibrated && <span className="raw-badge">原始</span>}
            </div>

            <svg viewBox="0 0 220 220" style={{ width: '100%', maxWidth: 230, height: 'auto', display: 'block', margin: '0 auto' }}>
              {/* Outer |Gamma|=1 circle & resistance circles r = 0.5, 1, 2 */}
              <circle cx={sCx} cy={sCy} r={sR} fill="var(--c-panel)" stroke="var(--c-ink3)" strokeWidth="1.2" />
              <line x1={sCx - sR} y1={sCy} x2={sCx + sR} y2={sCy} stroke="var(--c-rule)" strokeWidth="0.9" />
              {[0.5, 1, 2].map((r) => {
                const rad = sR / (1 + r);
                const cx = sCx + sR - rad;
                return <circle key={r} cx={cx} cy={sCy} r={rad} fill="none" stroke="var(--c-rule)" strokeWidth="0.8" />;
              })}
              {[0.3, 0.6].map((g) => (
                <circle key={g} cx={sCx} cy={sCy} r={sR * g} fill="none" stroke="var(--c-rule)" strokeWidth="0.7" strokeDasharray="2 3" />
              ))}
              {/* Short / Open / Load markers */}
              <text x={sCx - sR + 4} y={sCy - 4} fontSize="9" fill="var(--c-ink3)" fontFamily="var(--font-mono)">S</text>
              <text x={sCx + sR - 11} y={sCy - 4} fontSize="9" fill="var(--c-ink3)" fontFamily="var(--font-mono)">O</text>
              <text x={sCx + 3} y={sCy + 11} fontSize="9" fill="var(--c-ink3)" fontFamily="var(--font-mono)">50Ω</text>

              {/* Connecting vector from Raw to Calibrated */}
              {dutCal && (
                <line x1={rX} y1={rY} x2={cX} y2={cY} stroke="var(--c-beam)" strokeWidth="1.2" strokeDasharray="3 2" />
              )}

              {/* True DUT hollow green ring */}
              <circle cx={tX} cy={tY} r="7.5" fill="none" stroke="var(--c-ok)" strokeWidth="2" />
              {/* Raw uncalibrated point (--c-approx) */}
              <circle cx={rX} cy={rY} r="5" fill="var(--c-approx)" stroke="var(--c-panel)" strokeWidth="1.4" />
              {/* Calibrated point (--c-beam) */}
              {dutCal && (
                <circle cx={cX} cy={cY} r="5" fill="var(--c-beam)" stroke="var(--c-panel)" strokeWidth="1.4" />
              )}
            </svg>
          </div>

          {/* Right: Live VNA Calibration Status & Telemetry */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, justifyContent: 'space-between' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
              <div className="ro">
                <div className="ro-k" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>未校准原始读数</span>
                  <span className="raw-badge">原始</span>
                </div>
                <div className="ro-v num" style={{ fontSize: 14, color: 'var(--c-approx)' }}>
                  {cDb(dutRaw).toFixed(2)} dB
                </div>
                <div className="num" style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                  |Γ_m| = {cMag(dutRaw).toFixed(3)} ∠ {cPhaseDeg(dutRaw).toFixed(1)}°
                </div>
              </div>

              <div className="ro">
                <div className="ro-k">SOL 校准后读数 (± u_c)</div>
                <div
                  className="ro-v num"
                  style={{
                    fontSize: 14,
                    color: !dutCal ? 'var(--c-ink3)' : errAfterCal < 0.015 ? 'var(--c-ok)' : 'var(--c-warn)',
                  }}
                >
                  {dutCal ? `${cDb(dutCal).toFixed(2)} ± 0.18 dB` : '等待 3 件校准'}
                </div>
                <div className="num" style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                  {dutCal
                    ? `|Γ| = ${cMag(dutCal).toFixed(3)} ∠ ${cPhaseDeg(dutCal).toFixed(1)}°`
                    : `已完成 ${[calShort, calOpen, calLoad].filter(Boolean).length} / 3 件`}
                </div>
              </div>

              <div className="ro">
                <div className="ro-k">待测天线真实值</div>
                <div className="ro-v num" style={{ fontSize: 14, color: 'var(--c-ok)' }}>
                  {cDb(dutTrue).toFixed(2)} dB
                </div>
                <div className="num" style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                  残余矢量误差 {errAfterCal.toFixed(4)}
                </div>
              </div>
            </div>

            {/* Diagnostic feedback box */}
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                background: 'var(--c-bg2)',
                border: `1px solid ${drifted ? 'var(--c-warn)' : 'var(--c-rule)'}`,
                fontSize: 12.5,
                lineHeight: '20px',
                color: 'var(--c-ink2)',
              }}
            >
              {drifted && loadRlDb >= 58 ? (
                <span style={{ color: 'var(--c-warn)', fontWeight: 500 }}>
                  校准状态和当前误差不一致。保持当前电缆姿态，重新测三件标准件。
                </span>
              ) : drifted ? (
                <span style={{ color: 'var(--c-warn)', fontWeight: 500 }}>
                  劣质负载污染：校准算法误以为负载标准件是理想 0，把标准件自身的 −{loadRlDb} dB 反射写进了 e₀₀，校准后仍残留 {errAfterCal.toFixed(3)} 的复数误差。
                </span>
              ) : isCalibrated ? (
                <span style={{ color: 'var(--c-ok)', fontWeight: 500 }}>
                  SOL 三项误差已完整解出：|e₀₀| = {cMag(solvedCal.e00).toFixed(3)}，|e₁₁| = {cMag(solvedCal.e11).toFixed(3)}，∠e₁₀e₀₁ = {cPhaseDeg(solvedCal.e10e01).toFixed(1)}°。待测点已精确落回绿色真值圈内！
                </span>
              ) : (
                <span>
                  未校准时，电缆衰减与相位旋转把真实 {cDb(dutTrue).toFixed(1)} dB 的天线扭曲成了 {cDb(dutRaw).toFixed(1)} dB（原始读数）。点击上方三件标准件完成 SOL 校准。
                </span>
              )}
            </div>
          </div>
        </div>


      </div>
    </div>
      </MathProse>
  );
}
