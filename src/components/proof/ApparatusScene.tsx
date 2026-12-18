import { getLessonScene, LESSON_SCENES, type LessonSceneSpec } from './lessonScenes.ts';
import { sectionForActivity } from '../../data/ch01Outline.ts';
import { renderWaveScene } from './scenesWave.tsx';
import { renderSystemScene } from './scenesSystem.tsx';

export { getLessonScene, LESSON_SCENES, type LessonSceneSpec };

function clamp01(v: number) {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.5));
}

export function ApparatusScene({
  lessonId,
  x,
  normX,
  result,
  inputLabel = '',
  inputVal = '',
  midLabel = '',
  midVal = '',
  outputLabel = '',
  outputVal = '',
  hideOutput = false,
  compact = false,
  minimal = false,
}: {
  lessonId: string;
  x: number;
  normX: number;
  result: number;
  inputLabel?: string;
  inputVal?: string;
  midLabel?: string;
  midVal?: string;
  outputLabel?: string;
  outputVal?: string;
  hideOutput?: boolean;
  compact?: boolean;
  minimal?: boolean;
}) {
  const spec = getLessonScene(lessonId);
  const t = clamp01(normX);
  const sceneProps = {
    kind: spec.kind,
    variant: spec.variant,
    x,
    t,
    result,
    hideOutput,
  };
  const svgContent = renderWaveScene(sceneProps) ?? renderSystemScene(sceneProps);

  if (minimal) {
    return (
      <div className="iq-trace-scene">
        <svg viewBox="0 0 500 222" role="img" aria-label={`§${sectionForActivity(lessonId)} 物理示意：${spec.device}`}>
          {svgContent}
        </svg>
      </div>
    );
  }

  return (
    <div className={compact ? 'dv-apparatus dv-apparatus-compact' : 'dv-apparatus'}>
      <div className="dv-apparatus-head">
        <strong>{spec.device}</strong>
        <span>{spec.sceneHint}</span>
      </div>
      <svg
        viewBox="0 0 500 222"
        role="img"
        aria-label={`§${sectionForActivity(lessonId)} 物理装置示意：${spec.device}`}
      >
        {svgContent}
      </svg>
      {!compact && inputLabel && (
        <div className="dv-apparatus-flow">
          <span>
            输入 <b>{inputLabel.split(' / ')[0]}</b> = <em>{inputVal}</em>
          </span>
          <i>→</i>
          <span>
            中间量 <b>{midLabel.split(' / ')[0]}</b> = <em>{midVal}</em>
          </span>
          <i>→</i>
          <span>
            结论 <b>{outputLabel.split(' / ')[0]}</b> = <em>{hideOutput ? '?' : outputVal}</em>
          </span>
        </div>
      )}
    </div>
  );
}
