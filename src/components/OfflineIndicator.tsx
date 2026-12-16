import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';

/**
 * Subtle offline banner that renders ONLY when the browser loses network connectivity.
 * Hidden during normal online operation to maintain a clean editorial UI.
 */
export function OfflineIndicator({ compact = false }: { compact?: boolean }) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      className={compact ? 'pwa-offline-pill pwa-offline-compact' : 'pwa-offline-pill'}
      role="status"
      aria-live="polite"
      data-testid="offline-indicator"
    >
      <WifiOff size={14} aria-hidden="true" />
      <span>{compact ? '离线阅读' : '当前处于离线模式 · 全书 12 章正文、双精度仿真与本地学习档案均可正常使用'}</span>
    </div>
  );
}
