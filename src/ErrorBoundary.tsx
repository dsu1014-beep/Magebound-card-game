import { Component, type ErrorInfo, type ReactNode } from 'react';
import { clearCampaignProgress } from './game/campaign';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  error: Error | null;
}

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Magebound 發生未處理錯誤', error, info);
  }

  private reload = () => {
    window.location.reload();
  };

  private resetProgress = () => {
    clearCampaignProgress();
    window.location.reload();
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <main className="error-screen" role="alert">
        <section className="error-panel">
          <p className="error-kicker">魔法迴路暫時中斷</p>
          <h1>遊戲遇到未預期的錯誤</h1>
          <p>你可以先重新載入；若問題與舊闖關進度有關，再清除進度回到首頁。</p>
          {import.meta.env.DEV && (
            <pre className="error-details">{error.message}</pre>
          )}
          <div className="error-actions">
            <button type="button" onClick={this.reload}>重新載入</button>
            <button type="button" className="secondary" onClick={this.resetProgress}>
              清除闖關進度
            </button>
          </div>
        </section>
      </main>
    );
  }
}
