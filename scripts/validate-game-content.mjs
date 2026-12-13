import { access } from 'node:fs/promises';
import { resolve, sep } from 'node:path';

const isPositiveInteger = (value) => Number.isInteger(value) && value > 0;
const isNonNegativeInteger = (value) => Number.isInteger(value) && value >= 0;

const collectAssetError = async (errors, publicRoot, assetPath, owner) => {
  if (typeof assetPath !== 'string' || !assetPath.startsWith('/')) {
    errors.push(`${owner} 的素材路徑必須從 / 開始：${String(assetPath)}`);
    return;
  }

  const resolvedAsset = resolve(publicRoot, assetPath.slice(1));
  const publicPrefix = `${publicRoot}${sep}`;
  if (resolvedAsset !== publicRoot && !resolvedAsset.startsWith(publicPrefix)) {
    errors.push(`${owner} 的素材路徑超出 public 目錄：${assetPath}`);
    return;
  }

  try {
    await access(resolvedAsset);
  } catch {
    errors.push(`${owner} 引用的素材不存在：${assetPath}`);
  }
};

export const validateGameContent = async ({
  cards,
  monsters,
  starterDeck,
  necromancerStarterDeck,
  rewardPool,
  necromancerRewardPool,
  encounters,
  projectRoot,
}) => {
  const errors = [];
  const cardIds = new Set(Object.keys(cards));
  const monsterIds = new Set(Object.keys(monsters));
  const publicRoot = resolve(projectRoot, 'public');
  const assetChecks = [];

  if (cardIds.size === 0) errors.push('至少需要一張啟用中的卡牌。');
  if (monsterIds.size === 0) errors.push('至少需要一種啟用中的怪物。');
  if (encounters.length === 0) errors.push('至少需要一個啟用中的關卡。');

  for (const [cardId, card] of Object.entries(cards)) {
    if (card.id !== cardId) errors.push(`卡牌索引 ${cardId} 與內容 ID ${card.id} 不一致。`);
    if (!isNonNegativeInteger(card.cost)) errors.push(`卡牌 ${cardId} 的費用必須是非負整數。`);
    if (card.effects.length === 0) errors.push(`卡牌 ${cardId} 沒有任何效果。`);
    for (const [index, effect] of card.effects.entries()) {
      if (!isNonNegativeInteger(effect.amount)) {
        errors.push(`卡牌 ${cardId} 的第 ${index + 1} 個效果數值必須是非負整數。`);
      }
    }
    assetChecks.push(collectAssetError(errors, publicRoot, card.image, `卡牌 ${cardId}`));
  }

  for (const [monsterId, monster] of Object.entries(monsters)) {
    if (monster.id !== monsterId) errors.push(`怪物索引 ${monsterId} 與內容 ID ${monster.id} 不一致。`);
    if (!isPositiveInteger(monster.maxHp)) errors.push(`怪物 ${monsterId} 的生命必須是正整數。`);
    if (monster.pattern.length === 0) errors.push(`怪物 ${monsterId} 沒有任何行動模式。`);
    if (monster.images.length === 0) errors.push(`怪物 ${monsterId} 沒有任何顯示圖片。`);
    for (const [index, intent] of monster.pattern.entries()) {
      if (!isNonNegativeInteger(intent.amount)) {
        errors.push(`怪物 ${monsterId} 的第 ${index + 1} 個行動數值必須是非負整數。`);
      }
    }
    assetChecks.push(collectAssetError(errors, publicRoot, monster.image, `怪物 ${monsterId}`));
    for (const [index, image] of monster.images.entries()) {
      assetChecks.push(collectAssetError(errors, publicRoot, image, `怪物 ${monsterId} 圖片 ${index + 1}`));
    }
    if (monster.deathImage) {
      assetChecks.push(collectAssetError(errors, publicRoot, monster.deathImage, `怪物 ${monsterId} 陣亡圖片`));
    }
  }

  for (const [name, deck, rewards] of [
    ['秘法使', starterDeck, rewardPool],
    ['死靈法師', necromancerStarterDeck, necromancerRewardPool],
  ]) {
    if (deck.length === 0) errors.push(`${name}的初始牌組不能是空的。`);
    deck.forEach((cardId, index) => {
      if (!cardIds.has(cardId)) errors.push(`${name}的初始牌組第 ${index + 1} 張引用不存在或未啟用的卡牌：${cardId}`);
    });

    if (rewards.length < 3) errors.push(`${name}的選卡獎勵池至少需要三張牌。`);
    rewards.forEach(({ cardId, weight }) => {
      if (!cardIds.has(cardId)) errors.push(`${name}的選卡獎勵池引用不存在或未啟用的卡牌：${cardId}`);
      if (!isPositiveInteger(weight)) errors.push(`卡牌 ${cardId} 的獎勵權重必須是正整數。`);
    });
  }

  encounters.forEach((encounter) => {
    if (encounter.enemyIds.length === 0) errors.push(`關卡 ${encounter.id} 沒有敵人。`);
    encounter.enemyIds.forEach((monsterId, index) => {
      if (!monsterIds.has(monsterId)) {
        errors.push(`關卡 ${encounter.id} 的第 ${index + 1} 名敵人不存在或未啟用：${monsterId}`);
      }
    });
  });

  await Promise.all(assetChecks);

  if (errors.length > 0) {
    throw new Error(`內容資料驗證失敗：\n- ${errors.join('\n- ')}`);
  }
};
