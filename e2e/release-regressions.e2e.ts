import { expect, test, type Locator, type Page } from '@playwright/test';

const storageKey = 'cardgame.generalCampaign.v2';

async function openCampaign(page: Page, deckCardIds: string[], stageIndex = 0, playerHp = 30) {
  await page.addInitScript(({ storageKey, deckCardIds, stageIndex, playerHp }) => {
    localStorage.setItem(storageKey, JSON.stringify({
      version: 2, characterId: 'arcane-mage', deckCardIds, stageIndex, playerHp,
    }));
  }, { storageKey, deckCardIds, stageIndex, playerHp });
  await page.goto('/');
  await page.getByRole('button', { name: /一般模式/ }).click();
  await page.getByRole('heading', { name: '選擇角色' }).waitFor();
  await expect(page.locator('.screen-transition')).toHaveCount(0);
}

async function startBattle(page: Page) {
  await page.getByRole('button', { name: '使用秘法使開始' }).click();
  await expect(page.getByRole('button', { name: '結束回合' })).toBeEnabled();
  await expect(page.locator('.screen-transition')).toHaveCount(0);
}

const center = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (!box) throw new Error('找不到操作目標');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

test.describe('觸控出牌', () => {
  test.use({ hasTouch: true, isMobile: true });

  test('手指可以把火花拖向敵人並扣除生命', async ({ page }) => {
    await openCampaign(page, ['C_001']);
    await startBattle(page);
    const enemy = page.locator('[data-enemy-id]').first();
    const card = page.getByRole('button', { name: /^火花，/ });
    const from = await center(card);
    const to = await center(enemy);
    const touch = await page.context().newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    await expect(page.locator('.aiming-arrow')).toBeVisible();
    for (let step = 1; step <= 5; step += 1) {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{
        x: from.x + (to.x - from.x) * step / 5,
        y: from.y + (to.y - from.y) * step / 5,
      }] });
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(enemy).toHaveAccessibleName(/生命 24\/30/);
    await expect(card).toHaveCount(0);
  });

  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
    test(`直向 ${viewport.width}×${viewport.height} 能看見並點選第四關的三個敵人`, async ({ page }) => {
      test.setTimeout(60_000);
      await page.setViewportSize(viewport);
      await openCampaign(page, ['C_001', 'C_001', 'C_001'], 3);
      await startBattle(page);
      const enemies = page.locator('[data-enemy-id]');
      const battle = page.locator('.battle-screen');
      await expect(enemies).toHaveCount(3);
      await expect(page.getByRole('button', { name: '離開戰鬥，回到主選單' })).toBeInViewport({ ratio: 1 });
      await expect(page.getByRole('button', { name: /音樂/ })).toBeInViewport({ ratio: 1 });
      await expect(page.getByRole('button', { name: /全螢幕/ })).toBeInViewport({ ratio: 1 });
      const endTurn = page.getByRole('button', { name: '結束回合' });
      await expect(endTurn).toBeInViewport({ ratio: 0.999 });
      const hand = page.locator('.hand-card-slot');
      const mana = page.getByLabel(/^魔力 /);
      await expect(mana).toBeInViewport({ ratio: 1 });
      const playerHealth = page.getByRole('progressbar', { name: '玩家生命' });
      await expect(playerHealth).toBeInViewport({ ratio: 1 });
      const healthBox = await playerHealth.boundingBox();
      expect(healthBox).not.toBeNull();
      expect(await hand.evaluateAll((cards) => Math.min(...cards.map((card) => card.getBoundingClientRect().top))))
        .toBeGreaterThanOrEqual(healthBox!.y + healthBox!.height);
      for (const enemy of await enemies.all()) {
        await expect(enemy).toBeInViewport({ ratio: 1 });
        const hpBar = enemy.getByRole('progressbar');
        await expect(hpBar).toBeInViewport({ ratio: 1 });
        await expect(enemy.locator('.intent-pill')).toBeInViewport({ ratio: 1 });
        const hp = Number(await hpBar.getAttribute('aria-valuenow'));
        await page.getByRole('button', { name: /^火花，/ }).last().tap();
        await expect(enemy).toBeEnabled();
        await enemy.tap();
        await expect(hpBar).toHaveAttribute('aria-valuenow', String(hp - 6));
        await expect(battle).toHaveAttribute('data-interaction-locked', 'false');
      }
      await endTurn.tap();
      await expect(page.locator('.battle-turn strong')).toHaveText('2');
    });
  }

  test('手機橫向顯示旋轉提示，回到直向可接續戰鬥', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openCampaign(page, ['C_001', 'C_002']);
    await startBattle(page);
    const enemy = page.locator('[data-enemy-id]').first();
    await page.getByRole('button', { name: /^火花，/ }).tap();
    await expect(enemy).toBeEnabled();
    await enemy.tap();
    await expect(enemy).toHaveAccessibleName(/生命 24\/30/);
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.getByText('請將手機轉回直向')).toBeVisible();
    await expect(page.getByRole('button', { name: '結束回合' })).toBeHidden();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByText('請將手機轉回直向')).toBeHidden();
    await expect(enemy).toHaveAccessibleName(/生命 24\/30/);
    await expect(page.getByRole('button', { name: '結束回合' })).toBeEnabled();
    await expect(page.getByRole('button', { name: /^冰盾術，/ })).toBeVisible();
  });
});

test('可重新點選或按 Esc 取消手牌目標，手牌和法力不變', async ({ page }) => {
  await openCampaign(page, ['C_015', 'C_002']);
  await startBattle(page);
  const card = page.getByRole('button', { name: /^逆相拆解，/ });
  const hint = page.getByText('選擇另一張手牌');
  await card.click();
  await expect(hint).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(hint).toHaveCount(0);
  await card.click();
  await expect(hint).toBeVisible();
  await card.click();
  await expect(hint).toHaveCount(0);
  await expect(page.locator('.hand-card-slot')).toHaveCount(2);
  await expect(page.getByLabel(/^魔力 /)).toHaveAttribute('aria-label', '魔力 3/3');
});

test('沒有另一張手牌時，不能選取延遲施法', async ({ page }) => {
  await openCampaign(page, ['C_016']);
  await startBattle(page);
  await expect(page.getByRole('button', { name: /^延遲施法，/ })).toBeDisabled();
});

for (const exit of ['離開戰鬥，回到主選單', '回主選單']) {
  test(`戰役戰敗後從「${exit}」返回會清除進度`, async ({ page }) => {
    await openCampaign(page, ['C_002', 'C_002', 'C_003'], 2, 1);
    await startBattle(page);
    await page.getByRole('button', { name: '結束回合' }).click();
    await expect(page.getByRole('heading', { name: '戰敗' })).toBeVisible();
    await page.getByRole('button', { name: exit, exact: true }).press('Enter');
    await expect(page.getByRole('button', { name: '開始五關一般模式' })).toBeVisible();
    expect(await page.evaluate((key) => localStorage.getItem(key), storageKey)).toBeNull();
  });
}

test('戰役進行中離開仍可繼續該關', async ({ page }) => {
  await openCampaign(page, ['C_002'], 2);
  await startBattle(page);
  await page.getByRole('button', { name: '離開戰鬥，回到主選單' }).click();
  await expect(page.getByRole('button', { name: '繼續一般模式第 3 關' })).toBeVisible();
  expect(await page.evaluate((key) => !!localStorage.getItem(key), storageKey)).toBe(true);
});

test('擊敗最終關首領後返回主選單，不能繼續已完成的戰役', async ({ page }) => {
  await openCampaign(page, Array(12).fill('C_007'), 4, 64);
  await startBattle(page);
  const battle = page.locator('.battle-screen');
  const boss = page.locator('[data-enemy-id]').first();
  const endTurn = page.getByRole('button', { name: '結束回合' });

  const attacksByTurn = [1, 1, 1, 2, 2];
  for (const [turn, attacks] of attacksByTurn.entries()) {
    for (let attack = 0; attack < attacks; attack += 1) {
      const hand = page.locator('.hand-card-slot:enabled');
      const point = await hand.evaluateAll((cards) => {
        for (const card of cards) {
          const { top, left, width, height } = card.getBoundingClientRect();
          for (const fraction of [0.15, 0.3, 0.45]) {
            const x = left + width / 2;
            const y = top + height * fraction;
            if (document.elementFromPoint(x, y)?.closest('.hand-card-slot') === card) return { x, y };
          }
        }
        return null;
      });
      if (!point) throw new Error('找不到可拖曳的爆炎火球');
      const target = await center(boss);
      const handCount = await page.locator('.hand-card-slot').count();
      await page.mouse.move(point.x, point.y);
      await page.mouse.down();
      await page.mouse.move(target.x, target.y, { steps: 4 });
      await page.mouse.up();
      await expect(page.locator('.hand-card-slot')).toHaveCount(handCount - 1);
      await expect(battle).toHaveAttribute('data-interaction-locked', 'false');
    }
    if (turn + 1 < attacksByTurn.length) {
      await endTurn.click();
      await expect(battle).toHaveAttribute('data-interaction-locked', 'false');
    }
  }

  await expect(page.getByRole('heading', { name: '戰線勝利' })).toBeVisible();
  await page.getByRole('button', { name: '離開戰鬥，回到主選單' }).press('Enter');
  await expect(page.getByRole('button', { name: '開始五關一般模式' })).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), storageKey)).toBeNull();
});

test('鍵盤聚焦手牌後，戰鬥頂部仍在畫面內', async ({ page }) => {
  await openCampaign(page, ['C_001', 'C_002']);
  await startBattle(page);
  await page.locator('.hand-card-slot').first().focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('.hand-card-slot').last()).toBeFocused();
  await expect(page.locator('.battle-screen')).toHaveJSProperty('scrollTop', 0);
  await expect(page.getByRole('button', { name: '離開戰鬥，回到主選單' })).toBeInViewport();
});

test('鍵盤可以取消選牌、選擇敵人並出牌，也能確認自身牌', async ({ page }) => {
  await openCampaign(page, ['C_001', 'C_002']);
  await startBattle(page);
  const spark = page.getByRole('button', { name: /^火花，/ });
  const shield = page.getByRole('button', { name: /^冰盾術，/ });
  const enemy = page.locator('[data-enemy-id]').first();
  await spark.press('Enter');
  await expect(spark).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(spark).toHaveAttribute('aria-pressed', 'false');
  await spark.press('Space');
  await page.keyboard.press('Tab');
  await expect(enemy).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(enemy).toHaveAccessibleName(/生命 24\/30/);
  await expect(shield).toBeEnabled();
  await shield.press('Enter');
  await expect(shield).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Space');
  await expect(shield).toHaveCount(0);
  await expect(page.locator('.hero-chibi-block')).toHaveText('7');
});

test('滑鼠可以點選攻擊牌、再點敵人出牌', async ({ page }) => {
  await openCampaign(page, ['C_001']);
  await startBattle(page);
  await page.getByRole('button', { name: /^火花，/ }).click();
  const enemy = page.locator('[data-enemy-id]').first();
  await enemy.click();
  await expect(enemy).toHaveAccessibleName(/生命 24\/30/);
});

test('角色選單只有目前選取的角色顯示徽章', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /開始訓練戰/ }).click();
  const mage = page.getByRole('button', { name: /^秘法使，/ });
  const necromancer = page.getByRole('button', { name: /^死靈法師，/ });
  await expect(mage.getByText('已選擇')).toBeVisible();
  await expect(necromancer.getByText('已選擇')).toBeHidden();
  await necromancer.click();
  await expect(necromancer.getByText('已選擇')).toBeVisible();
  await expect(mage.getByText('已選擇')).toBeHidden();
});

for (const viewport of [{ width: 844, height: 390 }, { width: 932, height: 430 }]) {
  test(`橫向 ${viewport.width}×${viewport.height} 的角色選單可以開始戰鬥`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openCampaign(page, ['C_001']);
    await startBattle(page);
  });
}
