/**
 * 全手绘主角变异鱼渲染器
 * 根据当前主导流派实时切换对应手绘精修进化形态精灵，并叠加动感技能特效与 Q 弹反馈！
 */
import { ARCHETYPES } from '../config/evolutions.js';
import {
  lenToPx,
  getAbilityLevel,
  hasCombo,
  getDominantArchetype,
} from '../core/state.js';
import { getHeroSpriteRef, drawSprite } from './sprites.js';

/**
 * 触手流实时抓取延伸触手（在主角精灵下方绘制，平滑衔接）
 */
export function drawPlayerTentacles(ctx, player, timeSec) {
  if (!player.tentacles || player.tentacles.length === 0) return;
  const isThunder = hasCombo(player, 'thunder_tentacle');
  const isHydra = hasCombo(player, 'hydra_kraken');
  const baseColor = isThunder ? '#38f8ff' : isHydra ? '#fb7185' : '#d946ef';

  ctx.save();
  for (const t of player.tentacles) {
    const midX = (player.x + t.tipX) * 0.5 + Math.sin(timeSec * 6 + t.phase) * 18;
    const midY = (player.y + t.tipY) * 0.5 + Math.cos(timeSec * 6 + t.phase) * 18;

    ctx.strokeStyle = '#091326';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.quadraticCurveTo(midX, midY, t.tipX, t.tipY);
    ctx.stroke();

    ctx.strokeStyle = baseColor;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.quadraticCurveTo(midX, midY, t.tipX, t.tipY);
    ctx.stroke();

    ctx.fillStyle = isHydra ? '#ff2e54' : '#fdf4ff';
    ctx.strokeStyle = '#091326';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(t.tipX, t.tipY, isHydra ? 8.5 : 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawPlayerFish(ctx, player, timeSec) {
  const pxLen = lenToPx(player.len);
  const spec = getHeroSpriteRef(player);
  const drawW = pxLen * spec.scaleMul;
  const drawH = drawW * (spec.box[3] / spec.box[2]);

  const dom = getDominantArchetype(player);
  const archColor = dom ? ARCHETYPES[dom].color : '#38bdf8';
  const isFrenzy = (player.frenzyTimer || 0) > 0;
  const vortexLv = getAbilityLevel(player, 'abyss_suction') + getAbilityLevel(player, 'mini_whirlpool');

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);
  if (Math.cos(player.angle) < 0) ctx.scale(1, -1);

  if ((player.inkStealthTimer || 0) > 0) ctx.globalAlpha = 0.52;
  else if ((player.invuln || 0) > 0 && Math.floor(timeSec * 16) % 2 === 0) ctx.globalAlpha = 0.65;

  // 街机 Q 弹游动与吞噬张口形变（沿用上一版出色手感）
  const swimSq = Math.sin(player.swimPhase || timeSec * 7) * (player.dashTimer > 0 || isFrenzy ? 0.085 : 0.048);
  const bitePop = 1 + (player.biteSquash || 0) * 0.14;
  ctx.scale((1 + swimSq) * bitePop, (1 - swimSq * 0.7) * bitePop);
  ctx.rotate(Math.sin((player.swimPhase || 0) * 0.5) * 0.04);

  // 1. 磁吸球 / 吸附流能量光环
  if (player.magnetTimer > 0 || vortexLv > 0 || hasCombo(player, 'abyssal_maw')) {
    ctx.save();
    ctx.strokeStyle = player.magnetTimer > 0 ? 'rgba(56, 248, 255, 0.72)' : 'rgba(96, 165, 250, 0.55)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 9]);
    ctx.beginPath();
    ctx.arc(0, 0, drawW * 0.66 + Math.sin(timeSec * 7) * 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 2. 暴食狂潮 / 进化瞬间光晕
  if (isFrenzy) {
    const fg = ctx.createRadialGradient(0, 0, drawW * 0.14, 0, 0, drawW * 0.85);
    fg.addColorStop(0, 'rgba(255, 240, 120, 0.74)');
    fg.addColorStop(0.55, 'rgba(255, 136, 24, 0.34)');
    fg.addColorStop(1, 'rgba(255, 120, 0, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(0, 0, drawW * 0.85, 0, Math.PI * 2);
    ctx.fill();
  } else if (player.evoGlow > 0.05) {
    const gr = ctx.createRadialGradient(0, 0, drawW * 0.12, 0, 0, drawW * 0.82);
    gr.addColorStop(0, `${archColor}aa`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(0, 0, drawW * 0.82, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. 再生骨盾光罩
  if (player.shieldReady) {
    ctx.save();
    const shieldColor = hasCombo(player, 'storm_armor') ? '#38f8ff' : '#facc15';
    ctx.strokeStyle = shieldColor;
    ctx.fillStyle = hasCombo(player, 'storm_armor')
      ? 'rgba(56, 248, 255, 0.16)'
      : 'rgba(250, 204, 21, 0.16)';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.ellipse(0, 0, drawW * 0.56, drawH * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 4. 冲刺 / 疾流加速线
  if (player.dashTimer > 0 || player.surgeTimer > 0) {
    ctx.save();
    ctx.strokeStyle = isFrenzy ? 'rgba(255, 240, 130, 0.92)' : 'rgba(224, 248, 255, 0.88)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(-drawW * 0.45, i * drawH * 0.22);
      ctx.lineTo(-drawW * 0.88 - Math.abs(i) * 12, i * drawH * 0.25);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 5. 手绘主角核心精灵（支持受击闪白）
  if (player.hitFlash > 0) {
    ctx.filter = 'brightness(2.2) contrast(1.1)';
  }
  drawSprite(ctx, spec, 0, 0, drawW, drawH);
  ctx.filter = 'none';

  // 6. 吞噬瞬间漫画感高亮咬击线（复刻上一版打击感）
  if (player.mouthOpen > 0.25) {
    ctx.save();
    ctx.translate(drawW * 0.34, -drawH * 0.3);
    ctx.fillStyle = '#ffe135';
    ctx.strokeStyle = '#091326';
    ctx.lineWidth = 2.4;
    [[-0.35, 1], [0.22, 0.85]].forEach(([rot, sc]) => {
      ctx.save();
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-4 * sc, -20 * sc);
      ctx.lineTo(5 * sc, -22 * sc);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
  }

  ctx.restore();
}
