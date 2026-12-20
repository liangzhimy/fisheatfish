/**
 * 四大纵向深海海域定义（0m ~ 4000m，对应 y: 0 ~ 12000）
 */

export const BIOMES = [
  {
    id: 'sunlit',
    index: 0,
    name: '阳光浅海',
    subtitle: '0m - 1000m · 浅层觅食区',
    minY: 0,
    maxY: 3000,
    minDepth: 0,
    maxDepth: 1000,
    // 精致暗黑卡通 + 生物荧光的浅海过渡（清透深青蓝，非刺眼白）
    topColor: '#0c4a6e',
    bottomColor: '#072a47',
    fogColor: 'rgba(14, 116, 144, 0.14)',
    accentColor: '#38bdf8',
    lightRayAlpha: 0.22,
    biolumAlpha: 0.18,
    darkness: 0.0,
    expMult: 1.0,
    bossId: 'boss_piranha',
    bossTriggerY: 2500,
    bossReqLevel: 4,
    normalPool: [
      { id: 'sardine', weight: 34 },
      { id: 'clownfish', weight: 28 },
      { id: 'flyingfish', weight: 20 },
      { id: 'snapper', weight: 12 },
    ],
    genePool: [
      { id: 'piranha', weight: 40 },
      { id: 'puffer', weight: 32 },
      { id: 'octopus', weight: 18 },
      { id: 'eel', weight: 10 },
    ],
    predatorPool: [
      { id: 'snapper', weight: 55 },
      { id: 'swordfish', weight: 45 },
    ],
  },
  {
    id: 'coral',
    index: 1,
    name: '珊瑚海沟',
    subtitle: '1000m - 2000m · 基因富集带',
    minY: 3000,
    maxY: 6000,
    minDepth: 1000,
    maxDepth: 2000,
    topColor: '#072a47',
    bottomColor: '#0a1f3d',
    fogColor: 'rgba(16, 185, 129, 0.12)',
    accentColor: '#2dd4bf',
    lightRayAlpha: 0.08,
    biolumAlpha: 0.42,
    darkness: 0.14,
    expMult: 1.35,
    bossId: 'boss_crab',
    bossTriggerY: 5450,
    bossReqLevel: 6,
    normalPool: [
      { id: 'clownfish', weight: 16 },
      { id: 'snapper', weight: 26 },
      { id: 'lantern_fry', weight: 26 },
      { id: 'tang', weight: 22 },
      { id: 'swordfish', weight: 10 },
    ],
    genePool: [
      { id: 'eel', weight: 28 },
      { id: 'octopus', weight: 28 },
      { id: 'puffer', weight: 20 },
      { id: 'jellyfish', weight: 14 },
      { id: 'piranha', weight: 10 },
    ],
    predatorPool: [
      { id: 'swordfish', weight: 55 },
      { id: 'ironscale', weight: 45 },
    ],
  },
  {
    id: 'shipwreck',
    index: 2,
    name: '幽暗沉船',
    subtitle: '2000m - 3000m · 沉骸伏击区',
    minY: 6000,
    maxY: 9000,
    minDepth: 2000,
    maxDepth: 3000,
    topColor: '#0a1f3d',
    bottomColor: '#0b1128',
    fogColor: 'rgba(99, 102, 241, 0.14)',
    accentColor: '#a78bfa',
    lightRayAlpha: 0.02,
    biolumAlpha: 0.72,
    darkness: 0.30,
    expMult: 1.75,
    bossId: 'boss_shark',
    bossTriggerY: 8400,
    bossReqLevel: 8,
    normalPool: [
      { id: 'lantern_fry', weight: 20 },
      { id: 'tang', weight: 18 },
      { id: 'ghostfish', weight: 26 },
      { id: 'swordfish', weight: 18 },
      { id: 'ironscale', weight: 18 },
    ],
    genePool: [
      { id: 'whaleshark', weight: 26 },
      { id: 'jellyfish', weight: 26 },
      { id: 'eel', weight: 18 },
      { id: 'octopus', weight: 16 },
      { id: 'piranha', weight: 14 },
    ],
    predatorPool: [
      { id: 'ironscale', weight: 45 },
      { id: 'viperfish', weight: 55 },
    ],
  },
  {
    id: 'abyss',
    index: 3,
    name: '无光深渊',
    subtitle: '3000m - 4000m · 终极异变域',
    minY: 9000,
    maxY: 12000,
    minDepth: 3000,
    maxDepth: 4000,
    topColor: '#0b1128',
    bottomColor: '#050510',
    fogColor: 'rgba(192, 38, 211, 0.14)',
    accentColor: '#f43f5e',
    lightRayAlpha: 0.0,
    biolumAlpha: 1.0,
    darkness: 0.44,
    expMult: 2.3,
    bossId: 'boss_kraken',
    bossTriggerY: 11200,
    bossReqLevel: 10,
    normalPool: [
      { id: 'ghostfish', weight: 22 },
      { id: 'ironscale', weight: 22 },
      { id: 'viperfish', weight: 24 },
      { id: 'void_ray', weight: 20 },
      { id: 'coelacanth', weight: 12 },
    ],
    genePool: [
      { id: 'whaleshark', weight: 22 },
      { id: 'jellyfish', weight: 20 },
      { id: 'eel', weight: 16 },
      { id: 'octopus', weight: 16 },
      { id: 'piranha', weight: 14 },
      { id: 'puffer', weight: 12 },
    ],
    predatorPool: [
      { id: 'viperfish', weight: 40 },
      { id: 'void_ray', weight: 35 },
      { id: 'coelacanth', weight: 25 },
    ],
  },
];

export function getBiomeAtY(y) {
  for (let i = BIOMES.length - 1; i >= 0; i--) {
    if (y >= BIOMES[i].minY) return BIOMES[i];
  }
  return BIOMES[0];
}

export function getDepthMeters(y) {
  return Math.max(0, Math.min(4000, Math.round((y - 110) / 2.97)));
}
