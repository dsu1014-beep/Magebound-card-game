// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppErrorBoundary } from './ErrorBoundary';

const BrokenScreen = () => {
  throw new Error('測試用畫面錯誤');
};

describe('AppErrorBoundary', () => {
  afterEach(() => vi.restoreAllMocks());

  it('子畫面崩潰時顯示可恢復的錯誤訊息', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    render(
      <AppErrorBoundary>
        <BrokenScreen />
      </AppErrorBoundary>,
    );

    expect(screen.getByRole('heading', { name: '遊戲遇到未預期的錯誤' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '重新載入' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '清除闖關進度' })).toBeInTheDocument();
    expect(screen.getByText('測試用畫面錯誤')).toBeInTheDocument();
  });
});
