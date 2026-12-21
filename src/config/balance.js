/**
 * 《深海异变》外置数值与平衡配置表
 * 集中管理所有可调参数（成长曲线、体型食物链、暴食节奏、技能上限、局外养成），便于系统化平衡迭代。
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
  MAX_PLAYER_LEN: 7.8,     // 满级体型上限（保持深渊巨兽的视觉压迫感）
  CAMERA_REF_WIDTH: 430,   // 竖屏逻辑基准宽
  // 玩家屏幕占比目标：保持在屏宽的 19% ~ 30%
  PLAYER_MIN_SCREEN_RATIO: 0.19,
  PLAYER_MAX_SCREEN_RATIO: 0.30,
  CAMERA_ZOOM_EXPONENT: 0.84,

  // === 移动与冲刺手感 ===
  BASE_SPEED: 248,         // 初始游速 (px/s)
  SPEED_PER_LEN: 18,       // 体型每+1带来的速度增益（与深层天敌速度曲线匹配）
  BASE_TURN_RAD: 7.4,      // 转向角速度 (rad/s)
  DASH_DURATION: 0.32,     // 冲刺持续时间 (s)
  DASH_SPEED_MULT: 2.20,   // 冲刺速度倍率
  DASH_COOLDOWN: 2.9,      // 冲刺基础冷却 (s)

  // === 吞噬与食物链判定 ===
  // 玩家体型 * overbiteMult >= 猎物有效体型 * EAT_RATIO 时可吞噬
  EAT_RATIO: 1.06,         // 吞噬体型比阈值
  PREDATOR_RATIO: 1.16,    // 敌方有效体型 >= 玩家 * 1.16 时成为天敌
  MAX_OVERBITE_MULT: 1.42, // 越级吞噬倍率硬上限（防后期食物链崩坏）
  MIN_SHRINK_SCALE: 0.60,  // 敌人被削弱/缩水的最低体型下限（保留大型天敌压迫感）
  MOUTH_HITBOX_BONUS: 1.22,// 嘴部判定略大于视觉（保持爽快吃鱼手感）
  BODY_HURTBOX_SCALE: 0.72,// 受击核心略小于视觉（公平闪避体验）

  // === 连吃暴食系统（目标局内覆盖率 18% ~ 28%，形成明显高潮与节奏起伏）===
  COMBO_WINDOW: 2.6,       // 连吃断连时间窗 (s)
  FRENZY_COMBO_REQ: 8,     // 连吃 8 次触发暴食狂潮
  FRENZY_DURATION: 5.4,    // 暴食基础持续时间 (s)
  FRENZY_EXTEND_ON_EAT: 0.22, // 暴食期间每次吞噬微幅续时
  FRENZY_MAX_BONUS: 2.0,   // 单次暴食通过续时最多额外延长的秒数
  FRENZY_COOLDOWN: 4.8,    // 暴食结束后的短暂冷却（防止无限连环暴食）
  FRENZY_SPEED_MULT: 1.24,
  FRENZY_BITE_MULT: 1.18,
  FRENZY_OVERBITE_BONUS: 0.08, // 暴食期间额外 +8% 越级吞噬上限
  FRENZY_SCORE_MULT: 2.0,  // 暴食期间得分倍率

  // === 顿帧（Hitstop）与反馈 ===
  HITSTOP_SMALL: 0.0,
  HITSTOP_MEDIUM: 0.025,
  HITSTOP_BIG: 0.045,
  HITSTOP_REVENGE: 0.068,
  HITSTOP_BOSS: 0.082,

  // === 成长与升级曲线（单局 5.5 ~ 7.5 分钟通关，10 ~ 12 次关键进化决策）===
  // 每级增量随海域鱼群价值平稳递进，保持前期 ~20-35s/级、中后期 ~35-50s/级 的饱满节奏
  LEVEL_EXP: [
    0,      // Lv.1  (开局)
    210,    // Lv.2  (Δ210,   ~18-24s 首次三选一)
    620,    // Lv.3  (Δ410,   ~48-55s)
    1350,   // Lv.4  (Δ730,   ~1:30 挑战浅海Boss)
    2600,   // Lv.5  (Δ1250,  ~2:15 潜入珊瑚海沟)
    4600,   // Lv.6  (Δ2000,  ~3:05 首个隐藏组合可觉醒 · 挑战海沟Boss)
    7600,   // Lv.7  (Δ3000,  ~3:50)
    11900,  // Lv.8  (Δ4300,  ~4:40 深入幽暗沉船 · 挑战沉船Boss)
    17900,  // Lv.9  (Δ6000,  ~5:25)
    26200,  // Lv.10 (Δ8300,  ~6:15 潜入无光深渊 · 决战深渊巨妖)
    37400,  // Lv.11 (Δ11200, ~7:00)
    52200,  // Lv.12 (Δ14800, 终极深渊霸主)
    71500,  // Lv.13 (Δ19300, 超限异变起点)
  ],
  EXP_TAIL_GROWTH: 1.28,   // Lv.13 之后每级所需经验增量按 1.28× 几何递增
  LEVEL_LEN: [
    1.00, 1.24, 1.52, 1.84, 2.22, 2.66, 3.16, 3.72, 4.35, 5.05, 5.82, 6.65, 7.50,
  ],

  // === 猎物体型比经验系数（鼓励向深处捕猎同阶大鱼，抑制低级刷小鱼经验爆炸）===
  PREY_RATIO_BOLD: 0.72,     // 猎物原始体型 >= 玩家 72%：大胆捕猎奖励
  PREY_EXP_BOLD: 1.15,
  PREY_RATIO_NORMAL: 0.42,   // 42% ~ 72%：标准同阶猎物
  PREY_EXP_NORMAL: 1.00,
  PREY_RATIO_SMALL: 0.25,    // 25% ~ 42%：偏小零食
  PREY_EXP_SMALL: 0.65,
  PREY_EXP_TINY: 0.35,       // < 25%：远低于当前阶层的微鱼（可续连击但低经验）

  // === 基因加权三选一与隐藏组合 ===
  GENE_BASE_WEIGHT: 10,
  GENE_POINT_WEIGHT: 20,    // 每吸收 1 点对应基因，该流派权重 +20
  GENE_OWNED_BONUS: 12,     // 已拥有该流派能力时，适度提升深化构筑概率
  GENE_WEIGHT_CAP: 130,
  COMBO_MIN_ARCH_POINTS: 2, // 隐藏组合需双流派各 >= 2 级（约 Lv.5~7 觉醒，中后期质变）

  // === 生态刷怪与事件节奏 ===
  MAX_FISH_ALIVE: 48,       // 视口周边活跃生物上限（兼顾密集度与节奏）
  BOSS_FISH_CAP_MULT: 0.55, // Boss 战期间降低杂鱼密度，聚焦 Boss 攻防交互
  EVENT_INTERVAL_MIN: 64,   // 随机海洋事件最小间隔 (s)
  EVENT_INTERVAL_MAX: 86,   // 随机海洋事件最大间隔 (s)
  BIOLUM_EXP_MULT: 1.45,    // 荧光孢子爆发经验倍率（原 2.0 过快）
  TARGET_RUN_DURATION: 450, // 目标单局节奏参考 7.5 分钟

  // === 生命与局内安全 ===
  BASE_MAX_HP: 4,           // 基础 4 点生命（兼顾新手上手与深海容错）
  BOSS_HEAL_ON_KILL: 2,     // 击杀 Boss 回复生命数
  INVULN_DURATION: 1.35,    // 受击无敌帧 (s)
  SAFE_START_SEC: 14,       // 开局前 14 秒天敌不主动追杀，平稳过渡上手期
};

// === P2 局外永久养成配置（深海基因实验室 · 约 12~16 局满养成，每局都有清晰成长感）===
export const META_UPGRADES = [
  {
    id: 'startSize',
    name: '原生巨化',
    icon: '🦈',
    desc: '提升基础体型起点（前期优势明显，不破坏深渊食物链）',
    maxLv: 5,
    baseCost: 30,
    costStep: 35,
    effectText: (lv) => `基础体型 +${(lv * 0.05).toFixed(2)}`,
    value: (lv) => lv * 0.05, // 加算基础体型，不再全等级乘法膨胀
  },
  {
    id: 'geneDrop',
    name: '基因亲和',
    icon: '🧬',
    desc: '提高基因生物刷新权重，更稳定定向构筑心仪流派',
    maxLv: 5,
    baseCost: 35,
    costStep: 40,
    effectText: (lv) => `基因出现率 +${lv * 8}%`,
    value: (lv) => 1 + lv * 0.08,
  },
  {
    id: 'maxHp',
    name: '深海甲壳',
    icon: '🛡️',
    desc: '提升单局生命上限，增强深海与 Boss 战容错能力',
    maxLv: 3,
    baseCost: 60,
    costStep: 75,
    effectText: (lv) => `生命上限 +${lv}`,
    value: (lv) => lv,
  },
  {
    id: 'frenzyDur',
    name: '嗜血本能',
    icon: '🔥',
    desc: '延长连吃暴食狂潮的基础持续时间',
    maxLv: 5,
    baseCost: 35,
    costStep: 35,
    effectText: (lv) => `暴食时长 +${(lv * 0.4).toFixed(1)}秒`,
    value: (lv) => lv * 0.4,
  },
  {
    id: 'rerolls',
    name: '突变重塑',
    icon: '🎲',
    desc: '单局三选一进化界面可免费刷新选项',
    maxLv: 3,
    baseCost: 55,
    costStep: 70,
    effectText: (lv) => `每局刷新次数 +${lv}`,
    value: (lv) => lv,
  },
];
