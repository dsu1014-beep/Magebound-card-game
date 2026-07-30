/* 此檔案由 scripts/sync-game-data.mjs 從 data/cardgame.sqlite 產生，請勿手動編輯。 */

export const GENERATED_CARDS = {
  "C_001": {
    "id": "C_001",
    "name": "火花",
    "cost": 1,
    "kind": "attack",
    "target": "enemy",
    "element": "fire",
    "text": "造成 6 點傷害。",
    "effects": [
      {
        "type": "damage",
        "amount": 6
      }
    ],
    "image": "/card-art/C_001-spark-v1.png"
  },
  "C_002": {
    "id": "C_002",
    "name": "冰盾術",
    "cost": 1,
    "kind": "skill",
    "target": "self",
    "element": "frost",
    "text": "獲得 7 點護盾。",
    "effects": [
      {
        "type": "block",
        "amount": 7
      }
    ],
    "image": "/card-art/C_002-ice-shield-v1.png"
  },
  "C_003": {
    "id": "C_003",
    "name": "岩石屏障",
    "cost": 2,
    "kind": "skill",
    "target": "self",
    "element": "earth",
    "text": "獲得 13 點護盾。",
    "effects": [
      {
        "type": "block",
        "amount": 13
      }
    ],
    "image": "/card-art/C_003-rock-barrier-v1.png"
  },
  "C_004": {
    "id": "C_004",
    "name": "連環閃電",
    "cost": 2,
    "kind": "attack",
    "target": "enemy",
    "element": "lightning",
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
    "image": "/card-art/C_004-chain-lightning-v1.png"
  },
  "C_005": {
    "id": "C_005",
    "name": "元素過載",
    "cost": 0,
    "kind": "skill",
    "target": "self",
    "element": "arcane",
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
    "image": "/card-art/C_005-elemental-overload-v1.png"
  },
  "C_006": {
    "id": "C_006",
    "name": "魔力引導",
    "cost": 1,
    "kind": "power",
    "target": "self",
    "element": "arcane",
    "text": "本戰鬥攻擊傷害 +2。",
    "effects": [
      {
        "type": "focus",
        "amount": 2
      }
    ],
    "image": "/card-art/C_006-mana-channel-v1.png"
  },
  "C_007": {
    "id": "C_007",
    "name": "爆炎火球",
    "cost": 3,
    "kind": "attack",
    "target": "enemy",
    "element": "fire",
    "text": "造成 18 點傷害。",
    "effects": [
      {
        "type": "damage",
        "amount": 18
      }
    ],
    "image": "/card-art/C_007-explosive-fireball-v1.png"
  },
  "C_008": {
    "id": "C_008",
    "name": "奧術智慧",
    "cost": 1,
    "kind": "skill",
    "target": "self",
    "element": "arcane",
    "text": "抽 2 張牌。",
    "effects": [
      {
        "type": "draw",
        "amount": 2
      }
    ],
    "image": "/card-art/C_008-arcane-wisdom-v1.png"
  },
  "C_009": {
    "id": "C_009",
    "name": "暴風雪",
    "cost": 4,
    "kind": "attack",
    "target": "allEnemies",
    "element": "frost",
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
    "image": "/card-art/C_009-blizzard-v1.png"
  },
  "C_010": {
    "id": "C_010",
    "name": "天降隕石",
    "cost": 6,
    "kind": "attack",
    "target": "enemy",
    "element": "fire",
    "text": "造成 38 點傷害。",
    "effects": [
      {
        "type": "damage",
        "amount": 38
      }
    ],
    "image": "/card-art/C_010-meteor-v1.png"
  },
  "C_011": {
    "id": "C_011",
    "name": "餘燼探針",
    "cost": 0,
    "kind": "attack",
    "target": "enemy",
    "element": "fire",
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
    "image": "/card-art/C_011-ember-probe-v1.png"
  },
  "C_012": {
    "id": "C_012",
    "name": "冰鏡轉相",
    "cost": 1,
    "kind": "skill",
    "target": "self",
    "element": "frost",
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
    "image": "/card-art/C_012-ice-mirror-v1.png"
  },
  "C_013": {
    "id": "C_013",
    "name": "引雷術",
    "cost": 1,
    "kind": "attack",
    "target": "enemy",
    "element": "lightning",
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
    "image": "/card-art/C_013-call-lightning-v1.png"
  },
  "C_014": {
    "id": "C_014",
    "name": "稜鏡回聲",
    "cost": 1,
    "kind": "power",
    "target": "self",
    "element": "arcane",
    "text": "本場戰鬥首次點亮不同元素時獲得 2 護盾；集齊三相時抽 1 張牌。",
    "effects": [
      {
        "type": "prismaticEcho",
        "amount": 2
      }
    ],
    "image": "/card-art/C_014-prismatic-echo-v1.png"
  },
  "C_015": {
    "id": "C_015",
    "name": "逆相拆解",
    "cost": 0,
    "kind": "skill",
    "target": "self",
    "element": "arcane",
    "text": "消耗另一張手牌，獲得等同其費用的法力，最多 2 點。",
    "effects": [
      {
        "type": "dismantle",
        "amount": 2
      }
    ],
    "image": "/card-art/C_015-inverse-dismantle-v1.png"
  },
  "C_016": {
    "id": "C_016",
    "name": "延遲施法",
    "cost": 1,
    "kind": "skill",
    "target": "self",
    "element": "arcane",
    "text": "封存另一張手牌；下回合返回手牌，效果提升 50%（一次）。",
    "effects": [
      {
        "type": "delay",
        "amount": 1
      }
    ],
    "image": "/card-art/C_016-delayed-casting-v1.png"
  },
  "C_017": {
    "id": "C_017",
    "name": "奧術保險",
    "cost": 0,
    "kind": "skill",
    "target": "self",
    "element": "arcane",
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
    "image": "/card-art/C_017-arcane-insurance-v1.png"
  },
  "C_018": {
    "id": "C_018",
    "name": "三相坍縮",
    "cost": 3,
    "kind": "attack",
    "target": "enemy",
    "element": "arcane",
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
      }
    ],
    "image": "/card-art/C_018-tri-collapse-v1.png"
  },
  "C_019": {
    "id": "C_019",
    "name": "變形術",
    "cost": 2,
    "kind": "skill",
    "target": "enemy",
    "element": "arcane",
    "text": "將一名敵人變成綿羊，跳過它下一個回合。",
    "effects": [
      {
        "type": "polymorph",
        "amount": 1
      }
    ],
    "image": "/card-art/C_019-polymorph-v1.png"
  }
} as const;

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
] as const;

export const GENERATED_REWARD_POOL = [
  "C_004",
  "C_005",
  "C_006",
  "C_007",
  "C_009",
  "C_010",
  "C_014",
  "C_015",
  "C_016",
  "C_017",
  "C_018",
  "C_019"
] as const;

export const GENERATED_ENEMIES = {
  "BLUESLIME": {
    "id": "BLUESLIME",
    "name": "守衛史萊姆",
    "maxHp": 34,
    "image": "/forest-slime-concept-v1.png",
    "images": [
      "/forest-slime-concept-v1.png",
      "/forest-slime-orange-v1.png",
      "/forest-slime-green-v1.png",
      "/forest-slime-violet-v1.png"
    ],
    "deathImage": "/slime-defeated-v1.png",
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
    "image": "/forest-slime-concept-v1.png",
    "images": [
      "/forest-slime-concept-v1.png",
      "/forest-slime-orange-v1.png",
      "/forest-slime-green-v1.png",
      "/forest-slime-violet-v1.png"
    ],
    "deathImage": "/slime-defeated-v1.png",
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
    "image": "/forest-goblin-scout-v1.png",
    "images": [
      "/forest-goblin-scout-v1.png"
    ],
    "deathImage": "/forest-goblin-scout-defeated-v1.png",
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
    "image": "/forest-slime-concept-v1.png",
    "images": [
      "/forest-slime-concept-v1.png",
      "/forest-slime-orange-v1.png",
      "/forest-slime-green-v1.png",
      "/forest-slime-violet-v1.png"
    ],
    "deathImage": "/slime-defeated-v1.png",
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
    "image": "/forest-slime-king-v1.png",
    "images": [
      "/forest-slime-king-v1.png"
    ],
    "deathImage": "/slime-defeated-v1.png",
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
} as const;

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
] as const;
