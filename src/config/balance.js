/**
 * 《深海异变》外置数值与平衡配置表
 * 集中管理所有可调参数，便于实时平衡迭代。
 */

export const BALANCE = {
  // === 世界尺度（纵向连续深海）===
  WORLD_W: 2400,           // 海沟宽度（px），左右为柔和岩壁边界
  WORLD_H: 12000,          // 海沟深度（px），对应 0m ~ 4000m
  PX_PER_METER: 3,         // 3px = 1米，总深 4000m
  SURFACE_Y: 110,          // 海面安全顶界
  WALL_MARGIN: 130,        // 左右岩壁宽度

  // === 相对体型与竖屏镜头 ===
  LEN_TO_PX: 58,           // 体型 1.0 对应的基础像素长度
  BASE_PLAYER_LEN: 1.0,    // 开局体型
  MAX_PLAYER_LEN: 9.2,     // 满级体型上限
  CAMERA_REF_WIDTH: 430,   // 竖屏逻辑基准宽
  // 玩家屏幕占比目标：保持在屏宽的 18% ~ 32%
  PLAYER_MIN_SCREEN_RATIO: 0.19,
  PLAYER_MAX_SCREEN_RATIO: 0.30,
  CAMERA_ZOOM_EXPONENT: 0.84, // 体型越大，镜头拉远越平滑

  // === 移动与冲刺手感 ===
  BASE_SPEED: 255,         // 初始游速 (px/s)
  SPEED_PER_LEN: 22,       // 体型每+1带来的速度增益（匹配镜头拉远后的体感速度）
  BASE_TURN_RAD: 7.4,      // 转向角速度 (rad/s)
  DASH_DURATION: 0.34,     // 冲刺持续时间 (s)
  DASH_SPEED_MULT: 2.25,   // 冲刺速度倍率
  DASH_COOLDOWN: 2.8,      // 冲刺基础冷却 (s)

  // === 吞噬与食物链判定 ===
  // 玩家体型 * (1 + overbiteBonus) >= 猎物体型 * EAT_RATIO 时可吞噬
  EAT_RATIO: 1.08,         // 略宽容的吞噬比（手感到位）
  PREDATOR_RATIO: 1.18,    // 敌方体型 >= 玩家 * 1.18 时成为天敌
  MOUTH_HITBOX_BONUS: 1.24,// 嘴部判定比视觉略大（爽快吃鱼）
  BODY_HURTBOX_SCALE: 0.72,// 受击核心比视觉略小（公平躲避）

  // === 连吃暴食系统 ===
  COMBO_WINDOW: 2.6,       // 连吃断连时间窗 (s)
  FRENZY_COMBO_REQ: 8,     // 连吃 8 次触发暴食模式
  FRENZY_DURATION: 6.5,    // 暴食基础持续时间 (s)
  FRENZY_EXTEND_ON_EAT: 0.38,
  FRENZY_MAX_DURATION: 9.5,
  FRENZY_SPEED_MULT: 1.28,
  FRENZY_BITE_MULT: 1.22,
  FRENZY_OVERBITE_BONUS: 0.10, // 暴食期间额外 +10% 越级吞噬上限

  // === 顿帧（Hitstop）与反馈 ===
  HITSTOP_SMALL: 0.0,
  HITSTOP_MEDIUM: 0.028,
  HITSTOP_BIG: 0.048,
  HITSTOP_REVENGE: 0.068,
  HITSTOP_BOSS: 0.085,

  // === 成长与升级曲线（单局 6~8 分钟，约 10~12 次进化）===
  // 开局 15~25 秒必达 Lv.2 触发首次三选一
  LEVEL_EXP: [
    0,     // Lv.1 (开局)
    24,    // Lv.2 (~15-20s 第一次进化!)
    64,    // Lv.3 (~45s)
    125,   // Lv.4 (~1:20)
    210,   // Lv.5 (~2:00)
    325,   // Lv.6 (~2:45)
    470,   // Lv.7 (~3:30)
    650,   // Lv.8 (~4:20)
    870,   // Lv.9 (~5:10)
    1130,  // Lv.10 (~6:00)
    1440,  // Lv.11 (~6:45)
    1800,  // Lv.12 (终极变异)
    2250,  // Lv.13 (无尽上限扩展)
  ],
  LEVEL_LEN: [
    1.0, 1.32, 1.68, 2.08, 2.55, 3.08, 3.68, 4.35, 5.10, 5.95, 6.85, 7.80, 8.80,
  ],

  // === 基因加权三选一抽卡公式 ===
  GENE_BASE_WEIGHT: 10,
  GENE_POINT_WEIGHT: 22,    // 每吸收 1 点对应基因，该流派权重 +22
  GENE_OWNED_BONUS: 14,     // 已拥有该流派能力时，更容易深化构筑
  GENE_WEIGHT_CAP: 140,

  // === 生态刷怪与节奏 ===
  MAX_FISH_ALIVE: 54,       // 视口周边活跃生物上限（兼顾手机 60fps 与丰富度）
  EVENT_INTERVAL_MIN: 58,   // 随机海洋事件最小间隔 (s)
  EVENT_INTERVAL_MAX: 78,   // 随机海洋事件最大间隔 (s)
  TARGET_RUN_DURATION: 450, // 目标单局节奏参考 7.5 分钟

  // === 生命与局内安全 ===
  BASE_MAX_HP: 4,
  INVULN_DURATION: 1.45,
  SAFE_START_SEC: 14,       // 开局前 14 秒天敌不主动追杀，确保上手爽感
};

// === P2 局外永久养成配置（深海基因实验室）===
export const META_UPGRADES = [
  {
    id: 'startSize',
    name: '原生巨化',
    icon: '🦈',
    desc: '开局初始体型提升，更快吞噬浅海大鱼',
    maxLv: 5,
    baseCost: 30,
    costStep: 25,
    effectText: (lv) => `初始体型 +${lv * 6}%`,
    value: (lv) => 1 + lv * 0.06,
  },
  {
    id: 'geneDrop',
    name: '基因亲和',
    icon: '🧬',
    desc: '特殊基因生物刷新率与基因获取量提升',
    maxLv: 5,
    baseCost: 35,
    costStep: 30,
    effectText: (lv) => `基因出现率 +${lv * 10}%`,
    value: (lv) => 1 + lv * 0.10,
  },
  {
    id: 'maxHp',
    name: '深海甲壳',
    icon: '🛡️',
    desc: '提升单局生命上限与护甲容错',
    maxLv: 3,
    baseCost: 45,
    costStep: 45,
    effectText: (lv) => `生命上限 +${lv}`,
    value: (lv) => lv,
  },
  {
    id: 'frenzyDur',
    name: '嗜血本能',
    icon: '🔥',
    desc: '延长连吃暴食模式持续时间',
    maxLv: 5,
    baseCost: 30,
    costStep: 25,
    effectText: (lv) => `暴食时长 +${(lv * 0.8).toFixed(1)}秒`,
    value: (lv) => lv * 0.8,
  },
  {
    id: 'rerolls',
    name: '突变重塑',
    icon: '🎲',
    desc: '单局三选一进化界面可免费刷新选项',
    maxLv: 3,
    baseCost: 50,
    costStep: 55,
    effectText: (lv) => `每局刷新次数 +${lv}`,
    value: (lv) => lv,
  },
];
