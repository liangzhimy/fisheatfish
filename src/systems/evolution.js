/**
 * 基因加权三选一肉鸽进化系统 + 隐藏组合觉醒判定
 * 核心创新：「吃什么，就影响进化方向」
 */
import { BALANCE } from '../config/balance.js';
import {
  ARCHETYPES,
  ARCHETYPE_IDS,
  ABILITIES,
  ABILITY_MAP,
  HIDDEN_COMBOS,
  COMBO_MAP,
} from '../config/evolutions.js';
import {
  getAbilityLevel,
  getArchetypePoints,
  hasCombo,
} from '../core/state.js';
import {
  markArchetypeCodex,
  markComboCodex,
  triggerHaptic,
} from '../core/save.js';
import { showBanner, spawnBurst, spawnShockwave, triggerFlash } from './effects.js';
import { SFX } from '../audio/sound.js';

/**
 * 计算每个流派的当前抽卡权重（吞噬过的基因越多，对应流派概率越高）
 */
export function computeArchetypeWeights(player) {
  const weights = {};
  for (const id of ARCHETYPE_IDS) {
    const geneCount = player.genes[id] || 0;
    const ownedPts = getArchetypePoints(player, id);
    const raw =
      BALANCE.GENE_BASE_WEIGHT +
      geneCount * BALANCE.GENE_POINT_WEIGHT +
      (ownedPts > 0 ? BALANCE.GENE_OWNED_BONUS : 0);
    weights[id] = Math.min(BALANCE.GENE_WEIGHT_CAP, raw);
  }
  return weights;
}

/**
 * 检查当前满足条件的未解锁隐藏组合（双流派各 >= COMBO_MIN_ARCH_POINTS 级，中后期质变觉醒）
 */
export function getEligibleHiddenCombos(player) {
  const minPts = BALANCE.COMBO_MIN_ARCH_POINTS || 2;
  return HIDDEN_COMBOS.filter((combo) => {
    if (hasCombo(player, combo.id)) return false;
    const [a, b] = combo.pair;
    const ptsA = getArchetypePoints(player, a);
    const ptsB = getArchetypePoints(player, b);
    return ptsA >= minPts && ptsB >= minPts;
  });
}

function pickWeightedAbility(candidates, weights, rng) {
  if (candidates.length === 0) return null;
  let total = 0;
  for (const ab of candidates) total += weights[ab.archetype] || 10;
  let roll = rng() * total;
  for (const ab of candidates) {
    roll -= weights[ab.archetype] || 10;
    if (roll <= 0) return ab;
  }
  return candidates[0];
}

/**
 * 生成 3 张进化选项卡：
 * - 若有符合条件的【隐藏组合】，保底在卡位 1 刷出 1 张金色传说组合卡
 * - 若玩家吸收过基因，保底至少 1 张来自当前最高基因流派（强兑现「吃什么变什么」）
 * - 其余卡位按基因权重抽取不重复能力
 */
export function rollEvolutionChoices(state) {
  const p = state.player;
  const rng = state.rng;
  const weights = computeArchetypeWeights(p);
  const choices = [];
  const chosenIds = new Set();

  // 1. 优先检查隐藏组合觉醒
  const combos = getEligibleHiddenCombos(p);
  if (combos.length > 0) {
    const pickedCombo = combos[Math.floor(rng() * combos.length)];
    choices.push({
      kind: 'combo',
      id: pickedCombo.id,
      combo: pickedCombo,
      geneMatch: true,
    });
    chosenIds.add(`combo:${pickedCombo.id}`);
  }

  // 所有尚未满级的基础能力池
  const available = ABILITIES.filter((ab) => getAbilityLevel(p, ab.id) < ab.maxLv);

  // 2. 若玩家有吃过基因，保证至少一张最高基因对应流派的卡
  let topGeneArch = null;
  let topGeneVal = 0;
  for (const id of ARCHETYPE_IDS) {
    const val = p.genes[id] || 0;
    if (val > topGeneVal) {
      topGeneVal = val;
      topGeneArch = id;
    }
  }

  if (topGeneArch && topGeneVal > 0 && choices.length < 3) {
    const topPool = available.filter(
      (ab) => ab.archetype === topGeneArch && !chosenIds.has(ab.id)
    );
    if (topPool.length > 0) {
      const picked = topPool[Math.floor(rng() * topPool.length)];
      const nextLv = getAbilityLevel(p, picked.id) + 1;
      choices.push({
        kind: 'ability',
        id: picked.id,
        ability: picked,
        nextLv,
        geneMatch: true,
      });
      chosenIds.add(picked.id);
    }
  }

  // 3. 补足至 3 张卡（按基因权重加权抽取）
  let guard = 0;
  while (choices.length < 3 && guard < 30) {
    guard++;
    const remaining = available.filter((ab) => !chosenIds.has(ab.id));
    if (remaining.length === 0) break;
    const picked = pickWeightedAbility(remaining, weights, rng);
    if (!picked) break;
    const nextLv = getAbilityLevel(p, picked.id) + 1;
    choices.push({
      kind: 'ability',
      id: picked.id,
      ability: picked,
      nextLv,
      geneMatch: (p.genes[picked.archetype] || 0) > 0,
    });
    chosenIds.add(picked.id);
  }

  // 若全部基础能力已满级（极后期无尽），提供深渊极限进化卡
  while (choices.length < 3) {
    choices.push({
      kind: 'overclock',
      id: `overclock_${choices.length}`,
      name: '深渊极限异变',
      icon: '🧬',
      shortStat: '全属性强化 · 恢复满生命',
      desc: '生命瞬间回满并触发 5 秒暴食狂潮，继续横扫无光深渊！',
    });
  }

  return choices;
}

/**
 * 应用玩家选中的进化卡，并即时触发外观变异与能力激活
 */
export function applyEvolutionChoice(state, choice) {
  const p = state.player;
  if (!choice) return;

  if (choice.kind === 'combo') {
    const combo = COMBO_MAP[choice.id];
    p.combos[choice.id] = true;
    markComboCodex(choice.id);
    p.evoGlow = 1.4;
    showBanner(state, `🌟 隐藏组合觉醒 · ${combo.name}`, combo.shortStat, combo.color, 3.2);
    spawnShockwave(state, p.x, p.y, 320, combo.color, 6);
    spawnBurst(state, p.x, p.y, combo.color, 30, 260, 6);
    triggerFlash(state, combo.color, 0.3);
    SFX.playEvolve(true);
    triggerHaptic([25, 30, 45, 30]);
    return;
  }

  if (choice.kind === 'overclock') {
    p.hp = p.maxHp;
    p.frenzyTimer = Math.max(p.frenzyTimer, 5.0);
    p.evoGlow = 1.0;
    SFX.playEvolve(false);
    return;
  }

  const ab = ABILITY_MAP[choice.id];
  if (!ab) return;
  const nextLv = Math.min(ab.maxLv, getAbilityLevel(p, ab.id) + 1);
  p.abilities[ab.id] = nextLv;

  // 特殊即时生效钩子
  if (ab.id === 'bio_shield') {
    p.shieldReady = true;
    p.shieldCd = 0;
  } else if (ab.id === 'juggernaut_ram') {
    p.maxHp += 1;
    p.hp = Math.min(p.maxHp, p.hp + 1);
  } else if (ab.id === 'grab_tentacles') {
    syncPlayerTentacles(p);
  }

  const arch = ARCHETYPES[ab.archetype];
  const archPts = getArchetypePoints(p, ab.archetype);
  markArchetypeCodex(ab.archetype, archPts);

  p.evoGlow = 1.0;
  spawnShockwave(state, p.x, p.y, 220, arch.color, 5);
  spawnBurst(state, p.x, p.y, arch.color, 20, 210, 5);
  SFX.playEvolve(false);
  triggerHaptic([18, 25, 32]);
}

export function syncPlayerTentacles(player) {
  const lv = getAbilityLevel(player, 'grab_tentacles');
  const count = lv * 2;
  while (player.tentacles.length < count) {
    const idx = player.tentacles.length;
    const side = idx % 2 === 0 ? 1 : -1;
    player.tentacles.push({
      side,
      slot: Math.floor(idx / 2),
      tipX: player.x,
      tipY: player.y,
      targetUid: null,
      grabTimer: 0,
      phase: idx * 1.15,
    });
  }
}
