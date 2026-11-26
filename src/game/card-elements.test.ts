import { describe, expect, it } from 'vitest';
import { CARDS } from '../data';

describe('卡牌元素分類', () => {
  it('所有卡牌使用指定的元素屬性', () => {
    expect(
      Object.fromEntries(Object.values(CARDS).map((card) => [card.name, card.element])),
    ).toEqual({
      火花: 'fire',
      冰盾術: 'frost',
      岩石屏障: 'earth',
      連環閃電: 'lightning',
      元素過載: 'arcane',
      魔力引導: 'arcane',
      爆炎火球: 'fire',
      奧術智慧: 'arcane',
      暴風雪: 'frost',
      天降隕石: 'fire',
      餘燼探針: 'fire',
      冰鏡轉相: 'frost',
      引雷術: 'lightning',
      稜鏡回聲: 'arcane',
      逆相拆解: 'arcane',
      延遲施法: 'arcane',
      奧術保險: 'arcane',
      三相坍縮: 'arcane',
      變形術: 'arcane',
      喚起骸骨: 'arcane',
      集骨陣: 'arcane',
      亡靈打擊: 'arcane',
      枯萎觸碰: 'arcane',
      骸骨護盾: 'arcane',
      衰敗氣息: 'arcane',
      亡者共鳴: 'arcane',
      裂骨矛: 'arcane',
      骨雨: 'arcane',
      靈魂收割: 'arcane',
      屍爆術: 'arcane',
      骸骨修補: 'arcane',
      骨甲壁壘: 'arcane',
      骨衛號令: 'arcane',
      荒墓呼喚: 'arcane',
      靈魂交易: 'arcane',
      墓穴封印: 'arcane',
      守墓契約: 'arcane',
      亡骨行軍: 'arcane',
    });
  });
});
