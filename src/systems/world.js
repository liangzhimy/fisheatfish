/**
 * 纵向深海海沟世界生成器（0m ~ 4000m 四大海域地形与荧光环境物件）
 */
import { BALANCE } from '../config/balance.js';
import { getBiomeAtY } from '../config/biomes.js';
import { seededRandom } from '../core/state.js';

export function buildVerticalWorld(seed) {
  const rng = seededRandom(seed);
  const W = BALANCE.WORLD_W;
  const H = BALANCE.WORLD_H;

  // 左右岩壁控制点（每 180px 一段，形成自然起伏的海沟岩壁）
  const stepY = 180;
  const leftWall = [];
  const rightWall = [];
  for (let y = 0; y <= H + stepY; y += stepY) {
    // 越深海沟略收窄，增加压迫感与探索聚焦度
    const depthFactor = y / H;
    const baseInset = BALANCE.WALL_MARGIN + depthFactor * 60;
    const jitterL = (rng() - 0.5) * 95 + Math.sin(y * 0.0022) * 55;
    const jitterR = (rng() - 0.5) * 95 + Math.cos(y * 0.0025) * 55;
    leftWall.push({ y, x: Math.max(60, baseInset + jitterL) });
    rightWall.push({ y, x: Math.min(W - 60, W - baseInset + jitterR) });
  }

  // 岩壁荧光植物 / 珊瑚 / 沉船残骸 / 深渊热泉装饰
  const props = [];
  for (let y = 300; y < H - 200; y += 220) {
    const biome = getBiomeAtY(y);
    const side = rng() < 0.5 ? 'left' : 'right';
    const wallX = getWallXAtY(side === 'left' ? leftWall : rightWall, y, stepY);

    if (biome.id === 'sunlit') {
      props.push({
        kind: 'kelp',
        x: wallX + (side === 'left' ? 35 : -35),
        y,
        size: 55 + rng() * 55,
        side,
        color: '#2dd4bf',
        phase: rng() * Math.PI * 2,
      });
    } else if (biome.id === 'coral') {
      const coralColors = ['#f472b6', '#2dd4bf', '#facc15', '#38bdf8', '#c084fc'];
      props.push({
        kind: 'coral',
        x: wallX + (side === 'left' ? 28 : -28),
        y,
        size: 48 + rng() * 52,
        side,
        color: coralColors[Math.floor(rng() * coralColors.length)],
        phase: rng() * Math.PI * 2,
      });
    } else if (biome.id === 'shipwreck') {
      props.push({
        kind: rng() < 0.4 ? 'wreck_beam' : 'chain',
        x: side === 'left' ? wallX + 90 + rng() * 240 : wallX - 90 - rng() * 240,
        y,
        size: 90 + rng() * 90,
        rot: (rng() - 0.5) * 0.9,
        side,
        color: '#6366f1',
        phase: rng() * Math.PI * 2,
      });
    } else {
      props.push({
        kind: 'vent',
        x: wallX + (side === 'left' ? 32 : -32),
        y,
        size: 58 + rng() * 55,
        side,
        color: rng() < 0.5 ? '#f43f5e' : '#a855f7',
        phase: rng() * Math.PI * 2,
      });
    }
  }

  // 漂浮浮游生物与荧光尘埃（背景深度参照物，让玩家强烈感知速度与体型放大！）
  const motes = [];
  for (let i = 0; i < 420; i++) {
    const y = 140 + rng() * (H - 220);
    const biome = getBiomeAtY(y);
    motes.push({
      x: 100 + rng() * (W - 200),
      y,
      r: 1.5 + rng() * 3.4,
      alpha: 0.2 + rng() * 0.55,
      color: biome.accentColor,
      phase: rng() * Math.PI * 2,
      speed: 8 + rng() * 18,
    });
  }

  // 沉船区大型背景船骸剪影
  const shipSilhouettes = [
    { x: W * 0.36, y: 6900, scale: 1.15, tilt: -0.18 },
    { x: W * 0.66, y: 8150, scale: 1.35, tilt: 0.14 },
  ];

  return {
    width: W,
    height: H,
    stepY,
    leftWall,
    rightWall,
    props,
    motes,
    shipSilhouettes,
  };
}

export function getWallXAtY(wallPoints, y, stepY) {
  const idx = Math.max(0, Math.min(wallPoints.length - 2, Math.floor(y / stepY)));
  const a = wallPoints[idx];
  const b = wallPoints[idx + 1];
  const t = Math.max(0, Math.min(1, (y - a.y) / stepY));
  return a.x + (b.x - a.x) * t;
}

export function getPlayableBoundsAtY(world, y) {
  const minX = getWallXAtY(world.leftWall, y, world.stepY);
  const maxX = getWallXAtY(world.rightWall, y, world.stepY);
  return { minX, maxX };
}
