import { Suspense, lazy } from 'react';
import type { MethodId } from '../utils/methodologyTransfer.ts';

const T1ConvolutionStage = lazy(() =>
  import('./T1ConvolutionStage.tsx').then((m) => ({ default: m.T1ConvolutionStage })),
);
const T2CoherenceStage = lazy(() =>
  import('./MethodologyStagesA.tsx').then((m) => ({ default: m.T2CoherenceStage })),
);
const T3ScalePerspectiveStage = lazy(() =>
  import('./MethodologyStagesA.tsx').then((m) => ({ default: m.T3ScalePerspectiveStage })),
);
const T4FourierDualityStage = lazy(() =>
  import('./MethodologyStagesA.tsx').then((m) => ({ default: m.T4FourierDualityStage })),
);
const T5ConservationStage = lazy(() =>
  import('./MethodologyStagesB.tsx').then((m) => ({ default: m.T5ConservationStage })),
);
const T6ParetoStage = lazy(() =>
  import('./MethodologyStagesB.tsx').then((m) => ({ default: m.T6ParetoStage })),
);
const T7OrthogonalModesStage = lazy(() =>
  import('./MethodologyStagesB.tsx').then((m) => ({ default: m.T7OrthogonalModesStage })),
);
const T8UncertaintyStage = lazy(() =>
  import('./MethodologyStagesB.tsx').then((m) => ({ default: m.T8UncertaintyStage })),
);

interface MethodologyInteractiveStageProps {
  methodId: MethodId;
}

export function MethodologyInteractiveStage({
  methodId,
}: MethodologyInteractiveStageProps) {
  const renderStage = () => {
    switch (methodId) {
      case 'T1':
        return <T1ConvolutionStage />;
      case 'T2':
        return <T2CoherenceStage />;
      case 'T3':
        return <T3ScalePerspectiveStage />;
      case 'T4':
        return <T4FourierDualityStage />;
      case 'T5':
        return <T5ConservationStage />;
      case 'T6':
        return <T6ParetoStage />;
      case 'T7':
        return <T7OrthogonalModesStage />;
      case 'T8':
        return <T8UncertaintyStage />;
      default:
        return null;
    }
  };

  return (
    <Suspense
      fallback={
        <div
          style={{
            padding: '28px 16px',
            textAlign: 'center',
            fontFamily: 'var(--f-mono)',
            fontSize: 12,
            color: 'var(--c-ink3)',
          }}
        >
          正在载入方法论交互演示台…
        </div>
      }
    >
      {renderStage()}
    </Suspense>
  );
}
