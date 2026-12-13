import { expect, test, type Locator, type Page } from '@playwright/test';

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

const startNecromancer = async (page: Page, mode: 'training' | 'campaign') => {
  await page.goto('/');
  await page.getByRole('button', { name: mode === 'training' ? /開始訓練戰/ : /開始五關一般模式/ }).click();
  await page.getByRole('button', { name: /^死靈法師，/ }).click();
  await page.evaluate(() => {
    // A battle with one enemy uses 12 random values for art and IDs, then nine for shuffle.
    const rolls = Array<number>(12).fill(0.99);
    let seed = 10;
    for (let index = 0; index < 9; index += 1) {
      seed = (1664525 * seed + 1013904223) >>> 0;
      rolls.push(seed / 4294967296);
    }
    let nextRoll = 0;
    Math.random = () => rolls[nextRoll++ % rolls.length];
  });
  await page.getByRole('button', { name: '使用死靈法師開始' }).click();
  await expect(page.getByLabel(/^魔力 /)).toHaveAttribute('aria-label', '魔力 4/4');
  await expect(page.locator('.screen-transition')).toHaveCount(0);
  await page.evaluate(() => { Math.random = () => 0.99; });
};

const playNecromancerCard = async (page: Page, name: RegExp, target?: Locator) => {
  const card = page.getByRole('button', { name }).first();
  await card.evaluate((element) => { element.style.zIndex = '9999'; });
  await card.hover({ force: true, position: { x: 48, y: 10 } });
  await expect(card).toBeEnabled();
  const start = await visibleCardPoint(card);
  const end = target ? await centerOf(target) : { x: 1040, y: 290 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await expect(page.locator('.aiming-arrow')).toBeAttached();
  await page.mouse.move(end.x, end.y, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('.battle-screen')).toHaveAttribute('data-interaction-locked', 'false');
};

const centerOf = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (!box) throw new Error('找不到可操作的目標');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const dragSkeleton = async (page: Page, skeleton: Locator, end: { x: number; y: number }, cancel = false) => {
  const start = await centerOf(skeleton);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await expect(page.locator('.skeleton-aiming-arrow')).toBeAttached();
  await page.mouse.move(end.x, end.y, { steps: 4 });
  if (cancel) {
    await page.evaluate(({ x, y }) => {
      window.dispatchEvent(new PointerEvent('pointercancel', {
        clientX: x, clientY: y, isPrimary: true, pointerId: 1, pointerType: 'mouse',
      }));
    }, end);
    await expect(page.locator('.skeleton-aiming-arrow')).toHaveCount(0);
  }
  await page.mouse.up();
  await expect(page.locator('.skeleton-aiming-arrow')).toHaveCount(0);
  await expect(page.locator('.battle-screen')).toHaveAttribute('data-interaction-locked', 'false');
};

const startNecromancerWithSummonDeck = async (page: Page) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('cardgame.generalCampaign.v2', JSON.stringify({
      version: 2,
      characterId: 'necromancer',
      stageIndex: 0,
      playerHp: 60,
      deckCardIds: Array(10).fill('C_020'),
    }));
    Math.random = () => 0.99;
  });
  await page.goto('/');
  await page.getByRole('button', { name: '繼續一般模式第 1 關' }).click();
  await page.getByRole('button', { name: '使用死靈法師開始' }).click();
  await expect(page.getByLabel(/^魔力 /)).toHaveAttribute('aria-label', '魔力 4/4');
  await expect(page.locator('.screen-transition')).toHaveCount(0);
};

test('一至四隻骷髏在桌面與手機畫面的站位都不與主角重疊', async ({ page }) => {
  const desktop = { width: 1536, height: 864 };
  const mobile = { width: 390, height: 844 };
  await page.setViewportSize(desktop);
  await startNecromancerWithSummonDeck(page);

  for (const count of [1, 2, 3, 4]) {
    await page.setViewportSize(desktop);
    await playNecromancerCard(page, /^喚起骸骨，/);
    await expect(page.locator('[data-skeleton-id]')).toHaveCount(count);
    await expect(page.locator('[data-necromancer-effect="raise-skeleton"] img').last()).toBeVisible();

    for (const viewport of [desktop, mobile]) {
      await page.setViewportSize(viewport);
      const lineup = await page.locator('.hero-chibi-stage, [data-skeleton-id]').evaluateAll((elements) =>
        elements.map((element) => {
          const { left, right } = element.getBoundingClientRect();
          return { left, right };
        }).sort((a, b) => a.left - b.left),
      );
      expect(lineup).toHaveLength(count + 1);
      expect(lineup[0].left).toBeGreaterThanOrEqual(0);
      expect(lineup.at(-1)?.right).toBeLessThanOrEqual(viewport.width);
      for (let index = 1; index < lineup.length; index += 1) {
        expect(lineup[index].left, `${viewport.width}px、${count} 隻骷髏`).toBeGreaterThan(lineup[index - 1].right);
      }
    }
  }

  await page.setViewportSize(desktop);
  await page.getByRole('button', { name: '結束回合' }).click();
  await expect(page.locator('.battle-screen')).toHaveAttribute('data-interaction-locked', 'false');
  await playNecromancerCard(page, /^喚起骸骨，/);
  const replacement = page.getByRole('dialog', { name: '選擇要替換的骷髏' });
  await expect(replacement).toContainText('替換時對全體敵人造成 3 點傷害');
});

test('骷髏受擊會震動，致命一擊震動結束後才顯示戰敗圖並淡出', async ({ page }) => {
  await startNecromancer(page, 'training');
  await playNecromancerCard(page, /^喚起骸骨，/);
  const standing = page.locator('[data-skeleton-id]');
  const before = await centerOf(standing);

  await page.evaluate(() => {
    Math.random = () => 0;
    document.addEventListener('animationstart', ({ animationName, target }) => {
      if (animationName === 'skeleton-hit' && target instanceof HTMLImageElement) {
        const fatal = target.closest('.is-defeated') !== null;
        if (target.getAttribute('src') === '/skeleton-necromancer-v1.png') {
          performance.mark(fatal ? 'skeleton:fatal-hit' : 'skeleton:hit');
        }
      }
      if (animationName === 'skeleton-defeat-fade') performance.mark('skeleton:defeat');
    });
    document.addEventListener('animationend', ({ animationName, target }) => {
      if (animationName === 'skeleton-hit' && target instanceof Element && target.closest('.is-defeated')) {
        performance.mark('skeleton:fatal-hit-end');
      }
    });
  });
  const stages = () => page.evaluate(() => performance.getEntriesByType('mark')
    .filter(({ name }) => name.startsWith('skeleton:')).map(({ name }) => name));

  const endTurn = page.getByRole('button', { name: '結束回合' });
  await endTurn.click();
  await expect(standing.locator('strong')).toHaveText('2/6');
  await expect.poll(stages).toEqual(['skeleton:hit']);

  await endTurn.click();
  await expect(standing.locator('strong')).toHaveText('2/6');
  await endTurn.click();

  await expect(standing).toHaveCount(0);
  const defeated = page.getByRole('img', { name: '骷髏士兵戰敗' });
  await expect(defeated).toHaveAttribute('src', '/skeleton-necromancer-defeated-v1.png');
  await expect(defeated).toBeVisible();
  await expect.poll(stages).toEqual(['skeleton:hit', 'skeleton:fatal-hit', 'skeleton:fatal-hit-end', 'skeleton:defeat']);
  expect(await defeated.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  const after = await centerOf(defeated);
  expect(after.x).toBeCloseTo(before.x);
  expect(after.y).toBeCloseTo(before.y);
  await expect(defeated).toHaveCount(0);
});

test('骷髏和怪物衝向正確目標，出發時血量未變，到達後才扣血', async ({ page }) => {
  await startNecromancer(page, 'training');
  await playNecromancerCard(page, /^喚起骸骨，/);
  const unit = page.locator('[data-skeleton-id]');
  const enemy = page.locator('[data-enemy-id]').first();
  const enemyHealth = enemy.getByRole('progressbar');
  const playerHealth = page.getByRole('progressbar', { name: '玩家生命' });

  await page.evaluate(() => {
    const field = document.querySelector('.battle-screen')!;
    new MutationObserver((records) => {
      for (const { target } of records) {
        if (!(target instanceof HTMLImageElement) || !target.classList.contains('is-lunging')) continue;
        const effect = target.getAnimations().map((animation) => animation.effect)
          .find((item): item is KeyframeEffect => item instanceof KeyframeEffect && 'translate' in item.getKeyframes()[0]);
        if (!effect) continue;
        const [dx, dy] = String(effect.getKeyframes().at(-1)?.translate).split(' ').map(Number.parseFloat);
        const rect = target.getBoundingClientRect();
        performance.mark('battle-lunge', { detail: {
          source: target.classList.contains('skeleton-art') ? 'skeleton' : 'enemy',
          destinationX: rect.left + rect.width / 2 + dx,
          dy,
          enemyHp: field.querySelector('.enemy-health .meter')?.getAttribute('aria-valuenow'),
          skeletonHp: field.querySelector('[data-skeleton-id] strong')?.textContent,
          playerHp: field.querySelector('.hero-health-bar .meter-hp')?.getAttribute('aria-valuenow'),
        } });
      }
    }).observe(field, { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  const lunges = () => page.evaluate(() => performance.getEntriesByName('battle-lunge')
    .map((entry) => (entry as PerformanceMark).detail));

  const enemyCenter = await centerOf(enemy.locator('.enemy-art'));
  await dragSkeleton(page, unit, enemyCenter);
  await expect(enemyHealth).toHaveAttribute('aria-valuenow', '38');
  const [skeletonAttack] = await lunges();
  expect(skeletonAttack).toMatchObject({ source: 'skeleton', enemyHp: '42' });
  expect(skeletonAttack.destinationX).toBeCloseTo(enemyCenter.x, 0);
  expect(skeletonAttack.dy).toBeLessThan(0);

  await page.setViewportSize({ width: 390, height: 844 });
  const skeletonCenter = await centerOf(unit.locator('.skeleton-art'));
  await page.evaluate(() => { Math.random = () => 0; });
  const endTurn = page.getByRole('button', { name: '結束回合' });
  await endTurn.click();
  await expect(unit.locator('strong')).toHaveText('2/6');
  await expect(playerHealth).toHaveAttribute('aria-valuenow', '60');
  const [, attackOnSkeleton] = await lunges();
  expect(attackOnSkeleton).toMatchObject({ source: 'enemy', skeletonHp: '6/6' });
  expect(attackOnSkeleton.destinationX).toBeCloseTo(skeletonCenter.x, 0);
  expect(attackOnSkeleton.dy).toBeGreaterThan(0);

  await endTurn.click();
  await page.evaluate(() => { Math.random = () => 0.99; });
  const heroCenter = await centerOf(page.locator('.hero-chibi'));
  await endTurn.click();
  await expect(playerHealth).toHaveAttribute('aria-valuenow', '56');
  const [, , attackOnHero] = await lunges();
  expect(attackOnHero).toMatchObject({ source: 'enemy', playerHp: '60' });
  expect(attackOnHero.destinationX).toBeCloseTo(heroCenter.x, 0);
  expect(attackOnHero.dy).toBeGreaterThan(0);
  await expect(page.locator('.is-lunging')).toHaveCount(0);
});

test('玩家視角 UI/UX：看清卡牌說明、讀取戰況並在手機上完成操作', async ({ page }, testInfo) => {
  const attachView = async (name: string) => {
    await testInfo.attach(name, { body: await page.screenshot(), contentType: 'image/png' });
  };
  const expectInsideViewport = async (target: Locator, label: string) => {
    await expect(target, `UI/UX：${label}應顯示`).toBeVisible();
    await expect.poll(() => target.evaluate((element) => {
      const { left, top, right, bottom } = element.getBoundingClientRect();
      return left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight;
    }), { message: `UI/UX：${label}應完整位於畫面內` }).toBe(true);
  };
  const expectNoOverlap = async (target: Locator, neighbors: Locator, label: string) => {
    const box = await target.boundingBox();
    if (!box) throw new Error(`UI/UX：${label}，找不到要檢查的元件`);
    const overlaps = await neighbors.evaluateAll((elements, targetBox) => elements.some((element) => {
      const { left, top, right, bottom } = element.getBoundingClientRect();
      return left < targetBox.x + targetBox.width && right > targetBox.x
        && top < targetBox.y + targetBox.height && bottom > targetBox.y;
    }), box);
    expect.soft(overlaps, `UI/UX：${label}`).toBe(false);
  };

  await page.addInitScript(() => {
    const observeHit = new MutationObserver(() => {
      if (document.querySelector('.hero-chibi-stage.is-hit')) performance.mark('ux-hero-hit');
    });
    observeHit.observe(document, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true });
  });

  await test.step('桌面進入訓練戰並從畫面讀取卡牌', async () => {
    await page.setViewportSize({ width: 1536, height: 864 });
    await startNecromancer(page, 'training');
    const health = page.getByRole('progressbar', { name: '玩家生命' });
    await expectInsideViewport(health, '玩家生命條');
    await expect(health).toHaveText('60/60');
    const openingHits = await page.evaluate(() => performance.getEntriesByName('ux-hero-hit').length);
    expect.soft(openingHits, 'UI/UX：滿血進場應呈現待機，未受傷時不可播放受擊').toBe(0);

    const card = page.getByRole('button', { name: /^喚起骸骨，/ }).first();
    const point = await visibleCardPoint(card);
    await page.mouse.move(point.x, point.y);
    await expectInsideViewport(card.locator('.card-title-row strong'), '滑鼠停留時的卡名');
    await expect.poll(() => card.locator('.card-description').evaluate((description) => {
      const cardFace = description.closest('.hand-card');
      if (!cardFace) return false;
      const frame = cardFace.getBoundingClientRect();
      const text = document.createRange();
      text.selectNodeContents(description);
      const lines = Array.from(text.getClientRects());
      return lines.length > 0 && lines.every(({ left, top, right, bottom }) =>
        left >= Math.max(0, frame.left) && top >= Math.max(0, frame.top)
        && right <= Math.min(innerWidth, frame.right) && bottom <= Math.min(innerHeight, frame.bottom),
      );
    }), { message: 'UI/UX：展開的卡牌說明文字不應被卡框或視窗裁切' }).toBe(true);
    await attachView('desktop-card.png');

    await page.mouse.down();
    await expect(page.locator('.aiming-arrow')).toBeVisible();
    await page.mouse.move(1060, 290, { steps: 4 });
    await expect(page.locator('.battle-screen')).toHaveClass(/is-battlefield-drop-ready/);
    await page.mouse.up();
    await expect(page.locator('[data-skeleton-id]')).toHaveCount(1);
    await expect(page.locator('.battle-screen')).toHaveAttribute('data-interaction-locked', 'false');
  });

  await test.step('手機畫面讀得到狀態，觸控攻擊後有可見回饋', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    const unit = page.locator('[data-skeleton-id]');
    await expectInsideViewport(unit.locator('strong'), '骷髏生命');
    await expectInsideViewport(unit.locator('small'), '骷髏剩餘回合');
    await expect(unit.locator('strong')).toHaveText('6/6');
    await expect(unit.locator('small')).toHaveText('3回合');
    await expectNoOverlap(page.locator('.hero-portrait'), unit.locator('strong, small'), '骷髏狀態文字應避開主角頭像');
    const endTurn = page.getByRole('button', { name: '結束回合' });
    await expectInsideViewport(endTurn, '結束回合按鈕');
    await expectNoOverlap(endTurn, page.locator('.hand-card'), '結束回合按鈕與手牌應分開');
    await endTurn.click({ trial: true });

    const enemy = page.locator('[data-enemy-id]').first();
    const target = await centerOf(enemy.locator('.enemy-art-crop'));
    const unitBox = await unit.boundingBox();
    if (!unitBox) throw new Error('UI/UX：找不到畫面上可觸控的骷髏');
    const start = { x: unitBox.x + unitBox.width / 2, y: unitBox.y + unitBox.height - unitBox.width * 0.6 };
    const touch = await page.context().newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
    await expect(page.locator('.skeleton-aiming-arrow')).toBeVisible();
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [target] });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });

    const enemyHealth = enemy.getByRole('progressbar');
    await expectInsideViewport(enemyHealth, '敵人生命條');
    await expect(enemyHealth).toHaveText('38/42');
    await expect(unit).toBeDisabled();
    await expect(unit).toHaveAccessibleName(/本回合已攻擊/);
    await expect.poll(() => unit.evaluate((element) => Number(getComputedStyle(element).opacity)), {
      message: 'UI/UX：骷髏攻擊後應變淡，讓玩家看得出已經用過',
    }).toBeLessThan(1);
    await attachView('mobile-after-attack.png');

    await expect(page.locator('.battle-screen')).toHaveAttribute('data-interaction-locked', 'false');
    await page.evaluate(() => performance.clearMarks('ux-hero-hit'));
    await endTurn.click();
    await expect(page.getByRole('progressbar', { name: '玩家生命' })).toHaveText('56/60');
    await expect.poll(() => page.evaluate(() => performance.getEntriesByName('ux-hero-hit').length), {
      message: 'UI/UX：實際失去生命時應播放受擊回饋',
    }).toBeGreaterThan(0);
  });
});

test('四隻骷髏在手機畫面內，取消拖曳及無效放開保留攻擊次數', async ({ page }) => {
  await startNecromancer(page, 'training');
  await playNecromancerCard(page, /^喚起骸骨，/);
  await playNecromancerCard(page, /^喚起骸骨，/);
  await playNecromancerCard(page, /^集骨陣，/);
  const units = page.locator('[data-skeleton-id]');
  const enemy = page.locator('[data-enemy-id]').first();
  await expect(units).toHaveCount(4);

  await dragSkeleton(page, units.first(), await centerOf(enemy), true);
  await dragSkeleton(page, units.first(), { x: 20, y: 400 });
  await expect(enemy).toHaveAttribute('aria-label', /生命 42\/42/);
  await expect(units.first()).toBeEnabled();

  await page.setViewportSize({ width: 390, height: 844 });
  for (const unit of await units.all()) {
    const box = await unit.boundingBox();
    expect(box?.x).toBeGreaterThanOrEqual(0);
    expect(box && box.x + box.width).toBeLessThanOrEqual(390);
  }
  const touch = await page.context().newCDPSession(page);
  const start = await centerOf(units.first());
  const target = await centerOf(enemy);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
  await expect(page.locator('.skeleton-aiming-arrow')).toBeAttached();
  await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [target] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(enemy).toHaveAttribute('aria-label', /生命 38\/42/);
  await expect(units.first()).toBeDisabled();
  await expect(page.locator('.skeleton-aiming-arrow')).toHaveCount(0);
});

test('可點選或拖曳新卡指定本回合已攻擊的骷髏', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('cardgame.generalCampaign.v2', JSON.stringify({
      version: 2,
      characterId: 'necromancer',
      stageIndex: 0,
      playerHp: 60,
      deckCardIds: ['C_020', 'C_031', 'C_034', 'C_035'],
    }));
    Math.random = () => 0.99;
  });
  await page.goto('/');
  await page.getByRole('button', { name: '繼續一般模式第 1 關' }).click();
  await page.getByRole('button', { name: '使用死靈法師開始' }).click();
  await expect(page.locator('.screen-transition')).toHaveCount(0);

  const trade = page.getByRole('button', { name: /^靈魂交易，/ });
  const call = page.getByRole('button', { name: /^荒墓呼喚，/ });
  await expect(trade).toBeDisabled();
  await playNecromancerCard(page, /^喚起骸骨，/);
  await expect(call).toBeDisabled();

  const unit = page.locator('[data-skeleton-id]');
  await dragSkeleton(page, unit, await centerOf(page.locator('[data-enemy-id]').first()));
  await expect(unit).toBeDisabled();

  const repair = page.getByRole('button', { name: /^骸骨修補，/ });
  await repair.evaluate((element) => { element.style.zIndex = '9999'; });
  const point = await visibleCardPoint(repair);
  await page.mouse.click(point.x, point.y);
  await expect(page.getByText('選擇一隻骷髏')).toBeVisible();
  await expect(unit).toBeEnabled();
  await unit.click();
  await expect(repair).toHaveCount(0);
  const repairGif = page.locator('[data-necromancer-effect="bone-mending"] img');
  await expect(repairGif).toHaveAttribute('src', /^data:image\/gif;name=cue-/);
  await expect.poll(() => repairGif.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(314);
  await expect(unit).toBeDisabled();

  await playNecromancerCard(page, /^靈魂交易，/, unit);
  await expect(unit).toHaveCount(0);
  await expect(trade).toHaveCount(0);
  await expect(call).toBeEnabled();
  await expect(page.getByLabel(/^魔力 /)).toHaveAttribute('aria-label', '魔力 3/4');
});

test('亡骨行軍的骷髏依序出發並在每次命中時播放特效、扣除血量', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('cardgame.generalCampaign.v2', JSON.stringify({
      version: 2,
      characterId: 'necromancer',
      stageIndex: 0,
      playerHp: 60,
      deckCardIds: ['C_021', 'C_038'],
    }));
    Math.random = () => 0.99;
  });
  await page.goto('/');
  await page.getByRole('button', { name: '繼續一般模式第 1 關' }).click();
  await page.getByRole('button', { name: '使用死靈法師開始' }).click();
  await expect(page.locator('.screen-transition')).toHaveCount(0);
  await playNecromancerCard(page, /^集骨陣，/);
  const units = page.locator('[data-skeleton-id]');
  await expect(units).toHaveCount(2);
  await expect(page.locator('[data-necromancer-effect="bone-cohort"] img')).toHaveCount(2);
  await page.getByRole('button', { name: '結束回合' }).click();
  await expect(page.locator('.battle-screen')).toHaveAttribute('data-interaction-locked', 'false');

  let marchGifRequests = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.endsWith('/bone-march-v3.gif')) marchGifRequests += 1;
  });
  await page.evaluate(() => {
    const field = document.querySelector<HTMLElement>('.battle-screen')!;
    new MutationObserver((records) => {
      for (const { target } of records) {
        if (!(target instanceof HTMLImageElement) || !target.matches('.skeleton-art.is-lunging')) continue;
        const uid = target.closest('[data-skeleton-id]')?.getAttribute('data-skeleton-id');
        const hp = field.querySelector('.enemy-health .meter')?.getAttribute('aria-valuenow');
        performance.mark('march-lunge', { detail: { uid, hp } });
      }
    }).observe(field, { subtree: true, attributes: true, attributeFilter: ['class'] });
    field.addEventListener('animationstart', (event) => {
      if (event.animationName === 'necromancer-visibility' && event.target instanceof HTMLElement
        && event.target.dataset.necromancerEffect === 'bone-march') performance.mark('march-impact');
    });
    field.addEventListener('load', (event) => {
      const image = event.target;
      if (!(image instanceof HTMLImageElement) || image.naturalWidth !== 314
        || !image.closest('[data-necromancer-effect="bone-march"]')) return;
      performance.mark('march-gif', { detail: image.src.split(',')[0] });
    }, true);
  });
  const enemy = page.locator('[data-enemy-id]').first();
  const health = enemy.getByRole('progressbar');
  const initialHp = Number(await health.getAttribute('aria-valuenow'));
  await playNecromancerCard(page, /^亡骨行軍，/, enemy);
  await expect(health).toHaveAttribute('aria-valuenow', String(initialHp - 16));
  const lunges = await page.evaluate(() => performance.getEntriesByName('march-lunge')
    .map((entry) => (entry as PerformanceMark).detail));
  expect(lunges.map(({ hp }) => hp)).toEqual([String(initialHp), String(initialHp - 8)]);
  expect(new Set(lunges.map(({ uid }) => uid)).size).toBe(2);
  await expect.poll(() => page.evaluate(() => performance.getEntriesByName('march-impact').length)).toBe(2);
  const gifInstances = () => page.evaluate(() => performance.getEntriesByName('march-gif')
    .map((entry) => (entry as PerformanceMark).detail));
  await expect.poll(gifInstances).toHaveLength(2);
  expect(new Set(await gifInstances()).size).toBe(2);
  expect(marchGifRequests).toBe(1);
  await expect(units.nth(0)).toBeDisabled();
  await expect(units.nth(1)).toBeDisabled();
});

test('死靈法師戰役領取專屬獎勵後沿用角色、牌組與生命，重整後可以繼續', async ({ page }) => {
  await startNecromancer(page, 'campaign');
  await playNecromancerCard(page, /^集骨陣，/);
  await playNecromancerCard(page, /^喚起骸骨，/);
  await playNecromancerCard(page, /^喚起骸骨，/);
  const enemy = page.locator('[data-enemy-id]').first();
  const units = page.locator('[data-skeleton-id]');
  for (const skeleton of await units.all()) {
    await dragSkeleton(page, skeleton, await centerOf(enemy));
    await expect(skeleton).toBeDisabled();
  }
  await page.getByRole('button', { name: '結束回合' }).click();
  await expect(page.locator('.battle-screen')).toHaveAttribute('data-interaction-locked', 'false');
  await playNecromancerCard(page, /^枯萎觸碰，/, enemy);
  await dragSkeleton(page, units.first(), await centerOf(enemy));

  const rewards = page.locator('.reward-panel').getByRole('button');
  await expect(rewards).toHaveCount(3);
  await expect(rewards.nth(0)).toHaveAccessibleName(/^選擇 亡骨行軍，/);
  await expect(rewards.nth(1)).toHaveAccessibleName(/^選擇 守墓契約，/);
  await expect(rewards.nth(2)).toHaveAccessibleName(/^選擇 墓穴封印，/);
  await rewards.first().click();
  await expect(page.getByLabel(/^魔力 /)).toHaveAttribute('aria-label', '魔力 4/4');
  await expect(page.locator('.campaign-stage')).toContainText('2/5');
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('cardgame.generalCampaign.v2') ?? 'null'));
  expect(save).toMatchObject({ characterId: 'necromancer', stageIndex: 1, playerHp: 59 });
  expect(save.deckCardIds).toHaveLength(11);
  expect(save.deckCardIds.at(-1)).toBe('C_038');

  await page.reload();
  await page.getByRole('button', { name: '繼續一般模式第 2 關' }).click();
  await expect(page.getByRole('button', { name: /^秘法使，/ })).toBeDisabled();
  await page.getByRole('button', { name: '使用死靈法師開始' }).click();
  await expect(page.getByLabel(/^魔力 /)).toHaveAttribute('aria-label', '魔力 4/4');
  await expect(page.locator('.campaign-stage')).toContainText('2/5');
});
