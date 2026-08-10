// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { CAMPAIGN_STORAGE_KEY } from './campaign';

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn().mockImplementation(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
  Object.defineProperty(HTMLMediaElement.prototype, 'play', {
    configurable: true,
    value: vi.fn().mockResolvedValue(undefined),
  });
  Object.defineProperty(HTMLMediaElement.prototype, 'pause', {
    configurable: true,
    value: vi.fn(),
  });
  Object.defineProperty(document, 'elementsFromPoint', {
    configurable: true,
    value: () => [],
  });
});

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem(
    CAMPAIGN_STORAGE_KEY,
    JSON.stringify({
      version: 2,
      stageIndex: 0,
      playerHp: 64,
      deckCardIds: ['C_015', 'C_010'],
    }),
  );
});

/** Reproduce a browser click sequence instead of dispatching click alone. */
const realClick = (element: HTMLElement) => {
  const options = { isPrimary: true, button: 0, pointerId: 1, clientX: 0, clientY: 0 };
  fireEvent.pointerDown(element, options);
  fireEvent.pointerUp(element, options);
  fireEvent.click(element);
};

describe('手牌指定目標流程', () => {
  it('逆相拆解可消耗原本因魔力不足而停用的手牌', async () => {
    const { container } = render(<App />);
    const waitForTransition = () =>
      waitFor(() => expect(container.querySelector('.screen-transition')).not.toBeInTheDocument(), {
        timeout: 3000,
      });

    fireEvent.click(screen.getByRole('button', { name: /一般模式/ }));
    await waitFor(() => screen.getByRole('heading', { name: '選擇角色' }), { timeout: 3000 });
    await waitForTransition();

    fireEvent.click(screen.getByRole('button', { name: '使用秘法使開始' }));
    await waitFor(() => screen.getByRole('button', { name: '結束回合' }), { timeout: 3000 });
    await waitForTransition();

    realClick(screen.getByRole('button', { name: /逆相拆解/ }));
    await waitFor(() => expect(screen.getByText('選擇另一張手牌')).toBeInTheDocument());

    const expensiveTarget = screen.getByRole('button', { name: /天降隕石/ });
    expect(expensiveTarget).toBeEnabled();
    realClick(expensiveTarget);

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /天降隕石/ })).not.toBeInTheDocument();
      expect(screen.getByLabelText(/^魔力 /)).toHaveAttribute('aria-label', '魔力 5/3');
    });
  });
});
