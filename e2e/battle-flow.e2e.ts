import { expect, test, type Locator } from '@playwright/test';

const visibleCardPoint = (card: Locator) => card.evaluate((element) => {
  const rect = element.getBoundingClientRect();
  const offsets = [0.15, 0.3, 0.5, 0.7, 0.85];

  for (const yOffset of offsets) {
    for (const xOffset of offsets) {
      const x = rect.left + rect.width * xOffset;
      const y = rect.top + rect.height * yOffset;
      const cardAtPoint = document.elementFromPoint(x, y)?.closest('.hand-card-slot');
      if (cardAtPoint === element) return { x, y };
    }
  }

  throw new Error('找不到卡牌目前可操作的可見區域');
});

test('玩家能進入訓練戰，拖曳攻擊牌命中敵人，並把自身牌放到戰場', async ({ page }) => {
  await page.addInitScript(() => {
    let randomCalls = 0;
    Math.random = () => {
      randomCalls += 1;
      return randomCalls <= 12 ? randomCalls / 100 : 0;
    };
    window.localStorage.clear();
  });
  await page.goto('/');

  await page.getByRole('button', { name: /開始訓練戰/ }).click();
  await page.getByRole('heading', { name: '選擇角色' }).waitFor();
  await page.getByRole('button', { name: '使用秘法使開始' }).click();
  await page.getByRole('button', { name: '結束回合' }).waitFor();

  const enemyImage = page.locator('.enemy-art').first();
  await enemyImage.evaluate((element) => {
    (window as typeof window & { __mageboundEnemyImage?: Element }).__mageboundEnemyImage = element;
  });
  const enemy = page.locator('[data-enemy-id]').first();
  const attackCard = page.getByRole('button', { name: /火花，火焰屬性/ }).first();
  const beforeEnemyLabel = await enemy.getAttribute('aria-label');
  const beforeEnemyHp = Number(beforeEnemyLabel?.match(/生命 (\d+)\//)?.[1]);
  expect(beforeEnemyHp).toBeGreaterThan(0);
  await attackCard.evaluate((element) => {
    element.style.zIndex = '9999';
  });
  await attackCard.hover({ force: true, position: { x: 48, y: 10 } });
  await page.waitForTimeout(180);
  const attackPoint = await visibleCardPoint(attackCard);
  const enemyBox = await enemy.boundingBox();
  expect(enemyBox).not.toBeNull();

  await page.mouse.move(attackPoint.x, attackPoint.y);
  await page.mouse.down();
  await expect(page.locator('.aiming-arrow')).toBeAttached();
  await page.mouse.move(enemyBox!.x + enemyBox!.width / 2, enemyBox!.y + enemyBox!.height / 2, { steps: 8 });
  await page.mouse.up();

  await expect(enemy).toHaveAttribute('aria-label', new RegExp(`生命 ${beforeEnemyHp - 6}\\/`));
  await expect(page.locator('.aiming-arrow')).toHaveCount(0);
  await expect(page.locator('.battle-screen')).toHaveAttribute('data-interaction-locked', 'false');
  expect(await enemyImage.evaluate((element) => (
    (window as typeof window & { __mageboundEnemyImage?: Element }).__mageboundEnemyImage === element
  ))).toBe(true);

  const selfCard = page.getByRole('button', { name: /冰鏡轉相，冰霜屬性/ }).first();
  await selfCard.evaluate((element) => {
    element.style.zIndex = '9999';
  });
  await selfCard.hover({ force: true, position: { x: 48, y: 10 } });
  await page.waitForTimeout(180);
  const selfPoint = await visibleCardPoint(selfCard);
  const battlefield = page.locator('.battle-screen');
  const battlefieldBox = await battlefield.boundingBox();
  const topBarBox = await page.locator('.top-bar').boundingBox();
  const handRowBox = await page.locator('.hand-row').boundingBox();
  expect(battlefieldBox).not.toBeNull();
  expect(topBarBox).not.toBeNull();
  expect(handRowBox).not.toBeNull();
  const battlefieldDropY = (topBarBox!.y + topBarBox!.height + handRowBox!.y) / 2;

  await page.mouse.move(selfPoint.x, selfPoint.y);
  await page.mouse.down();
  await expect(page.locator('.aiming-arrow')).toBeAttached();
  await expect(selfCard).toHaveClass(/is-selected/);
  await expect(battlefield).toHaveAttribute('data-aiming-card', 'C_012');
  await expect(battlefield).toHaveAttribute('data-aiming-target', 'self');
  const battlefieldDropPoint = {
    x: battlefieldBox!.x + battlefieldBox!.width * 0.72,
    y: battlefieldDropY,
  };
  await page.evaluate(({ x, y }) => {
    window.dispatchEvent(new PointerEvent('pointermove', {
      bubbles: true,
      clientX: x,
      clientY: y,
      isPrimary: true,
      pointerId: 1,
      pointerType: 'mouse',
    }));
  }, battlefieldDropPoint);
  await expect(battlefield).toHaveClass(/is-battlefield-drop-ready/);
  await page.evaluate(({ x, y }) => {
    window.dispatchEvent(new PointerEvent('pointerup', {
      bubbles: true,
      button: 0,
      clientX: x,
      clientY: y,
      isPrimary: true,
      pointerId: 1,
      pointerType: 'mouse',
    }));
  }, battlefieldDropPoint);
  await page.mouse.up();

  await expect(page.locator('.hero-chibi-block')).toContainText('7');
});

test('逆相拆解能以原本魔力不足的手牌為目標', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.clear();
    window.localStorage.setItem('cardgame.generalCampaign.v2', JSON.stringify({
      version: 2,
      stageIndex: 0,
      playerHp: 64,
      deckCardIds: ['C_015', 'C_010'],
    }));
  });
  await page.goto('/');

  await page.getByRole('button', { name: /一般模式/ }).click();
  await page.getByRole('heading', { name: '選擇角色' }).waitFor();
  await page.getByRole('button', { name: '使用秘法使開始' }).click();
  await page.getByRole('button', { name: '結束回合' }).waitFor();

  await page.getByRole('button', { name: /逆相拆解/ }).click();
  await expect(page.getByText('選擇另一張手牌')).toBeVisible();

  const expensiveTarget = page.getByRole('button', { name: /天降隕石/ });
  await expect(expensiveTarget).toBeEnabled();
  await expensiveTarget.click();

  await expect(expensiveTarget).toHaveCount(0);
  await expect(page.getByLabel(/^魔力 /)).toHaveAttribute('aria-label', '魔力 5/3');
});
