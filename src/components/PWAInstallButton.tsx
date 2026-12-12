import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, promptInstall } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Never show when already running as an installed standalone app
  if (isInstalled) return null;

  const isIosSafari =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !/CriOS|FxiOS/.test(navigator.userAgent);

  const handleClick = async () => {
    if (isInstallable) {
      await promptInstall();
    } else {
      setShowGuide((v) => !v);
    }
  };

  return (
    <div className="pwa-install-wrap">
      <button
        type="button"
        className={`ibtn sm ghost pwa-install-btn ${compact ? 'is-compact' : ''}`}
        onClick={handleClick}
        title="安装为离线桌面/平板教材应用，无网教室亦可完整运行双精度物理仿真"
        aria-label="安装离线教材应用"
      >
        {isInstallable ? <Download size={14} /> : <Smartphone size={14} />}
        <span>{compact ? '离线版' : isInstallable ? '安装离线应用' : '离线安装指南'}</span>
      </button>

      {showGuide && !isInstallable && (
        <div
          className="pwa-guide-popover"
          role="dialog"
          aria-label="离线教材安装说明"
        >
          <div className="pwa-guide-head">
            <strong>离线无网教室安装指南</strong>
            <button
              type="button"
              className="ibtn sm ghost"
              onClick={() => setShowGuide(false)}
              aria-label="关闭安装指南"
            >
              <X size={13} />
            </button>
          </div>
          <p>
            本教材已内置 Service Worker 与全书 12 章本地双精度计算内核。完成安装后，在地下室、电磁暗室或无网教室均可离线流畅运行。
          </p>
          <ul>
            {isIosSafari ? (
              <li>
                <strong>iPad / iPhone (Safari)：</strong>轻触浏览器顶部/底部的「分享」按钮，选择「添加到主屏幕」。
              </li>
            ) : (
              <>
                <li>
                  <strong>桌面 Chrome / Edge：</strong>点击地址栏右侧的「安装应用」图标，或从浏览器菜单选择「将页面作为应用安装」。
                </li>
                <li>
                  <strong>iPad / iPhone (Safari)：</strong>点击「分享」图标并选择「添加到主屏幕」。
                </li>
              </>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
