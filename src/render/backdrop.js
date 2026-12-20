/**
 * 纵向四海域深海背景、海面丁达尔光束、沉船剪影、海沟岩壁与生物荧光颗粒渲染器
 */
import { BALANCE } from '../config/balance.js';
import { BIOMES } from '../config/biomes.js';
import { clamp, lerp } from '../core/state.js';

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpColor(hexA, hexB, t) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const r = Math.round(lerp(a[0], b[0], t));
  const g = Math.round(lerp(a[1], b[1], t));
  const bl = Math.round(lerp(a[2], b[2], t));
  return `rgb(${r},${g},${bl})`;
}

export function getDepthPalette(y) {
  const norm = clamp(y / BALANCE.WORLD_H, 0, 0.999);
  const seg = norm * BIOMES.length;
  const idx = Math.min(BIOMES.length - 1, Math.floor(seg));
  const localT = seg - idx;
  const cur = BIOMES[idx];
  const next = BIOMES[Math.min(BIOMES.length - 1, idx + 1)];
  return {
    top: lerpColor(cur.topColor, next.topColor, localT * 0.65),
    bottom: lerpColor(cur.bottomColor, next.bottomColor, localT),
    rayAlpha: lerp(cur.lightRayAlpha, next.lightRayAlpha, localT),
    darkness: lerp(cur.darkness, next.darkness, localT),
    accent: cur.accentColor,
  };
}

/**
 * 屏幕空间渐变背景与海面透射光柱
 */
export function drawScreenBackdrop(ctx, state, viewW, viewH, timeSec) {
  const pal = getDepthPalette(state.cam.y);
  const grad = ctx.createLinearGradient(0, 0, 0, viewH);
  grad.addColorStop(0, pal.top);
  grad.addColorStop(1, pal.bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, viewW, viewH);

  // 浅海与珊瑚带丁达尔水下光柱
  if (pal.rayAlpha > 0.01) {
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const rx = ((i + 0.35) / 5) * viewW + Math.sin(timeSec * 0.45 + i * 1.7) * 34;
      const rw = 42 + (i % 2) * 36;
      const rg = ctx.createLinearGradient(rx, 0, rx + 70, viewH * 0.85);
      rg.addColorStop(0, `rgba(125, 211, 252, ${pal.rayAlpha})`);
      rg.addColorStop(1, 'rgba(125, 211, 252, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(rx - rw * 0.5, 0);
      ctx.lineTo(rx + rw * 0.5, 0);
      ctx.lineTo(rx + rw * 1.45, viewH * 0.85);
      ctx.lineTo(rx + rw * 0.15, viewH * 0.85);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  return pal;
}

/**
 * 世界空间海沟背景：海面波纹、沉船剪影、海沟岩壁、荧光植物、深度标线、浮游荧光粒子
 */
export function drawWorldEnvironment(ctx, state, minVisY, maxVisY, timeSec) {
  const { world } = state;

  // 1. 顶部海面波浪光带
  if (minVisY < BALANCE.SURFACE_Y + 180) {
    ctx.save();
    const surfGrad = ctx.createLinearGradient(0, 0, 0, BALANCE.SURFACE_Y + 70);
    surfGrad.addColorStop(0, 'rgba(186, 230, 253, 0.52)');
    surfGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = surfGrad;
    ctx.fillRect(0, 0, world.width, BALANCE.SURFACE_Y + 70);

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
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

  // 2. 四海域分界虚线标尺（增强纵向探索的空间坐标感）
  ctx.save();
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const b of BIOMES) {
    if (b.minY > 0 && b.minY >= minVisY - 80 && b.minY <= maxVisY + 80) {
      ctx.strokeStyle = `${b.accentColor}44`;
      ctx.lineWidth = 2;
      ctx.setLineDash([16, 14]);
      ctx.beginPath();
      ctx.moveTo(140, b.minY);
      ctx.lineTo(world.width - 140, b.minY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = `${b.accentColor}aa`;
      ctx.fillText(`▼ ${b.name} · ${b.minDepth}m ▼`, world.width * 0.5, b.minY - 12);
    }
  }
  ctx.restore();

  // 3. 幽暗沉船区巨型船骸剪影（低对比度背景层，不干扰前景战斗）
  for (const ship of world.shipSilhouettes) {
    if (ship.y < minVisY - 450 || ship.y > maxVisY + 450) continue;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.tilt);
    ctx.scale(ship.scale, ship.scale);
    ctx.fillStyle = 'rgba(8, 12, 30, 0.55)';
    ctx.strokeStyle = 'rgba(99, 102, 241, 0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-260, -25);
    ctx.lineTo(240, -40);
    ctx.lineTo(185, 90);
    ctx.lineTo(-210, 85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 断桅
    ctx.fillRect(-35, -220, 18, 195);
    ctx.fillRect(75, -160, 14, 130);
    // 幽光舷窗
    ctx.fillStyle = 'rgba(129, 140, 248, 0.32)';
    for (let w = -150; w <= 120; w += 65) {
      ctx.beginPath();
      ctx.arc(w, 25, 11, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. 漂浮生物荧光颗粒（速度与体型放大的绝佳参照物）
  ctx.save();
  for (const m of world.motes) {
    if (m.y < minVisY - 40 || m.y > maxVisY + 40) continue;
    const pulse = 0.55 + 0.45 * Math.sin(timeSec * 2.1 + m.phase);
    const driftX = m.x + Math.sin(timeSec * 0.6 + m.phase) * 16;
    const driftY = m.y + Math.cos(timeSec * 0.5 + m.phase) * 12;
    ctx.globalAlpha = m.alpha * pulse;
    ctx.fillStyle = m.color;
    ctx.beginPath();
    ctx.arc(driftX, driftY, m.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 5. 左右海沟岩壁（深色实体 + 柔和荧光轮廓，明确边界）
  const startIdx = Math.max(0, Math.floor(minVisY / world.stepY) - 1);
  const endIdx = Math.min(world.leftWall.length - 1, Math.ceil(maxVisY / world.stepY) + 1);

  ctx.save();
  // 左岩壁
  ctx.fillStyle = '#040914';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-260, world.leftWall[startIdx].y);
  for (let i = startIdx; i <= endIdx; i++) {
    ctx.lineTo(world.leftWall[i].x, world.leftWall[i].y);
  }
  ctx.lineTo(-260, world.leftWall[endIdx].y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 右岩壁
  ctx.beginPath();
  ctx.moveTo(world.width + 260, world.rightWall[startIdx].y);
  for (let i = startIdx; i <= endIdx; i++) {
    ctx.lineTo(world.rightWall[i].x, world.rightWall[i].y);
  }
  ctx.lineTo(world.width + 260, world.rightWall[endIdx].y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 6. 岩壁荧光装饰（海藻 / 发光珊瑚 / 沉船锁链 / 深渊热泉）
  for (const prop of world.props) {
    if (prop.y < minVisY - 160 || prop.y > maxVisY + 160) continue;
    ctx.save();
    ctx.translate(prop.x, prop.y);
    const sway = Math.sin(timeSec * 1.8 + prop.phase) * 0.16;

    if (prop.kind === 'kelp') {
      ctx.strokeStyle = prop.color;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(Math.sin(timeSec + prop.phase) * 26, -prop.size * 0.5, sway * 95, -prop.size);
      ctx.stroke();
    } else if (prop.kind === 'coral') {
      ctx.fillStyle = prop.color;
      ctx.globalAlpha = 0.45;
      for (let b = -1; b <= 1; b++) {
        ctx.beginPath();
        ctx.ellipse(b * 18, -prop.size * 0.3, 12, prop.size * 0.42, b * 0.35 + sway * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(0, -prop.size * 0.55, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.kind === 'wreck_beam' || prop.kind === 'chain') {
      ctx.rotate(prop.rot || 0);
      ctx.strokeStyle = 'rgba(129, 140, 248, 0.32)';
      ctx.lineWidth = prop.kind === 'chain' ? 4 : 10;
      ctx.setLineDash(prop.kind === 'chain' ? [10, 8] : []);
      ctx.beginPath();
      ctx.moveTo(-prop.size * 0.5, 0);
      ctx.lineTo(prop.size * 0.5, 0);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (prop.kind === 'vent') {
      const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, prop.size * 1.1);
      glow.addColorStop(0, `${prop.color}88`);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, prop.size * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 7. 深渊海底封底
  if (maxVisY > BALANCE.WORLD_H - 220) {
    ctx.save();
    ctx.fillStyle = '#03040a';
    ctx.fillRect(0, BALANCE.WORLD_H - 90, world.width, 300);
    ctx.strokeStyle = '#f43f5e88';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, BALANCE.WORLD_H - 90);
    ctx.lineTo(world.width, BALANCE.WORLD_H - 90);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * 深海黑暗生物荧光遮罩（仅在 2000m+ 幽暗沉船与无光深渊逐渐增强氛围，确保主角周边永远高亮清晰）
 */
export function drawAbyssLightingOverlay(ctx, state, viewW, viewH, scale, darkness) {
  if (darkness <= 0.02) return;
  const p = state.player;
  const px = (p.x - state.cam.x) * scale + viewW * 0.5;
  const py = (p.y - state.cam.y) * scale + viewH * 0.5;
  const lightR = Math.max(viewW, viewH) * 0.46;

  ctx.save();
  const rad = ctx.createRadialGradient(px, py, lightR * 0.24, px, py, lightR);
  rad.addColorStop(0, 'rgba(3, 6, 18, 0)');
  rad.addColorStop(0.65, `rgba(3, 6, 18, ${darkness * 0.52})`);
  rad.addColorStop(1, `rgba(2, 4, 12, ${darkness * 0.92})`);
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.restore();
}
