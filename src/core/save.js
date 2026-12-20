/**
 * 本地持久化存档管理：图鉴收集、最高记录、深海基因结晶与局外养成
 */
import { META_UPGRADES } from '../config/balance.js';

const SAVE_KEY = 'abyssal_mutation_save_v1';

function createDefaultSave() {
  return {
    crystals: 0,
    bestScore: 0,
    bestDepth: 0,
    bestLevel: 1,
    totalRuns: 0,
    totalEaten: 0,
    totalBossKills: 0,
    meta: {
      startSize: 0,
      geneDrop: 0,
      maxHp: 0,
      frenzyDur: 0,
      rerolls: 0,
    },
    codex: {
      species: {},    // speciesId -> { seen, eaten }
      archetypes: {}, // archetypeId -> { unlocked, maxLv }
      combos: {},     // comboId -> true
      bosses: {},     // bossId -> { seen, defeated }
    },
    settings: {
      sound: true,
      shake: true,
      haptic: true,
      controlMode: 'follow', // 竖屏默认单指跟随，可切 joystick
    },
  };
}

export function loadSave() {
  const def = createDefaultSave();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return def;
    const d = JSON.parse(raw);
    return {
      ...def,
      ...d,
      meta: { ...def.meta, ...(d.meta || {}) },
      codex: {
        species: { ...(d.codex?.species || {}) },
        archetypes: { ...(d.codex?.archetypes || {}) },
        combos: { ...(d.codex?.combos || {}) },
        bosses: { ...(d.codex?.bosses || {}) },
      },
      settings: { ...def.settings, ...(d.settings || {}) },
    };
  } catch {
    return def;
  }
}

export const SAVE = loadSave();

export function persistSave() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE));
  } catch {
    // 忽略隐私模式配额错误
  }
}

export function markSpeciesCodex(speciesId, field = 'seen') {
  if (!SAVE.codex.species[speciesId]) {
    SAVE.codex.species[speciesId] = { seen: false, eaten: false };
  }
  if (!SAVE.codex.species[speciesId][field]) {
    SAVE.codex.species[speciesId][field] = true;
    persistSave();
  }
}

export function markBossCodex(bossId, field = 'seen') {
  if (!SAVE.codex.bosses[bossId]) {
    SAVE.codex.bosses[bossId] = { seen: false, defeated: false };
  }
  if (!SAVE.codex.bosses[bossId][field]) {
    SAVE.codex.bosses[bossId][field] = true;
    persistSave();
  }
}

export function markArchetypeCodex(archetypeId, points = 1) {
  const prev = SAVE.codex.archetypes[archetypeId] || { unlocked: false, maxPoints: 0 };
  const changed = !prev.unlocked || points > prev.maxPoints;
  if (changed) {
    SAVE.codex.archetypes[archetypeId] = {
      unlocked: true,
      maxPoints: Math.max(prev.maxPoints, points),
    };
    persistSave();
  }
}

export function markComboCodex(comboId) {
  if (!SAVE.codex.combos[comboId]) {
    SAVE.codex.combos[comboId] = true;
    persistSave();
  }
}

export function getMetaValue(id) {
  const cfg = META_UPGRADES.find((u) => u.id === id);
  if (!cfg) return 0;
  const lv = SAVE.meta[id] || 0;
  return cfg.value(lv);
}

export function getMetaUpgradeCost(id) {
  const cfg = META_UPGRADES.find((u) => u.id === id);
  if (!cfg) return Infinity;
  const lv = SAVE.meta[id] || 0;
  if (lv >= cfg.maxLv) return Infinity;
  return cfg.baseCost + lv * cfg.costStep;
}

export function buyMetaUpgrade(id) {
  const cfg = META_UPGRADES.find((u) => u.id === id);
  if (!cfg) return false;
  const lv = SAVE.meta[id] || 0;
  if (lv >= cfg.maxLv) return false;
  const cost = getMetaUpgradeCost(id);
  if (SAVE.crystals < cost) return false;
  SAVE.crystals -= cost;
  SAVE.meta[id] = lv + 1;
  persistSave();
  return true;
}

export function triggerHaptic(pattern) {
  if (!SAVE.settings.haptic) return;
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
  } catch {
    // 静默忽略不支持震动的环境
  }
}
