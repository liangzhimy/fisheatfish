/**
 * 统一手绘精灵图集管理器（100% 复用并扩展上一版粗描边厚涂街机卡通资产）
 */
import { getDominantArchetype } from '../core/state.js';

export const ASSET_URLS = {
  world: './assets/world_sheet.webp',
  heroBoss: './assets/hero_boss.webp',
  extra: './assets/extra_creatures.webp',
  geneCreatures: './assets/gene_creatures.webp',
  deepFish1: './assets/deep_fish_1.webp',
  deepFish2: './assets/deep_fish_2.webp',
  deepFish3: './assets/deep_fish_3.webp',
  eliteGenes: './assets/elite_genes.webp',
  heroMutations: './assets/hero_mutations.webp',
  zoneBosses: './assets/zone_bosses.webp',
  bgShallows: './assets/bg_shallows.webp',
  bgKelp: './assets/bg_kelp.webp',
  bgRuins: './assets/bg_ruins.webp',
  bgShipwreck: './assets/bg_shipwreck.webp',
  bgAbyss: './assets/bg_abyss.webp',
  titleLogo: './assets/title_logo_abyss.webp',
};

export const IMG = {};
const loadCallbacks = [];

export function onAssetsReady(cb) {
  loadCallbacks.push(cb);
}

Object.entries(ASSET_URLS).forEach(([key, url]) => {
  const im = new Image();
  im.onload = () => {
    for (const cb of loadCallbacks) {
      try { cb(key); } catch {}
    }
  };
  im.src = url;
  IMG[key] = im;
});

// ================= 上一版原图精确切图坐标 =================
export const WORLD_BOXES = {
  silver: [16, 87, 34, 17],
  flying: [61, 77, 50, 32],
  yellowtail: [121, 67, 59, 45],
  pinkfish: [188, 59, 71, 56],
  clownfish: [266, 59, 72, 56],
  purple: [347, 51, 94, 65],
  puffer: [449, 47, 89, 70],
  golden: [546, 30, 97, 90],
  barracuda: [649, 44, 156, 68],
  angler: [810, 8, 206, 120],
  reefCluster1: [8, 129, 219, 106],
  reefCluster2: [236, 133, 178, 100],
  reefCluster3: [420, 135, 207, 97],
  coralOrange: [632, 145, 82, 79],
  coralPurple: [719, 150, 71, 74],
  coralYellow: [796, 152, 66, 72],
  coralBlue: [867, 150, 65, 74],
  coralPink: [936, 149, 80, 75],
  kelp1: [8, 243, 86, 81],
  kelp2: [92, 243, 76, 81],
  kelp3: [168, 243, 62, 81],
  kelp4: [233, 244, 80, 79],
  kelp5: [318, 243, 60, 80],
  kelp6: [385, 261, 50, 62],
  kelp7: [441, 243, 67, 80],
  kelp8: [514, 243, 54, 79],
  rock1: [581, 239, 168, 79],
  rock2: [757, 250, 132, 69],
  rock3: [900, 244, 110, 41],
  sandPatch: [7, 330, 220, 87],
  starfish: [237, 347, 64, 55],
  shell1: [309, 344, 64, 59],
  shell2: [381, 344, 73, 58],
  clamClosed: [530, 353, 67, 45],
  clamOpen: [606, 333, 83, 73],
  pearl: [702, 352, 47, 47],
  shellCoin: [914, 343, 62, 60],
  bubble1: [10, 444, 43, 41],
  splash: [513, 443, 76, 44],
  swirl: [596, 429, 84, 61],
  lightRays: [775, 419, 112, 79],
  bgSchool: [893, 428, 121, 61],
};

export const HERO_BOSS_BOXES = {
  heroLv1: [113, 57, 281, 187],
  heroLv5: [553, 29, 395, 227],
  heroSailfish: [39, 310, 457, 220],
  bossShark: [530, 300, 455, 259],
};

export const EXTRA_BOXES = {
  heroPuffer: [79, 38, 311, 241],
  reefShark: [491, 48, 470, 216],
  seaTurtle: [77, 336, 353, 204],
  jellyfish: [559, 309, 343, 234],
};

// ================= 新生成同风格手绘图集精确切图坐标 =================
export const GENE_CREATURE_BOXES = {
  piranha: [99, 37, 306, 226],
  eel: [517, 57, 443, 199],
  octopus: [72, 307, 369, 237],
  whaleshark: [502, 310, 470, 226],
};

export const DEEP_FISH1_BOXES = {
  lantern_fry: [86, 43, 366, 243],
  lionfish: [562, 22, 373, 276],
  ghostfish: [81, 324, 361, 221],
  ironscale: [552, 320, 400, 232],
};

export const DEEP_FISH2_BOXES = {
  swordfish: [51, 39, 477, 226],
  bonefish: [564, 44, 393, 233],
  viperfish: [50, 308, 426, 219],
  void_ray: [548, 306, 403, 227],
};

export const DEEP_FISH3_BOXES = {
  coelacanth: [39, 38, 431, 230],
  oarfish: [555, 31, 414, 248],
  treasure_chest: [112, 310, 310, 247],
  gene_capsule: [632, 312, 267, 237],
};

export const ELITE_GENE_BOXES = {
  tiger_shark: [27, 52, 336, 197],
  storm_manta: [377, 49, 303, 204],
  vampire_squid: [699, 42, 279, 248],
  void_whale: [24, 324, 342, 209],
  crown_jelly: [395, 302, 256, 251],
  armored_blowfish: [704, 318, 271, 227],
};

export const HERO_MUTATION_BOXES = {
  hero_lightning: [49, 30, 395, 238],
  hero_tentacle: [565, 27, 385, 249],
  hero_vortex: [39, 309, 435, 245],
  hero_venom: [546, 304, 394, 249],
};

export const ZONE_BOSS_BOXES = {
  boss_piranha: [55, 18, 396, 262],
  boss_crab: [544, 34, 443, 240],
  boss_kraken: [43, 297, 430, 263],
  abyssal_leviathan: [538, 305, 450, 252],
};

// ================= 38 种海洋生物 -> 手绘精灵映射 =================
export const SPECIES_SPRITES = {
  // 普通 20 种
  sardine: { sheet: 'world', box: WORLD_BOXES.silver, scaleMul: 1.38 },
  clownfish: { sheet: 'world', box: WORLD_BOXES.clownfish, scaleMul: 1.24 },
  flyingfish: { sheet: 'world', box: WORLD_BOXES.flying, scaleMul: 1.35 },
  yellowtail: { sheet: 'world', box: WORLD_BOXES.yellowtail, scaleMul: 1.24 },
  snapper: { sheet: 'world', box: WORLD_BOXES.pinkfish, scaleMul: 1.24 },
  pinkfish: { sheet: 'world', box: WORLD_BOXES.purple, scaleMul: 1.26 },
  lantern_fry: { sheet: 'deepFish1', box: DEEP_FISH1_BOXES.lantern_fry, scaleMul: 1.25 },
  tang: { sheet: 'world', box: WORLD_BOXES.golden, scaleMul: 1.22 },
  barracuda: { sheet: 'world', box: WORLD_BOXES.barracuda, scaleMul: 1.44 },
  lionfish: { sheet: 'deepFish1', box: DEEP_FISH1_BOXES.lionfish, scaleMul: 1.28 },
  ghostfish: { sheet: 'deepFish1', box: DEEP_FISH1_BOXES.ghostfish, scaleMul: 1.28 },
  ironscale: { sheet: 'deepFish1', box: DEEP_FISH1_BOXES.ironscale, scaleMul: 1.34 },
  swordfish: { sheet: 'deepFish2', box: DEEP_FISH2_BOXES.swordfish, scaleMul: 1.50 },
  reefshark: { sheet: 'extra', box: EXTRA_BOXES.reefShark, scaleMul: 1.46 },
  bonefish: { sheet: 'deepFish2', box: DEEP_FISH2_BOXES.bonefish, scaleMul: 1.34 },
  angler: { sheet: 'world', box: WORLD_BOXES.angler, scaleMul: 1.36 },
  viperfish: { sheet: 'deepFish2', box: DEEP_FISH2_BOXES.viperfish, scaleMul: 1.42 },
  void_ray: { sheet: 'deepFish2', box: DEEP_FISH2_BOXES.void_ray, scaleMul: 1.40 },
  coelacanth: { sheet: 'deepFish3', box: DEEP_FISH3_BOXES.coelacanth, scaleMul: 1.36 },
  oarfish: { sheet: 'deepFish3', box: DEEP_FISH3_BOXES.oarfish, scaleMul: 1.54 },

  // 基因生物基础 6 种
  piranha: { sheet: 'geneCreatures', box: GENE_CREATURE_BOXES.piranha, scaleMul: 1.28 },
  eel: { sheet: 'geneCreatures', box: GENE_CREATURE_BOXES.eel, scaleMul: 1.52 },
  octopus: { sheet: 'geneCreatures', box: GENE_CREATURE_BOXES.octopus, scaleMul: 1.32 },
  whaleshark: { sheet: 'geneCreatures', box: GENE_CREATURE_BOXES.whaleshark, scaleMul: 1.48 },
  jellyfish: { sheet: 'extra', box: EXTRA_BOXES.jellyfish, scaleMul: 1.34 },
  puffer: { sheet: 'world', box: WORLD_BOXES.puffer, scaleMul: 1.22 },
  puffer_inflated: { sheet: 'extra', box: EXTRA_BOXES.heroPuffer, scaleMul: 1.36 },

  // 深海精英基因生物 6 种
  tiger_shark: { sheet: 'eliteGenes', box: ELITE_GENE_BOXES.tiger_shark, scaleMul: 1.44 },
  storm_manta: { sheet: 'eliteGenes', box: ELITE_GENE_BOXES.storm_manta, scaleMul: 1.42 },
  vampire_squid: { sheet: 'eliteGenes', box: ELITE_GENE_BOXES.vampire_squid, scaleMul: 1.34 },
  void_whale: { sheet: 'eliteGenes', box: ELITE_GENE_BOXES.void_whale, scaleMul: 1.52 },
  crown_jelly: { sheet: 'eliteGenes', box: ELITE_GENE_BOXES.crown_jelly, scaleMul: 1.36 },
  armored_blowfish: { sheet: 'eliteGenes', box: ELITE_GENE_BOXES.armored_blowfish, scaleMul: 1.30 },

  // 奇遇功能生物 2 种
  golden_koi: {
    sheet: 'world',
    box: WORLD_BOXES.golden,
    scaleMul: 1.26,
    filter: 'sepia(0.55) saturate(2.4) brightness(1.18)',
  },
  sea_turtle: { sheet: 'extra', box: EXTRA_BOXES.seaTurtle, scaleMul: 1.38 },

  // 4 只海域 Boss + 追杀巨影
  boss_piranha: { sheet: 'zoneBosses', box: ZONE_BOSS_BOXES.boss_piranha, scaleMul: 1.46 },
  boss_crab: { sheet: 'zoneBosses', box: ZONE_BOSS_BOXES.boss_crab, scaleMul: 1.48 },
  boss_shark: { sheet: 'heroBoss', box: HERO_BOSS_BOXES.bossShark, scaleMul: 1.52 },
  boss_kraken: { sheet: 'zoneBosses', box: ZONE_BOSS_BOXES.boss_kraken, scaleMul: 1.50 },
  abyssal_leviathan: { sheet: 'zoneBosses', box: ZONE_BOSS_BOXES.abyssal_leviathan, scaleMul: 1.56 },
};

// ================= 主角 6 大流派进化形态精灵映射 =================
export const HERO_ARCHETYPE_SPRITES = {
  base_low: { sheet: 'heroBoss', box: HERO_BOSS_BOXES.heroLv1, scaleMul: 1.34 },
  base_high: { sheet: 'heroBoss', box: HERO_BOSS_BOXES.heroLv5, scaleMul: 1.42 },
  gluttony: { sheet: 'heroBoss', box: HERO_BOSS_BOXES.heroLv5, scaleMul: 1.46 },
  gluttony_max: { sheet: 'heroBoss', box: HERO_BOSS_BOXES.bossShark, scaleMul: 1.50 },
  lightning: { sheet: 'heroMutations', box: HERO_MUTATION_BOXES.hero_lightning, scaleMul: 1.44 },
  tentacle: { sheet: 'heroMutations', box: HERO_MUTATION_BOXES.hero_tentacle, scaleMul: 1.44 },
  vortex: { sheet: 'heroMutations', box: HERO_MUTATION_BOXES.hero_vortex, scaleMul: 1.48 },
  venom: { sheet: 'heroMutations', box: HERO_MUTATION_BOXES.hero_venom, scaleMul: 1.44 },
  thorns: { sheet: 'extra', box: EXTRA_BOXES.heroPuffer, scaleMul: 1.32 },
};

export function getHeroSpriteRef(player, forcedArchetype = null) {
  const dom = forcedArchetype || getDominantArchetype(player);
  if (dom === 'gluttony') {
    return (player?.level || 1) >= 8 ? HERO_ARCHETYPE_SPRITES.gluttony_max : HERO_ARCHETYPE_SPRITES.gluttony;
  }
  if (dom && HERO_ARCHETYPE_SPRITES[dom]) {
    return HERO_ARCHETYPE_SPRITES[dom];
  }
  return (player?.level || 1) >= 4 ? HERO_ARCHETYPE_SPRITES.base_high : HERO_ARCHETYPE_SPRITES.base_low;
}

export function getSpeciesSpriteRef(speciesId, inflated = false) {
  if (speciesId === 'puffer' && inflated) return SPECIES_SPRITES.puffer_inflated;
  return SPECIES_SPRITES[speciesId] || SPECIES_SPRITES.sardine;
}

export function drawSprite(ctx, ref, cx, cy, drawW, drawH = null) {
  if (!ref) return false;
  const img = IMG[ref.sheet];
  if (!img || !img.complete || !img.naturalWidth) return false;
  const box = ref.box;
  const h = drawH ?? drawW * (box[3] / box[2]);
  ctx.drawImage(img, box[0], box[1], box[2], box[3], cx - drawW * 0.5, cy - h * 0.5, drawW, h);
  return true;
}

/**
 * 在小画布上绘制任意精灵的清晰缩略预览（用于图鉴与三选一进化卡）
 */
export function drawSpriteThumb(canvas, ref) {
  if (!canvas || !ref) return;
  const img = IMG[ref.sheet];
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!img || !img.complete || !img.naturalWidth) return;
  const box = ref.box;
  const pad = 6;
  const maxW = canvas.width - pad * 2;
  const maxH = canvas.height - pad * 2;
  const scale = Math.min(maxW / box[2], maxH / box[3]);
  const dw = box[2] * scale;
  const dh = box[3] * scale;
  ctx.save();
  if (ref.filter) ctx.filter = ref.filter;
  ctx.drawImage(
    img,
    box[0],
    box[1],
    box[2],
    box[3],
    (canvas.width - dw) * 0.5,
    (canvas.height - dh) * 0.5,
    dw,
    dh
  );
  ctx.restore();
}
