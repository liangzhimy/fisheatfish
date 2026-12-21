/**
 * 全手绘纵向四海域背景 + 手绘珊瑚/海藻/礁石/珍珠蚌/沉船宝箱/基因胶囊/洋流/热泉渲染器
 */
import { BALANCE } from '../config/balance.js';
import { BIOMES } from '../config/biomes.js';
import { clamp, lerp } from '../core/state.js';
import {
  IMG,
  WORLD_BOXES,
  DEEP_FISH3_BOXES,
  drawSprite,
} from './sprites.js';

function drawCoverImage(ctx, img, viewW, viewH, parallaxX = 0, parallaxY = 0, alpha = 1) {
  if (!img || !img.complete || !img.naturalWidth || alpha <= 0.01) return;
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const viewRatio = viewW / Math.max(1, viewH);
  let drawW, drawH;
  if (viewRatio > imgRatio) {
    drawW = viewW * 1.12;
    drawH = drawW / imgRatio;
  } else {
    drawH = viewH * 1.12;
    drawW = drawH * imgRatio;
  }
  const dx = (viewW - drawW) * 0.5 + parallaxX;
  const dy = (viewH - drawH) * 0.5 + parallaxY;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();
}

/**
 * 屏幕空间四层手绘海域背景无缝渐变融合（明快浅海 → 珊瑚海藻 → 幽暗沉船 → 荧光无光深渊）
 */
export function drawScreenBackdrop(ctx, state, viewW, viewH, timeSec) {
  const y = state.cam.y;
  const norm = clamp(y / BALANCE.WORLD_H, 0, 0.999);
  const seg = norm * BIOMES.length;
  const idx = Math.min(BIOMES.length - 1, Math.floor(seg));
  const localT = seg - idx;
  const cur = BIOMES[idx];
  const next = BIOMES[Math.min(BIOMES.length - 1, idx + 1)];

  // 兜底渐变底色（防止图片加载瞬间闪黑）
  const fallback = ctx.createLinearGradient(0, 0, 0, viewH);
  fallback.addColorStop(0, cur.topColor);
  fallback.addColorStop(1, cur.bottomColor);
  ctx.fillStyle = fallback;
  ctx.fillRect(0, 0, viewW, viewH);

  // 轻微视差偏移
  const px = -((state.cam.x / BALANCE.WORLD_W) - 0.5) * 48;
  const py = -((localT - 0.5) * 44);

  const curImg = IMG[cur.bgKey];
  const nextImg = IMG[next.bgKey];

  // 进入海域后 68% 起开始平滑混合下一层手绘背景
  const blendT = idx < BIOMES.length - 1 ? clamp((localT - 0.68) / 0.32, 0, 1) : 0;
  drawCoverImage(ctx, curImg, viewW, viewH, px, py, 1.0);
  if (blendT > 0.01 && nextImg) {
    drawCoverImage(ctx, nextImg, viewW, viewH, px, py * 0.6, blendT);
  }

  // 柔和深海色调统一层，确保前景手绘鱼永远高亮清晰、不与背景打架
  const washAlpha = lerp(0.14, 0.28, norm);
  ctx.save();
  ctx.fillStyle = idx === 0 ? `rgba(2, 46, 86, ${washAlpha})` : `rgba(4, 10, 28, ${washAlpha + 0.08})`;
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.restore();

  // 浅海与珊瑚带动态透射水光
  const rayAlpha = lerp(cur.lightRayAlpha, next.lightRayAlpha, blendT);
  if (rayAlpha > 0.02) {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const rx = ((i + 0.3) / 4) * viewW + Math.sin(timeSec * 0.45 + i * 1.9) * 28;
      const rw = 46 + (i % 2) * 34;
      const rg = ctx.createLinearGradient(rx, 0, rx + 65, viewH * 0.78);
      rg.addColorStop(0, `rgba(186, 230, 253, ${rayAlpha})`);
      rg.addColorStop(1, 'rgba(186, 230, 253, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(rx - rw * 0.5, 0);
      ctx.lineTo(rx + rw * 0.5, 0);
      ctx.lineTo(rx + rw * 1.4, viewH * 0.78);
      ctx.lineTo(rx + rw * 0.1, viewH * 0.78);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  return {
    darkness: lerp(cur.darkness, next.darkness, blendT),
    accent: cur.accentColor,
  };
}

/**
 * 世界空间：海面波光、气泡加速流、岩壁与手绘珊瑚海藻、珍珠蚌、沉船宝箱、远古基因胶囊、深渊热泉
 */
export function drawWorldEnvironment(ctx, state, minVisY, maxVisY, timeSec) {
  const { world } = state;

  // 1. 顶部海面波浪
  if (minVisY < BALANCE.SURFACE_Y + 180) {
    ctx.save();
    const surfGrad = ctx.createLinearGradient(0, 0, 0, BALANCE.SURFACE_Y + 75);
    surfGrad.addColorStop(0, 'rgba(224, 242, 254, 0.75)');
    surfGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = surfGrad;
    ctx.fillRect(0, 0, world.width, BALANCE.SURFACE_Y + 75);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let x = 0; x <= world.width; x += 60) {
      const wy = BALANCE.SURFACE_Y + Math.sin(x * 0.015 + timeSec * 2.4) * 9;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 2. 四海域分界线标尺
  ctx.save();
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const b of BIOMES) {
    if (b.minY > 0 && b.minY >= minVisY - 80 && b.minY <= maxVisY + 80) {
      ctx.strokeStyle = `${b.accentColor}66`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([16, 12]);
      ctx.beginPath();
      ctx.moveTo(140, b.minY);
      ctx.lineTo(world.width - 140, b.minY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(4, 10, 24, 0.85)';
      ctx.lineWidth = 4;
      ctx.strokeText(`▼ ${b.name} · ${b.minDepth}m ▼`, world.width * 0.5, b.minY - 12);
      ctx.fillStyle = b.accentColor;
      ctx.fillText(`▼ ${b.name} · ${b.minDepth}m ▼`, world.width * 0.5, b.minY - 12);
    }
  }
  ctx.restore();

  // 3. 海洋气泡加速流
  for (const cur of world.currents) {
    if (cur.y + cur.h < minVisY || cur.y - cur.h > maxVisY) continue;
    ctx.save();
    const grad = ctx.createLinearGradient(cur.x, cur.y - cur.h * 0.5, cur.x, cur.y + cur.h * 0.5);
    grad.addColorStop(0, 'rgba(56, 248, 255, 0)');
    grad.addColorStop(0.5, 'rgba(56, 248, 255, 0.16)');
    grad.addColorStop(1, 'rgba(56, 248, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cur.x - cur.w * 0.5, cur.y - cur.h * 0.5, cur.w, cur.h);

    ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let s = -2; s <= 2; s++) {
      const sx = cur.x + s * 28;
      const offset = ((timeSec * 140 * cur.dirY + s * 75) % cur.h + cur.h) % cur.h;
      const sy = cur.y - cur.h * 0.5 + offset;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + cur.dirX * 36, sy + cur.dirY * 42);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. 漂浮气泡与微光浮游颗粒（浅海用 world_sheet 手绘气泡贴图！）
  const bubbleRef = { sheet: 'world', box: WORLD_BOXES.bubble1 };
  ctx.save();
  for (const m of world.motes) {
    if (m.y < minVisY - 40 || m.y > maxVisY + 40) continue;
    const driftX = m.x + Math.sin(timeSec * 0.7 + m.phase) * 14;
    const driftY = m.y + Math.cos(timeSec * 0.55 + m.phase) * 12;
    ctx.globalAlpha = m.alpha * (0.65 + 0.35 * Math.sin(timeSec * 2 + m.phase));
    if (m.isBubble && IMG.world?.complete) {
      drawSprite(ctx, bubbleRef, driftX, driftY, m.r * 3.8, m.r * 3.8);
    } else {
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(driftX, driftY, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 5. 左右海沟岩壁
  const startIdx = Math.max(0, Math.floor(minVisY / world.stepY) - 1);
  const endIdx = Math.min(world.leftWall.length - 1, Math.ceil(maxVisY / world.stepY) + 1);
  ctx.save();
  ctx.fillStyle = '#07152e';
  ctx.strokeStyle = '#020612';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-260, world.leftWall[startIdx].y);
  for (let i = startIdx; i <= endIdx; i++) ctx.lineTo(world.leftWall[i].x, world.leftWall[i].y);
  ctx.lineTo(-260, world.leftWall[endIdx].y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(world.width + 260, world.rightWall[startIdx].y);
  for (let i = startIdx; i <= endIdx; i++) ctx.lineTo(world.rightWall[i].x, world.rightWall[i].y);
  ctx.lineTo(world.width + 260, world.rightWall[endIdx].y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 6. 岩壁手绘珊瑚、摇曳海藻、礁石（全部直接复用 world_sheet.webp！）
  for (const prop of world.props) {
    if (prop.y < minVisY - 180 || prop.y > maxVisY + 180) continue;
    const box = WORLD_BOXES[prop.spriteKey];
    if (!box) continue;
    ctx.save();
    ctx.translate(prop.x, prop.y);
    if (prop.flip) ctx.scale(-1, 1);
    if (prop.sway) {
      ctx.transform(1, 0, Math.sin(timeSec * 1.9 + prop.phase) * 0.12, 1, 0, 0);
    }
    drawSprite(ctx, { sheet: 'world', box }, 0, 0, box[2] * prop.scale, box[3] * prop.scale);
    ctx.restore();
  }

  // 7. 深渊火山热泉
  for (const v of world.vents) {
    if (v.y < minVisY - 260 || v.y > maxVisY + 260) continue;
    ctx.save();
    drawSprite(ctx, { sheet: 'world', box: WORLD_BOXES.rock2 }, v.x, v.y + 18, 130, 70);
    const glow = ctx.createRadialGradient(v.x, v.y, 10, v.x, v.y, v.erupting ? 110 : 55);
    glow.addColorStop(0, v.erupting ? 'rgba(56, 248, 255, 0.85)' : 'rgba(244, 63, 94, 0.45)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(v.x, v.y, v.erupting ? 110 : 55, 0, Math.PI * 2);
    ctx.fill();

    if (v.erupting) {
      const colGrad = ctx.createLinearGradient(v.x, v.y, v.x, v.y - 280);
      colGrad.addColorStop(0, 'rgba(56, 248, 255, 0.58)');
      colGrad.addColorStop(1, 'rgba(56, 248, 255, 0)');
      ctx.fillStyle = colGrad;
      ctx.fillRect(v.x - 42, v.y - 280, 84, 280);
    }
    ctx.restore();
  }

  // 8. 深海珍珠蚌（手绘 clamOpen / clamClosed）
  for (const clam of world.clams) {
    if (clam.y < minVisY - 120 || clam.y > maxVisY + 120) continue;
    const isOpen = clam.cooldown <= 0;
    const bob = Math.sin(timeSec * 2.5 + clam.anim) * 4;
    ctx.save();
    if (isOpen) {
      const rg = ctx.createRadialGradient(clam.x, clam.y + bob, 10, clam.x, clam.y + bob, 66);
      rg.addColorStop(0, 'rgba(253, 224, 71, 0.48)');
      rg.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(clam.x, clam.y + bob, 66, 0, Math.PI * 2);
      ctx.fill();
    }
    const box = isOpen ? WORLD_BOXES.clamOpen : WORLD_BOXES.clamClosed;
    drawSprite(ctx, { sheet: 'world', box }, clam.x, clam.y + bob, isOpen ? 92 : 76);
    ctx.restore();
  }

  // 9. 沉船宝箱（手绘 treasure_chest）
  for (const ch of world.chests) {
    if (ch.opened || ch.y < minVisY - 140 || ch.y > maxVisY + 140) continue;
    const bob = Math.sin(timeSec * 2.2 + ch.anim) * 5;
    ctx.save();
    const rg = ctx.createRadialGradient(ch.x, ch.y + bob, 14, ch.x, ch.y + bob, 82);
    rg.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
    rg.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(ch.x, ch.y + bob, 82, 0, Math.PI * 2);
    ctx.fill();
    drawSprite(ctx, { sheet: 'deepFish3', box: DEEP_FISH3_BOXES.treasure_chest }, ch.x, ch.y + bob, 106);
    ctx.restore();
  }

  // 10. 远古基因胶囊（手绘 gene_capsule）
  for (const cap of world.capsules) {
    if (cap.opened || cap.y < minVisY - 140 || cap.y > maxVisY + 140) continue;
    const bob = Math.sin(timeSec * 2.8 + cap.anim) * 7;
    ctx.save();
    ctx.translate(cap.x, cap.y + bob);
    const rg = ctx.createRadialGradient(0, 0, 12, 0, 0, 80);
    rg.addColorStop(0, 'rgba(232, 121, 249, 0.58)');
    rg.addColorStop(0.6, 'rgba(56, 248, 255, 0.25)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, 80, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(Math.sin(timeSec * 1.8 + cap.anim) * 0.15);
    drawSprite(ctx, { sheet: 'deepFish3', box: DEEP_FISH3_BOXES.gene_capsule }, 0, 0, 88);
    ctx.restore();
  }

  // 11. 深渊封底
  if (maxVisY > BALANCE.WORLD_H - 220) {
    ctx.save();
    ctx.fillStyle = '#050816';
    ctx.fillRect(0, BALANCE.WORLD_H - 90, world.width, 300);
    ctx.strokeStyle = '#c084fc88';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, BALANCE.WORLD_H - 90);
    ctx.lineTo(world.width, BALANCE.WORLD_H - 90);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawAbyssLightingOverlay(ctx, state, viewW, viewH, scale, darkness) {
  if (darkness <= 0.03) return;
  const p = state.player;
  const px = (p.x - state.cam.x) * scale + viewW * 0.5;
  const py = (p.y - state.cam.y) * scale + viewH * 0.5;
  const lightR = Math.max(viewW, viewH) * 0.52;

  ctx.save();
  const rad = ctx.createRadialGradient(px, py, lightR * 0.28, px, py, lightR);
  rad.addColorStop(0, 'rgba(4, 6, 20, 0)');
  rad.addColorStop(0.68, `rgba(4, 6, 20, ${darkness * 0.45})`);
  rad.addColorStop(1, `rgba(3, 5, 16, ${darkness * 0.84})`);
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.restore();
}
