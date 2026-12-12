import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  scopeLabel?: string;
  resetKey?: string | number;
  compact?: boolean;
  onReturnHome?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isChunkError: boolean;
}

function detectChunkLoadError(err: Error): boolean {
  const msg = `${err.name || ''} ${err.message || ''}`;
  return /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk|ChunkLoadError/i.test(
    msg,
  );
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
    isChunkError: false,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || '未知运行时异常',
      isChunkError: detectChunkLoadError(error),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    if (typeof console !== 'undefined' && console.error) {
      console.error(`[ErrorBoundary:${this.props.scopeLabel ?? 'app'}]`, error, info.componentStack);
    }
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '', isChunkError: false });
    }
  }

  private handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '', isChunkError: false });
  };

  private handleReload = () => {
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { scopeLabel = '互动模块', compact = false, onReturnHome } = this.props;
    const { isChunkError, errorMessage } = this.state;

    return (
      <section
        role="alert"
        aria-live="assertive"
        style={{
          margin: compact ? '12px 0' : '48px auto',
          maxWidth: compact ? '100%' : 640,
          padding: compact ? '18px 20px' : '28px 30px',
          background: 'var(--c-panel, #FFFFFF)',
          color: 'var(--c-ink, #1A1D23)',
          border: '1px solid var(--c-rule2, #CFCBC1)',
          borderTop: '3px solid var(--c-warn, #D12C2C)',
          borderRadius: 8,
          fontFamily: 'var(--f-ui, system-ui, sans-serif)',
        }}
      >
        <div
          style={{
            fontFamily: 'var(--f-mono, monospace)',
            fontSize: 11,
            letterSpacing: '0.06em',
            color: 'var(--c-warn, #D12C2C)',
            marginBottom: 6,
            textTransform: 'uppercase',
          }}
        >
          RUNTIME RECOVERY · {scopeLabel}
        </div>
        <h3 style={{ margin: '0 0 8px', fontSize: compact ? 15 : 18, lineHeight: 1.4 }}>
          {isChunkError
            ? '章节模块资源载入中断'
            : `${scopeLabel}渲染时遇到临时异常`}
        </h3>
        <p
          style={{
            margin: '0 0 14px',
            fontSize: 13.5,
            lineHeight: 1.65,
            color: 'var(--c-ink2, #555B68)',
          }}
        >
          {isChunkError
            ? '可能是教室网络波动或教材刚发布新版本导致分块脚本失效。您的本地学习进度已安全保留，点击重试或刷新即可恢复。'
            : '您的本地阅读进度与实验档案未受影响，可尝试重新载入当前模块或返回全书扉页。'}
        </p>
        {errorMessage && (
          <pre
            style={{
              margin: '0 0 16px',
              padding: '8px 10px',
              background: 'var(--c-sunk, #F4F2EC)',
              borderRadius: 4,
              fontSize: 11.5,
              fontFamily: 'var(--f-mono, monospace)',
              color: 'var(--c-ink2, #555B68)',
              overflowX: 'auto',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {errorMessage}
          </pre>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="ibtn"
            onClick={this.handleRetry}
            style={{
              padding: '7px 14px',
              borderRadius: 6,
              border: '1px solid var(--c-ink, #1A1D23)',
              background: 'var(--c-ink, #1A1D23)',
              color: 'var(--c-panel, #FFFFFF)',
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            重试当前模块
          </button>
          <button
            type="button"
            className="ibtn ghost"
            onClick={this.handleReload}
            style={{
              padding: '7px 14px',
              borderRadius: 6,
              border: '1px solid var(--c-rule2, #CFCBC1)',
              background: 'transparent',
              color: 'var(--c-ink, #1A1D23)',
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            刷新页面
          </button>
          {onReturnHome && (
            <button
              type="button"
              className="ibtn ghost"
              onClick={() => {
                this.handleRetry();
                onReturnHome();
              }}
              style={{
                padding: '7px 14px',
                borderRadius: 6,
                border: '1px solid var(--c-rule2, #CFCBC1)',
                background: 'transparent',
                color: 'var(--c-ink, #1A1D23)',
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              返回全书扉页
            </button>
          )}
        </div>
      </section>
    );
  }
}
