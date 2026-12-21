/**
 * 纵向深海海沟世界生成器（手绘礁石珊瑚装饰 + 珍珠蚌 + 沉船宝箱 + 远古基因胶囊 + 气泡洋流 + 深渊热泉）
 */
import { BALANCE } from '../config/balance.js';
import { getBiomeAtY } from '../config/biomes.js';
import { seededRandom } from '../core/state.js';

export function buildVerticalWorld(seed) {
  const rng = seededRandom(seed);
  const W = BALANCE.WORLD_W;
  const H = BALANCE.WORLD_H;

  // 左右岩壁控制点
  const stepY = 180;
  const leftWall = [];
  const rightWall = [];
  for (let y = 0; y <= H + stepY; y += stepY) {
    const depthFactor = y / H;
    const baseInset = BALANCE.WALL_MARGIN + depthFactor * 65;
    const jitterL = (rng() - 0.5) * 90 + Math.sin(y * 0.0022) * 52;
    const jitterR = (rng() - 0.5) * 90 + Math.cos(y * 0.0025) * 52;
    leftWall.push({ y, x: Math.max(60, baseInset + jitterL) });
    rightWall.push({ y, x: Math.min(W - 60, W - baseInset + jitterR) });
  }

  // 手绘 world_sheet.webp 珊瑚/海藻/礁石沿岩壁装饰
  const coralKeys = ['coralOrange', 'coralPurple', 'coralYellow', 'coralBlue', 'coralPink'];
  const kelpKeys = ['kelp1', 'kelp2', 'kelp3', 'kelp4', 'kelp5', 'kelp7', 'kelp8'];
  const reefKeys = ['reefCluster1', 'reefCluster2', 'reefCluster3'];
  const rockKeys = ['rock1', 'rock2', 'rock3'];

  const props = [];
  for (let y = 260; y < H - 180; y += 195) {
    const biome = getBiomeAtY(y);
    for (const side of ['left', 'right']) {
      if (rng() < 0.32) continue;
      const wallX = getWallXAtY(side === 'left' ? leftWall : rightWall, y, stepY);
      const offsetX = side === 'left' ? 32 + rng() * 36 : -(32 + rng() * 36);
      let spriteKey;
      let scale = 1.0 + rng() * 0.45;
      if (biome.id === 'sunlit') {
        spriteKey = rng() < 0.45 ? coralKeys[Math.floor(rng() * coralKeys.length)] : rng() < 0.7 ? kelpKeys[Math.floor(rng() * kelpKeys.length)] : reefKeys[Math.floor(rng() * reefKeys.length)];
      } else if (biome.id === 'coral') {
        spriteKey = rng() < 0.55 ? kelpKeys[Math.floor(rng() * kelpKeys.length)] : coralKeys[Math.floor(rng() * coralKeys.length)];
        scale *= 1.12;
      } else if (biome.id === 'shipwreck') {
        spriteKey = rng() < 0.55 ? rockKeys[Math.floor(rng() * rockKeys.length)] : coralKeys[1];
      } else {
        spriteKey = rng() < 0.6 ? rockKeys[Math.floor(rng() * rockKeys.length)] : 'coralPurple';
      }
      props.push({
        spriteKey,
        x: wallX + offsetX,
        y,
        scale,
        flip: side === 'right',
        phase: rng() * Math.PI * 2,
        sway: spriteKey.startsWith('kelp') || spriteKey.startsWith('coral'),
      });
    }
  }

  // 1. 深海珍珠蚌（10 只分布全海沟，回血 / 满血送经验+加速）
  const clams = [];
  for (let y = 950; y < H - 450; y += 1080) {
    const side = rng() < 0.5 ? 'left' : 'right';
    const bounds = getPlayableBoundsAtY({ leftWall, rightWall, stepY }, y);
    const x =
      side === 'left'
        ? bounds.minX + 120 + rng() * 240
        : bounds.maxX - 120 - rng() * 240;
    clams.push({ x, y, cooldown: 0, anim: rng() * 6 });
  }

  // 2. 沉船宝箱（9 只，集中在 1400m ~ 3800m，撞开爆基因结晶 + 2 颗随机基因球！）
  const chests = [];
  for (let y = 3800; y < H - 500; y += 880) {
    const bounds = getPlayableBoundsAtY({ leftWall, rightWall, stepY }, y);
    const x = bounds.minX + 220 + rng() * Math.max(200, bounds.maxX - bounds.minX - 440);
    chests.push({ x, y, opened: false, respawnTimer: 0, anim: rng() * 6 });
  }

  // 3. 远古基因胶囊（8 只，每海域 2 只，撞开直爆 3 颗随机基因球！）
  const capsules = [];
  for (let y = 1350; y < H - 400; y += 1350) {
    const bounds = getPlayableBoundsAtY({ leftWall, rightWall, stepY }, y);
    const x = bounds.minX + 240 + rng() * Math.max(200, bounds.maxX - bounds.minX - 480);
    capsules.push({ x, y, opened: false, respawnTimer: 0, anim: rng() * 6 });
  }

  // 4. 海洋气泡加速流（10 道竖向/斜向水流加速通道）
  const currents = [];
  for (let y = 900; y < H - 600; y += 1080) {
    const bounds = getPlayableBoundsAtY({ leftWall, rightWall, stepY }, y);
    const x = bounds.minX + 260 + rng() * Math.max(180, bounds.maxX - bounds.minX - 520);
    const dirY = rng() < 0.6 ? 1 : -1; // 多数助推下潜，少数助推上浮逃生
    currents.push({
      x,
      y,
      w: 170,
      h: 460,
      dirX: (rng() - 0.5) * 0.4,
      dirY,
      phase: rng() * 6,
    });
  }

  // 5. 深渊火山热泉（6 座位于幽暗沉船深处与无光深渊，周期喷发击晕削弱经过的敌人！）
  const vents = [];
  for (let y = 7600; y < H - 350; y += 720) {
    const side = rng() < 0.5 ? 'left' : 'right';
    const bounds = getPlayableBoundsAtY({ leftWall, rightWall, stepY }, y);
    const x =
      side === 'left'
        ? bounds.minX + 160 + rng() * 260
        : bounds.maxX - 160 - rng() * 260;
    vents.push({
      x,
      y,
      timer: 1.5 + rng() * 3.5,
      erupting: false,
      eruptLeft: 0,
      r: 175,
    });
  }

  // 漂浮气泡与微光浮游生物
  const motes = [];
  for (let i = 0; i < 360; i++) {
    const y = 140 + rng() * (H - 220);
    const biome = getBiomeAtY(y);
    motes.push({
      x: 110 + rng() * (W - 220),
      y,
      r: 2 + rng() * 3.4,
      alpha: 0.25 + rng() * 0.5,
      color: biome.accentColor,
      phase: rng() * Math.PI * 2,
      isBubble: biome.index <= 1 && rng() < 0.55,
    });
  }

  return {
    width: W,
    height: H,
    stepY,
    leftWall,
    rightWall,
    props,
    clams,
    chests,
    capsules,
    currents,
    vents,
    motes,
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
