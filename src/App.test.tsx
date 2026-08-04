// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import App, { EnemyCard } from './App';
import type { EnemyState } from './types';

const trainingEnemy: EnemyState = {
  uid: 'enemy-ui-test',
  defId: 'SLIME',
  name: '測試史萊姆',
  image: '/forest-slime-green-v1.webp',
  deathImage: '/slime-defeated-v1.webp',
  hp: 30,
  maxHp: 30,
  block: 0,
  intentIndex: 0,
  intent: { type: 'attack', amount: 6 },
  polymorphTurns: 0,
};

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
});

afterEach(() => {
  window.localStorage.clear();
});

describe('App 主要操作流程', () => {
  it('可以從主選單進入角色選擇，再開始訓練戰', async () => {
    const { container } = render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /開始訓練戰/ }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: '選擇角色' })).toBeInTheDocument();
    }, { timeout: 1200 });
    await waitFor(() => {
      expect(container.querySelector('.screen-transition')).not.toBeInTheDocument();
    }, { timeout: 1200 });

    fireEvent.click(screen.getByRole('button', { name: '使用秘法使開始' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '結束回合' })).toBeInTheDocument();
      expect(screen.getByRole('region', { name: '敵人' })).toBeInTheDocument();
    }, { timeout: 1200 });
  });
});

describe('敵人受擊演出', () => {
  it('重播受擊特效時保留同一個敵人圖片節點', () => {
    const props = {
      enemy: trainingEnemy,
      selectable: false,
      dragOver: false,
      onTarget: vi.fn(),
    };
    const { container, rerender } = render(<EnemyCard {...props} />);
    const originalImage = container.querySelector('.enemy-art');

    rerender(<EnemyCard {...props} impact={{ key: 1, type: 'fire' }} />);
    expect(container.querySelector('.enemy-art')).toBe(originalImage);
    expect(container.querySelector('.enemy-impact-layer')).toBeInTheDocument();

    rerender(<EnemyCard {...props} impact={{ key: 2, type: 'fire' }} />);
    expect(container.querySelector('.enemy-art')).toBe(originalImage);
    expect(container.querySelector('.enemy-impact-layer')).toBeInTheDocument();
  });
});
