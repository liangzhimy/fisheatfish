/**
 * 单局游戏状态模型与核心数学/属性辅助函数
 */
import { BALANCE } from '../config/balance.js';
import { ARCHETYPE_IDS, ABILITY_MAP } from '../config/evolutions.js';
import { getMetaValue } from './save.js';

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function distSq(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return dx * dx + dy * dy;
}

export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function lenToPx(len) {
  return len * BALANCE.LEN_TO_PX;
}

export function getAbilityLevel(player, abilityId) {
  return player.abilities[abilityId] || 0;
}

export function hasCombo(player, comboId) {
  return Boolean(player.combos[comboId]);
}

export function getArchetypePoints(player, archetypeId) {
  let sum = 0;
  for (const [id, lv] of Object.entries(player.abilities)) {
    const cfg = ABILITY_MAP[id];
    if (cfg && cfg.archetype === archetypeId) sum += lv;
  }
  return sum;
}

export function getDominantArchetype(player) {
  let best = null;
  let bestScore = 0;
  for (const arch of ARCHETYPE_IDS) {
    const pts = getArchetypePoints(player, arch) * 3 + (player.genes[arch] || 0);
    if (pts > bestScore) {
      bestScore = pts;
      best = arch;
    }
  }
  return bestScore >= 2 ? best : null;
}

/**
 * 玩家当前吞噬体型上限加成（暴食流利齿 + 暴食模式 + 深渊巨口隐藏组合）
 */
export function getOverbiteMultiplier(player) {
  let mult = 1.0;
  const teethLv = getAbilityLevel(player, 'sharp_teeth');
  if (teethLv > 0) mult += teethLv * 0.12;
  if (player.frenzyTimer > 0) mult += BALANCE.FRENZY_OVERBITE_BONUS;
  if (hasCombo(player, 'abyssal_maw')) mult += 0.25;
  return mult;
}

export function canPlayerEatFish(player, fish) {
  if (fish.untargetable || fish.isLeviathanHazard || fish.friendly) return false;
  if (fish.species === 'puffer' && fish.inflated && !hasCombo(player, 'abyssal_maw')) {
    return false;
  }
  const effectivePlayerLen = player.len * getOverbiteMultiplier(player);
  const fishEffectiveLen = fish.len * (fish.shrinkScale ?? 1.0);
  return effectivePlayerLen >= fishEffectiveLen * BALANCE.EAT_RATIO;
}

export function isFishPredator(player, fish) {
  if (fish.friendly) return false;
  if (fish.isLeviathanHazard) return true;
  if (canPlayerEatFish(player, fish)) return false;
  const fishEffectiveLen = fish.len * (fish.shrinkScale ?? 1.0);
  return fishEffectiveLen >= player.len * BALANCE.PREDATOR_RATIO;
}

export function getExpForLevel(lv) {
  const arr = BALANCE.LEVEL_EXP;
  if (lv <= arr.length) return arr[lv - 1];
  const last = arr[arr.length - 1];
  return last + (lv - arr.length) * 520;
}

export function getLenForLevel(lv, startMult = 1.0) {
  const arr = BALANCE.LEVEL_LEN;
  const base =
    lv <= arr.length
      ? arr[lv - 1]
      : Math.min(BALANCE.MAX_PLAYER_LEN, arr[arr.length - 1] + (lv - arr.length) * 0.45);
  return Math.min(BALANCE.MAX_PLAYER_LEN, base * startMult);
}

export function createGameState(world, seed) {
  const startSizeMult = getMetaValue('startSize') || 1.0;
  const bonusHp = getMetaValue('maxHp') || 0;
  const rerolls = getMetaValue('rerolls') || 0;

  const genes = {};
  for (const id of ARCHETYPE_IDS) genes[id] = 0;

  const startX = BALANCE.WORLD_W * 0.5;
  const startY = 390;

  const player = {
    x: startX,
    y: startY,
    prevX: startX,
    prevY: startY,
    vx: 0,
    vy: 0,
    angle: 0,
    level: 1,
    exp: 0,
    len: getLenForLevel(1, startSizeMult),
    targetLen: getLenForLevel(1, startSizeMult),
    startSizeMult,

    hp: BALANCE.BASE_MAX_HP + bonusHp,
    maxHp: BALANCE.BASE_MAX_HP + bonusHp,
    invuln: 0,
    hitFlash: 0,
    slowTimer: 0,
    inkStealthTimer: 0,
    magnetTimer: 0,
    surgeTimer: 0,
    evoGlow: 0,
    swimPhase: 0,
    mouthOpen: 0,
    biteSquash: 0,

    // 冲刺
    dashTimer: 0,
    dashCd: 0,

    // 连吃暴食
    frenzyTimer: 0,
    frenzyMax: BALANCE.FRENZY_DURATION + (getMetaValue('frenzyDur') || 0),

    // 基因 & 进化构筑
    genes,
    abilities: {}, // abilityId -> level (1..3)
    combos: {},    // comboId -> true
    rerollsLeft: rerolls,

    // 技能内部冷却与实时表现状态
    shieldReady: false,
    shieldCd: 0,
    staticTimer: 0,
    whirlpoolTimer: 0,
    poisonTimer: 0,
    spikeTimer: 0,
    voltOrbTimer: 0,
    tentacles: [], // 运行时动态触手数组
    godMode: false,
  };

  return {
    seed,
    rng: seededRandom(seed ^ 0x9e3779b9),
    world,
    player,
    cam: {
      x: startX,
      y: startY + 80,
      w: 430,
      leadX: 0,
      leadY: 50,
      shake: 0,
      shakeAxis: 'both',
    },
    elapsed: 0,
    score: 0,
    eatenCount: 0,
    revengeKills: 0,
    maxDepth: 0,
    combo: 0,
    comboTimer: 0,
    maxCombo: 0,

    hitstop: 0,
    flashAlpha: 0,
    flashColor: '#ffffff',

    fishes: [],
    pickups: [],
    splashes: [],
    geneOrbs: [],
    whirlpools: [],
    poisonClouds: [],
    lightningArcs: [],
    spikes: [],
    inkClouds: [],
    particles: [],
    floatTexts: [],
    shockwaves: [],

    // 局内动态悬赏
    bounty: null,
    bountyCooldown: 12,
    pickupSpawnTimer: 9,

    // 天敌复仇追踪
    nemesisUid: null,
    nemesisSpecies: null,
    nemesisThreatened: false,

    // Boss 状态
    activeBoss: null,
    defeatedBosses: {},
    bossProjectiles: [],
    victoryAchieved: false,

    // 随机事件状态
    activeEvent: null,
    nextEventTimer: 52,
    abyssalHunter: null, // 深渊巨兽追杀事件中的不可吃巨影

    // 节奏与导演控制
    lastBiomeId: 'sunlit',
    spawnTimer: 0,
    pendingLevelUps: 0,
    currentEvoChoices: null,
    banner: null,
    deathFreezeTimer: 0,
    runEnded: false,
    victory: false,
    deathReason: '',
    crystalsEarned: 0,
  };
}
