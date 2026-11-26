/* 此檔案由 scripts/sync-game-data.mjs 從 database/schema.sql 與 database/seed.sql 產生，請勿手動編輯。 */

import type { CardDef, EncounterDef, EnemyDef, RewardPoolEntry } from '../types';

export const GENERATED_CARDS = {
  "C_001": {
    "id": "C_001",
    "name": "火花",
    "cost": 1,
    "kind": "attack",
    "target": "enemy",
    "element": "fire",
    "soundSlot": null,
    "text": "造成 6 點傷害。",
    "effects": [
      {
        "type": "damage",
        "amount": 6
      }
    ],
    "image": "/card-art/C_001-spark-v1.webp"
  },
  "C_002": {
    "id": "C_002",
    "name": "冰盾術",
    "cost": 1,
    "kind": "skill",
    "target": "self",
    "element": "frost",
    "soundSlot": null,
    "text": "獲得 7 點護盾。",
    "effects": [
      {
        "type": "block",
        "amount": 7
      }
    ],
    "image": "/card-art/C_002-ice-shield-v1.webp"
  },
  "C_003": {
    "id": "C_003",
    "name": "岩石屏障",
    "cost": 2,
    "kind": "skill",
    "target": "self",
    "element": "earth",
    "soundSlot": null,
    "text": "獲得 13 點護盾。",
    "effects": [
      {
        "type": "block",
        "amount": 13
      }
    ],
    "image": "/card-art/C_003-rock-barrier-v1.webp"
  },
  "C_004": {
    "id": "C_004",
    "name": "連環閃電",
    "cost": 2,
    "kind": "attack",
    "target": "enemy",
    "element": "lightning",
    "soundSlot": null,
    "text": "造成 5 點傷害 2 次。",
    "effects": [
      {
        "type": "damage",
        "amount": 5
      },
      {
        "type": "damage",
        "amount": 5
      }
    ],
    "image": "/card-art/C_004-chain-lightning-v1.webp"
  },
  "C_005": {
    "id": "C_005",
    "name": "元素過載",
    "cost": 0,
    "kind": "skill",
    "target": "self",
    "element": "arcane",
    "soundSlot": null,
    "text": "獲得 2 法力，受到 3 傷害。",
    "effects": [
      {
        "type": "mana",
        "amount": 2
      },
      {
        "type": "selfDamage",
        "amount": 3
      }
    ],
    "image": "/card-art/C_005-elemental-overload-v1.webp"
  },
  "C_006": {
    "id": "C_006",
    "name": "魔力引導",
    "cost": 1,
    "kind": "power",
    "target": "self",
    "element": "arcane",
    "soundSlot": null,
    "text": "本戰鬥攻擊傷害 +2。",
    "effects": [
      {
        "type": "focus",
        "amount": 2
      }
    ],
    "image": "/card-art/C_006-mana-channel-v1.webp"
  },
  "C_007": {
    "id": "C_007",
    "name": "爆炎火球",
    "cost": 3,
    "kind": "attack",
    "target": "enemy",
    "element": "fire",
    "soundSlot": null,
    "text": "造成 18 點傷害。",
    "effects": [
      {
        "type": "damage",
        "amount": 18
      }
    ],
    "image": "/card-art/C_007-explosive-fireball-v1.webp"
  },
  "C_008": {
    "id": "C_008",
    "name": "奧術智慧",
    "cost": 1,
    "kind": "skill",
    "target": "self",
    "element": "arcane",
    "soundSlot": null,
    "text": "抽 2 張牌。",
    "effects": [
      {
        "type": "draw",
        "amount": 2
      }
    ],
    "image": "/card-art/C_008-arcane-wisdom-v1.webp"
  },
  "C_009": {
    "id": "C_009",
    "name": "暴風雪",
    "cost": 4,
    "kind": "attack",
    "target": "allEnemies",
    "element": "frost",
    "soundSlot": null,
    "text": "對所有敵人造成 12 點傷害，獲得 8 護盾。",
    "effects": [
      {
        "type": "damage",
        "amount": 12
      },
      {
        "type": "block",
        "amount": 8
      }
    ],
    "image": "/card-art/C_009-blizzard-v1.webp"
  },
  "C_010": {
    "id": "C_010",
    "name": "天降隕石",
    "cost": 6,
    "kind": "attack",
    "target": "enemy",
    "element": "fire",
    "soundSlot": null,
    "text": "造成 38 點傷害。",
    "effects": [
      {
        "type": "damage",
        "amount": 38
      }
    ],
    "image": "/card-art/C_010-meteor-v1.webp"
  },
  "C_011": {
    "id": "C_011",
    "name": "餘燼探針",
    "cost": 0,
    "kind": "attack",
    "target": "enemy",
    "element": "fire",
    "soundSlot": null,
    "text": "造成 3 點傷害。若為本回合第一張火焰牌，抽 1 張牌。",
    "effects": [
      {
        "type": "damage",
        "amount": 3
      },
      {
        "type": "drawIfFirstElement",
        "amount": 1
      }
    ],
    "image": "/card-art/C_011-ember-probe-v1.webp"
  },
  "C_012": {
    "id": "C_012",
    "name": "冰鏡轉相",
    "cost": 1,
    "kind": "skill",
    "target": "self",
    "element": "frost",
    "soundSlot": null,
    "text": "獲得 7 點護盾。若上一張牌是火焰，下一張雷電牌費用 -1。",
    "effects": [
      {
        "type": "block",
        "amount": 7
      },
      {
        "type": "discountLightningIfPreviousFire",
        "amount": 1
      }
    ],
    "image": "/card-art/C_012-ice-mirror-v1.webp"
  },
  "C_013": {
    "id": "C_013",
    "name": "引雷術",
    "cost": 1,
    "kind": "attack",
    "target": "enemy",
    "element": "lightning",
    "soundSlot": null,
    "text": "造成 4 點傷害 2 次。若上一張牌是冰霜，再造成 4 點傷害。",
    "effects": [
      {
        "type": "damage",
        "amount": 4
      },
      {
        "type": "damage",
        "amount": 4
      },
      {
        "type": "damageIfPreviousFrost",
        "amount": 4
      }
    ],
    "image": "/card-art/C_013-call-lightning-v1.webp"
  },
  "C_014": {
    "id": "C_014",
    "name": "稜鏡回聲",
    "cost": 1,
    "kind": "power",
    "target": "self",
    "element": "arcane",
    "soundSlot": null,
    "text": "本場戰鬥首次點亮不同元素時獲得 2 護盾；集齊三相時抽 1 張牌。",
    "effects": [
      {
        "type": "prismaticEcho",
        "amount": 2
      }
    ],
    "image": "/card-art/C_014-prismatic-echo-v1.webp"
  },
  "C_015": {
    "id": "C_015",
    "name": "逆相拆解",
    "cost": 0,
    "kind": "skill",
    "target": "self",
    "element": "arcane",
    "soundSlot": null,
    "text": "消耗另一張手牌，獲得等同其費用的法力，最多 2 點。",
    "effects": [
      {
        "type": "dismantle",
        "amount": 2
      }
    ],
    "image": "/card-art/C_015-inverse-dismantle-v1.webp"
  },
  "C_016": {
    "id": "C_016",
    "name": "延遲施法",
    "cost": 1,
    "kind": "skill",
    "target": "self",
    "element": "arcane",
    "soundSlot": null,
    "text": "封存另一張手牌；下回合返回手牌，效果提升 50%（一次）。",
    "effects": [
      {
        "type": "delay",
        "amount": 1
      }
    ],
    "image": "/card-art/C_016-delayed-casting-v1.webp"
  },
  "C_017": {
    "id": "C_017",
    "name": "奧術保險",
    "cost": 0,
    "kind": "skill",
    "target": "self",
    "element": "arcane",
    "soundSlot": null,
    "text": "消耗所有剩餘法力，每點獲得 5 點護盾。消耗。",
    "effects": [
      {
        "type": "spendManaBlock",
        "amount": 5
      },
      {
        "type": "exhaustSelf",
        "amount": 0
      }
    ],
    "image": "/card-art/C_017-arcane-insurance-v1.webp"
  },
  "C_018": {
    "id": "C_018",
    "name": "三相坍縮",
    "cost": 3,
    "kind": "attack",
    "target": "enemy",
    "element": "arcane",
    "soundSlot": null,
    "text": "造成 8 點傷害；本場戰鬥每點亮一種元素，再增加 8 點。集齊三相時返還 1 法力。施放後清空元素印記。",
    "effects": [
      {
        "type": "damage",
        "amount": 8
      },
      {
        "type": "damagePerElement",
        "amount": 8
      },
      {
        "type": "resonanceRefund",
        "amount": 1
      },
      {
        "type": "clearElementMarks",
        "amount": 0
      }
    ],
    "image": "/card-art/C_018-tri-collapse-v1.webp"
  },
  "C_019": {
    "id": "C_019",
    "name": "變形術",
    "cost": 2,
    "kind": "skill",
    "target": "enemy",
    "element": "arcane",
    "soundSlot": null,
    "text": "將一名敵人變成綿羊，跳過它下一個回合。",
    "effects": [
      {
        "type": "polymorph",
        "amount": 1
      }
    ],
    "image": "/card-art/C_019-polymorph-v1.webp"
  },
  "C_020": {
    "id": "C_020",
    "name": "喚起骸骨",
    "cost": 1,
    "kind": "skill",
    "target": "self",
    "element": "arcane",
    "soundSlot": "shadowArise",
    "text": "召喚 1 隻骷髏士兵，存續 3 回合。",
    "effects": [
      {
        "type": "summonSkeleton",
        "amount": 1
      }
    ],
    "image": "/card-art/C_020-raise-skeleton-v2.webp"
  },
  "C_021": {
    "id": "C_021",
    "name": "集骨陣",
    "cost": 2,
    "kind": "skill",
    "target": "self",
    "element": "arcane",
    "soundSlot": "shadowArise",
    "text": "召喚 2 隻骷髏士兵；場上有空位時最多召喚至上限。",
    "effects": [
      {
        "type": "summonSkeletonPair",
        "amount": 2
      }
    ],
    "image": "/card-art/C_021-bone-cohort-v2.webp"
  },
  "C_022": {
    "id": "C_022",
    "name": "亡靈打擊",
    "cost": 1,
    "kind": "attack",
    "target": "enemy",
    "element": "arcane",
    "soundSlot": "shadowAttack",
    "text": "對單一敵人造成 6 點傷害。",
    "effects": [
      {
        "type": "damage",
        "amount": 6
      }
    ],
    "image": "/card-art/C_022-undying-strike-v2.webp"
  },
  "C_023": {
    "id": "C_023",
    "name": "枯萎觸碰",
    "cost": 2,
    "kind": "attack",
    "target": "enemy",
    "element": "arcane",
    "soundSlot": "shadowAttack",
    "text": "對單一敵人造成 12 點傷害。",
    "effects": [
      {
        "type": "damage",
        "amount": 12
      }
    ],
    "image": "/card-art/C_023-withering-touch-v2.webp"
  },
  "C_024": {
    "id": "C_024",
    "name": "骸骨護盾",
    "cost": 1,
    "kind": "skill",
    "target": "self",
    "element": "arcane",
    "soundSlot": "shadowArise",
    "text": "獲得 7 點護盾。",
    "effects": [
      {
        "type": "block",
        "amount": 7
      }
    ],
    "image": "/card-art/C_024-bone-shield-v2.webp"
  },
  "C_025": {
    "id": "C_025",
    "name": "衰敗氣息",
    "cost": 1,
    "kind": "attack",
    "target": "enemy",
    "element": "arcane",
    "soundSlot": "shadowAttack",
    "text": "對單一敵人造成 5 點傷害；抽牌堆有牌時，抽 1 張。",
    "effects": [
      {
        "type": "damage",
        "amount": 5
      },
      {
        "type": "drawFromDeck",
        "amount": 1
      }
    ],
    "image": "/card-art/C_025-fading-breath-v2.webp"
  },
  "C_026": {
    "id": "C_026",
    "name": "亡者共鳴",
    "cost": 1,
    "kind": "power",
    "target": "self",
    "element": "arcane",
    "soundSlot": "shadowArise",
    "text": "場上骷髏本回合攻擊傷害 +2。",
    "effects": [
      {
        "type": "skeletonDamageBonus",
        "amount": 2
      }
    ],
    "image": "/card-art/C_026-undead-resonance-v2.webp"
  },
  "C_027": {
    "id": "C_027",
    "name": "裂骨矛",
    "cost": 1,
    "kind": "attack",
    "target": "enemy",
    "element": "arcane",
    "soundSlot": "shadowAttack",
    "text": "先移除目標最多 4 點護盾，再對它造成 5 點傷害。",
    "effects": [
      {
        "type": "stripBlock",
        "amount": 4
      },
      {
        "type": "damage",
        "amount": 5
      }
    ],
    "image": "/card-art/C_027-bone-spear-v1.webp"
  },
  "C_028": {
    "id": "C_028",
    "name": "骨雨",
    "cost": 2,
    "kind": "attack",
    "target": "allEnemies",
    "element": "arcane",
    "soundSlot": "shadowAttack",
    "text": "對所有敵人造成 4 點傷害。每有 1 隻存活骷髏，傷害再 +1。",
    "effects": [
      {
        "type": "damageWithSkeletons",
        "amount": 4
      }
    ],
    "image": "/card-art/C_028-bone-rain-v1.webp"
  },
  "C_029": {
    "id": "C_029",
    "name": "靈魂收割",
    "cost": 2,
    "kind": "attack",
    "target": "enemy",
    "element": "arcane",
    "soundSlot": "shadowAttack",
    "text": "對單一敵人造成 9 點傷害。若擊殺目標，回復 4 點生命。",
    "effects": [
      {
        "type": "damage",
        "amount": 9
      },
      {
        "type": "healOnKill",
        "amount": 4
      }
    ],
    "image": "/card-art/C_029-soul-harvest-v1.webp"
  },
  "C_030": {
    "id": "C_030",
    "name": "屍爆術",
    "cost": 1,
    "kind": "skill",
    "target": "skeleton",
    "element": "arcane",
    "soundSlot": "shadowArise",
    "text": "犧牲 1 隻骷髏，對所有敵人造成 6 點傷害。",
    "effects": [
      {
        "type": "sacrificeSkeleton",
        "amount": 1
      },
      {
        "type": "damageAllEnemies",
        "amount": 6
      }
    ],
    "image": "/card-art/C_030-corpse-explosion-v1.webp"
  },
  "C_031": {
    "id": "C_031",
    "name": "骸骨修補",
    "cost": 1,
    "kind": "skill",
    "target": "skeleton",
    "element": "arcane",
    "soundSlot": "shadowArise",
    "text": "指定 1 隻骷髏，回復 4 點生命，並延長 1 回合存續時間，最多剩 3 回合。",
    "effects": [
      {
        "type": "healSkeleton",
        "amount": 4
      },
      {
        "type": "extendSkeleton",
        "amount": 1
      }
    ],
    "image": "/card-art/C_031-bone-mending-v1.webp"
  },
  "C_032": {
    "id": "C_032",
    "name": "骨甲壁壘",
    "cost": 2,
    "kind": "skill",
    "target": "self",
    "element": "arcane",
    "soundSlot": "shadowArise",
    "text": "獲得 5 點護盾。每有 1 隻存活骷髏，再獲得 2 點護盾。",
    "effects": [
      {
        "type": "block",
        "amount": 5
      },
      {
        "type": "blockPerSkeleton",
        "amount": 2
      }
    ],
    "image": "/card-art/C_032-bone-bulwark-v1.webp"
  },
  "C_033": {
    "id": "C_033",
    "name": "骨衛號令",
    "cost": 1,
    "kind": "skill",
    "target": "skeleton",
    "element": "arcane",
    "soundSlot": "shadowArise",
    "text": "指定 1 隻骷髏。下個敵方回合的第一次攻擊優先以它為目標。",
    "effects": [
      {
        "type": "guardWithSkeleton",
        "amount": 1
      }
    ],
    "image": "/card-art/C_033-boneguard-command-v1.webp"
  },
  "C_034": {
    "id": "C_034",
    "name": "荒墓呼喚",
    "cost": 1,
    "kind": "skill",
    "target": "self",
    "element": "arcane",
    "soundSlot": "shadowArise",
    "text": "場上沒有骷髏時才能打出。召喚 1 隻骷髏，並抽 1 張牌。",
    "effects": [
      {
        "type": "summonSkeletonIfAlone",
        "amount": 1
      },
      {
        "type": "draw",
        "amount": 1
      }
    ],
    "image": "/card-art/C_034-grave-call-v1.webp"
  },
  "C_035": {
    "id": "C_035",
    "name": "靈魂交易",
    "cost": 0,
    "kind": "skill",
    "target": "skeleton",
    "element": "arcane",
    "soundSlot": "shadowArise",
    "text": "犧牲 1 隻骷髏，獲得 1 點法力並抽 1 張牌。消耗。",
    "effects": [
      {
        "type": "sacrificeSkeleton",
        "amount": 1
      },
      {
        "type": "mana",
        "amount": 1
      },
      {
        "type": "draw",
        "amount": 1
      },
      {
        "type": "exhaustSelf",
        "amount": 0
      }
    ],
    "image": "/card-art/C_025-fading-breath-v1.webp"
  },
  "C_036": {
    "id": "C_036",
    "name": "墓穴封印",
    "cost": 2,
    "kind": "skill",
    "target": "enemy",
    "element": "arcane",
    "soundSlot": "shadowArise",
    "text": "指定 1 名敵人，使它下一次攻擊的傷害減少 6，最低為 0。同一目標只保留一個封印。",
    "effects": [
      {
        "type": "sealAttack",
        "amount": 6
      }
    ],
    "image": "/card-art/C_036-crypt-seal-v1.webp"
  },
  "C_037": {
    "id": "C_037",
    "name": "守墓契約",
    "cost": 2,
    "kind": "power",
    "target": "self",
    "element": "arcane",
    "soundSlot": "shadowArise",
    "text": "本場戰鬥中，每回合召喚的第一隻骷髏，最大生命與當前生命各 +2。同名效果只生效一次。",
    "effects": [
      {
        "type": "skeletonContract",
        "amount": 2
      }
    ],
    "image": "/card-art/C_037-gravekeeper-pact-v1.webp"
  },
  "C_038": {
    "id": "C_038",
    "name": "亡骨行軍",
    "cost": 3,
    "kind": "skill",
    "target": "enemy",
    "element": "arcane",
    "soundSlot": "shadowArise",
    "text": "所有尚未攻擊的骷髏依序攻擊同一名敵人，每隻傷害 +4，並用掉各自的攻擊次數。",
    "effects": [
      {
        "type": "skeletonMarch",
        "amount": 4
      }
    ],
    "image": "/card-art/C_038-bone-march-v1.webp"
  }
} as const satisfies Readonly<Record<string, CardDef>>;

export const GENERATED_STARTER_DECK = [
  "C_001",
  "C_001",
  "C_001",
  "C_002",
  "C_002",
  "C_003",
  "C_008",
  "C_011",
  "C_012",
  "C_013"
] as const satisfies readonly string[];

export const GENERATED_NECROMANCER_STARTER_DECK = [
  "C_020",
  "C_020",
  "C_021",
  "C_022",
  "C_022",
  "C_023",
  "C_024",
  "C_024",
  "C_025",
  "C_026"
] as const satisfies readonly string[];

export const GENERATED_REWARD_POOL = [
  {
    "cardId": "C_004",
    "weight": 1
  },
  {
    "cardId": "C_005",
    "weight": 1
  },
  {
    "cardId": "C_006",
    "weight": 1
  },
  {
    "cardId": "C_007",
    "weight": 1
  },
  {
    "cardId": "C_009",
    "weight": 1
  },
  {
    "cardId": "C_010",
    "weight": 1
  },
  {
    "cardId": "C_014",
    "weight": 1
  },
  {
    "cardId": "C_015",
    "weight": 1
  },
  {
    "cardId": "C_016",
    "weight": 1
  },
  {
    "cardId": "C_017",
    "weight": 1
  },
  {
    "cardId": "C_018",
    "weight": 1
  },
  {
    "cardId": "C_019",
    "weight": 1
  }
] as const satisfies readonly RewardPoolEntry[];

export const GENERATED_NECROMANCER_REWARD_POOL = [
  {
    "cardId": "C_020",
    "weight": 1
  },
  {
    "cardId": "C_021",
    "weight": 1
  },
  {
    "cardId": "C_022",
    "weight": 1
  },
  {
    "cardId": "C_023",
    "weight": 1
  },
  {
    "cardId": "C_024",
    "weight": 1
  },
  {
    "cardId": "C_025",
    "weight": 1
  },
  {
    "cardId": "C_026",
    "weight": 1
  },
  {
    "cardId": "C_027",
    "weight": 1
  },
  {
    "cardId": "C_028",
    "weight": 1
  },
  {
    "cardId": "C_029",
    "weight": 1
  },
  {
    "cardId": "C_030",
    "weight": 1
  },
  {
    "cardId": "C_031",
    "weight": 1
  },
  {
    "cardId": "C_032",
    "weight": 1
  },
  {
    "cardId": "C_033",
    "weight": 1
  },
  {
    "cardId": "C_034",
    "weight": 1
  },
  {
    "cardId": "C_035",
    "weight": 1
  },
  {
    "cardId": "C_036",
    "weight": 1
  },
  {
    "cardId": "C_037",
    "weight": 1
  },
  {
    "cardId": "C_038",
    "weight": 1
  }
] as const satisfies readonly RewardPoolEntry[];

export const GENERATED_ENEMIES = {
  "BLUESLIME": {
    "id": "BLUESLIME",
    "name": "守衛史萊姆",
    "maxHp": 34,
    "image": "/forest-slime-concept-v1.webp",
    "images": [
      "/forest-slime-concept-v1.webp",
      "/forest-slime-orange-v1.webp",
      "/forest-slime-green-v1.webp",
      "/forest-slime-violet-v1.webp"
    ],
    "deathImage": "/slime-defeated-v1.webp",
    "pattern": [
      {
        "type": "block",
        "amount": 8
      },
      {
        "type": "attack",
        "amount": 7
      },
      {
        "type": "attack",
        "amount": 9
      }
    ]
  },
  "GREENSLIME": {
    "id": "GREENSLIME",
    "name": "猛攻史萊姆",
    "maxHp": 30,
    "image": "/forest-slime-concept-v1.webp",
    "images": [
      "/forest-slime-concept-v1.webp",
      "/forest-slime-orange-v1.webp",
      "/forest-slime-green-v1.webp",
      "/forest-slime-violet-v1.webp"
    ],
    "deathImage": "/slime-defeated-v1.webp",
    "pattern": [
      {
        "type": "attack",
        "amount": 6
      },
      {
        "type": "block",
        "amount": 6
      },
      {
        "type": "attack",
        "amount": 8
      }
    ]
  },
  "LITTLEGOBLIN": {
    "id": "LITTLEGOBLIN",
    "name": "小哥布林",
    "maxHp": 28,
    "image": "/forest-goblin-scout-v1.webp",
    "images": [
      "/forest-goblin-scout-v1.webp"
    ],
    "deathImage": "/forest-goblin-scout-defeated-v1.webp",
    "pattern": [
      {
        "type": "attack",
        "amount": 7
      },
      {
        "type": "attack",
        "amount": 9
      },
      {
        "type": "block",
        "amount": 5
      }
    ]
  },
  "SLIME": {
    "id": "SLIME",
    "name": "訓練史萊姆",
    "maxHp": 42,
    "image": "/forest-slime-concept-v1.webp",
    "images": [
      "/forest-slime-concept-v1.webp",
      "/forest-slime-orange-v1.webp",
      "/forest-slime-green-v1.webp",
      "/forest-slime-violet-v1.webp"
    ],
    "deathImage": "/slime-defeated-v1.webp",
    "pattern": [
      {
        "type": "attack",
        "amount": 4
      },
      {
        "type": "block",
        "amount": 5
      }
    ]
  },
  "SLIMEKING": {
    "id": "SLIMEKING",
    "name": "史萊姆王",
    "maxHp": 108,
    "image": "/forest-slime-king-v1.webp",
    "images": [
      "/forest-slime-king-v1.webp"
    ],
    "deathImage": "/slime-defeated-v1.webp",
    "pattern": [
      {
        "type": "attack",
        "amount": 10
      },
      {
        "type": "block",
        "amount": 12
      },
      {
        "type": "attack",
        "amount": 14
      },
      {
        "type": "attack",
        "amount": 8
      }
    ]
  }
} as const satisfies Readonly<Record<string, EnemyDef>>;

export const GENERATED_ENCOUNTERS = [
  {
    "id": "training",
    "name": "訓練戰",
    "subtitle": "先把手感找回來",
    "enemyIds": [
      "SLIME"
    ]
  },
  {
    "id": "general-1",
    "name": "林徑前哨",
    "subtitle": "一般模式第一關",
    "enemyIds": [
      "GREENSLIME"
    ]
  },
  {
    "id": "general-2",
    "name": "史萊姆伏擊",
    "subtitle": "一般模式第二關",
    "enemyIds": [
      "GREENSLIME",
      "BLUESLIME"
    ]
  },
  {
    "id": "general-3",
    "name": "哥布林岔路",
    "subtitle": "一般模式第三關",
    "enemyIds": [
      "LITTLEGOBLIN",
      "GREENSLIME"
    ]
  },
  {
    "id": "general-4",
    "name": "古樹圍攻",
    "subtitle": "一般模式第四關",
    "enemyIds": [
      "BLUESLIME",
      "LITTLEGOBLIN",
      "GREENSLIME"
    ]
  },
  {
    "id": "general-5",
    "name": "史萊姆王座",
    "subtitle": "一般模式最終關",
    "enemyIds": [
      "SLIMEKING"
    ]
  }
] as const satisfies readonly EncounterDef[];
