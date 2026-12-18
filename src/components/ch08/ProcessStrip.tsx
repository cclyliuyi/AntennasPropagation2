import { Fragment } from 'react';
import { MathProse } from '../RichText.tsx';

export interface ProcessStage {
  id: string;
  label: string;
  sectionId: string;
  criterion: string;
}

export const CH08_PROCESS_STAGES: ProcessStage[] = [
  { id: 'req', label: '1 需求', sectionId: 's8-0', criterion: '多天线吞吐/分集目标' },
  { id: 'spec', label: '2 指标', sectionId: 's8-1', criterion: '手机参照 · ECC ≤ 0.1 · 整机 η ≥ 60%' },
  { id: 'weights', label: '3 赋权', sectionId: 's8-2', criterion: '信号与干扰能否分开' },
  { id: 'sim', label: '4 仿真', sectionId: 's8-3', criterion: '选型与网格收敛' },
  { id: 'chamber', label: '5 暗室', sectionId: 's8-4', criterion: 'R ≥ 2D²/λ · VNA SOL' },
  { id: 'report', label: '6 报告', sectionId: 's8-w', criterion: '带 ± u_c dB 不确定度' },
];

interface ProcessStripProps {
  activeSectionId: string;
  onJump: (sectionId: string) => void;
}

function sectionToStageIndex(secId: string): number {
  if (secId === 's8-0') return 0;
  if (secId === 's8-1') return 1;
  if (secId === 's8-2') return 2;
  if (secId === 's8-3') return 3;
  if (secId === 's8-4' || secId === 's8-5'|| secId === 's8-6'||secId === 'vna-lab') return 4;
  return 5;
}

/**
 * Chapter 8 Engineering Lifecycle Ribbon (Spec §1.3 & §4):
 * Highlights the reader's current station along 需求 → 指标 → 仿真 → 样机 → 暗室 → 报告.
 */
export function ProcessStrip({ activeSectionId, onJump }: ProcessStripProps) {
  const activeIdx = sectionToStageIndex(activeSectionId);

  return (
    <MathProse>
    <nav className="process-strip" aria-label="工程流程带：一副天线的一生">
      <span style={{ color: 'var(--c-ink3)', fontWeight: 500, marginRight: 4, whiteSpace: 'nowrap' }}>
        工程流程
      </span>
      {CH08_PROCESS_STAGES.map((stage, idx) => {
        const isActive = idx === activeIdx;
        const isDone = idx < activeIdx;
        return (
          <Fragment key={stage.id}>
            <button
              type="button"
              className={`process-node${isActive ? ' active' : isDone ? ' done' : ''}`}
              title={`${stage.label}：${stage.criterion}`}
              onClick={() => onJump(stage.sectionId)}
            >
              <span className="dot" />
              <span>{stage.label}</span>
            </button>
            {idx < CH08_PROCESS_STAGES.length - 1 && (
              <span className="process-arrow" aria-hidden="true">→</span>
            )}
          </Fragment>
        );
      })}
    </nav>
      </MathProse>
  );
}
