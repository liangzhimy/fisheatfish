/**
 * 18 种普通鱼 & 特殊基因生物程序化暗黑荧光渲染器
 * 强调「一秒可读」：剪影辨识度、基因光环、天敌红色尖牙警告、可反杀绿色高光！
 */
import { SPECIES } from '../config/species.js';
import { ARCHETYPES } from '../config/evolutions.js';
import { lenToPx, canPlayerEatFish, isFishPredator } from '../core/state.js';

export function drawCreature(ctx, f, player, timeSec) {
  const sp = SPECIES[f.species];
  if (!sp) return;

  const effLen = f.len * (f.shrinkScale ?? 1.0);
  const w = lenToPx(effLen);
  const h = w * (sp.shape === 'puffer' && f.inflated ? 0.92 : sp.shape === 'eel' ? 0.32 : 0.52);

  const edible = player ? canPlayerEatFish(player, f) : true;
  const predator = player ? isFishPredator(player, f) : false;
  const isRevengeReady = edible && f.wasPredator;

  ctx.save();
  ctx.translate(f.x, f.y);

  // 1. 特殊基因生物专属荧光光环（让玩家一眼锁定「我想吃的基因」！）
  if (sp.gene) {
    const arch = ARCHETYPES[sp.gene];
    const pulse = 0.86 + 0.16 * Math.sin(timeSec * 5 + f.uid);
    const rg = ctx.createRadialGradient(0, 0, w * 0.15, 0, 0, w * 0.82 * pulse);
    rg.addColorStop(0, `${arch.color}44`);
    rg.addColorStop(0.7, `${arch.color}18`);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.82 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // 虚线基因环
    ctx.strokeStyle = `${arch.color}bb`;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.58 * pulse, timeSec * 1.4, timeSec * 1.4 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 2. 可反杀曾经的天敌：翠绿荧光高光圈！
  if (isRevengeReady) {
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.62 + Math.sin(timeSec * 8) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 旋转本体
  ctx.save();
  if (sp.shape === 'jellyfish' || sp.shape === 'octopus') {
    ctx.rotate(Math.sin(f.anim * 2.2) * 0.14);
  } else {
    ctx.rotate(f.angle);
    if (Math.cos(f.angle) < 0) ctx.scale(1, -1);
  }

  if (sp.translucent) ctx.globalAlpha = 0.72;
  const swim = Math.sin(f.anim * 7.5);
  ctx.strokeStyle = '#060a14';
  ctx.lineWidth = Math.max(2, w * 0.04);

  // === 按不同物种剪影绘制 ===
  if (sp.shape === 'jellyfish') {
    // 发光伞盖 + 毒丝
    ctx.strokeStyle = sp.finColor;
    ctx.lineWidth = 2.6;
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(k * w * 0.12, h * 0.1);
      ctx.quadraticCurveTo(
        k * w * 0.15 + Math.sin(f.anim * 5 + k) * 9,
        h * 0.55,
        k * w * 0.1 + Math.cos(f.anim * 4 + k) * 8,
        h * 0.95
      );
      ctx.stroke();
    }
    ctx.fillStyle = sp.bodyColor;
    ctx.strokeStyle = '#060a14';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.42, Math.PI, 0);
    ctx.quadraticCurveTo(0, h * 0.25, -w * 0.42, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (sp.shape === 'octopus') {
    // 6 条摆动小触手 + 圆头
    ctx.strokeStyle = sp.bodyColor;
    ctx.lineWidth = Math.max(3, w * 0.08);
    ctx.lineCap = 'round';
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(k * w * 0.1, h * 0.14);
      ctx.quadraticCurveTo(
        k * w * 0.24 + Math.sin(f.anim * 5 + k) * 10,
        h * 0.5,
        k * w * 0.26,
        h * 0.82
      );
      ctx.stroke();
    }
    ctx.fillStyle = sp.bodyColor;
    ctx.strokeStyle = '#060a14';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.1, w * 0.38, h * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 大眼睛
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-w * 0.12, -h * 0.04, w * 0.08, 0, Math.PI * 2);
    ctx.arc(w * 0.12, -h * 0.04, w * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090d1f';
    ctx.beginPath();
    ctx.arc(-w * 0.12, -h * 0.04, w * 0.04, 0, Math.PI * 2);
    ctx.arc(w * 0.12, -h * 0.04, w * 0.04, 0, Math.PI * 2);
    ctx.fill();
  } else if (sp.shape === 'eel') {
    // S 形蛇身电鳗
    ctx.strokeStyle = '#060a14';
    ctx.lineWidth = h * 0.85;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.45, 0);
    ctx.bezierCurveTo(w * 0.15, swim * 14, -w * 0.15, -swim * 14, -w * 0.55, swim * 10);
    ctx.stroke();

    ctx.strokeStyle = sp.bodyColor;
    ctx.lineWidth = h * 0.62;
    ctx.stroke();

    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(w * 0.34, -h * 0.1, Math.max(3, w * 0.055), 0, Math.PI * 2);
    ctx.fill();
  } else if (sp.shape === 'puffer') {
    const r = w * (f.inflated ? 0.48 : 0.34);
    if (f.inflated) {
      ctx.fillStyle = '#fef08a';
      for (let s = 0; s < 10; s++) {
        const a = (s / 10) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.14) * r * 0.9, Math.sin(a - 0.14) * r * 0.9);
        ctx.lineTo(Math.cos(a) * r * 1.38, Math.sin(a) * r * 1.38);
        ctx.lineTo(Math.cos(a + 0.14) * r * 0.9, Math.sin(a + 0.14) * r * 0.9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.fillStyle = f.inflated ? '#f59e0b' : sp.bodyColor;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(r * 0.42, -r * 0.2, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090d1f';
    ctx.beginPath();
    ctx.arc(r * 0.48, -r * 0.2, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
  } else if (sp.shape === 'ray') {
    // 魔鬼鳐菱形双翼
    ctx.fillStyle = sp.bodyColor;
    ctx.beginPath();
    ctx.moveTo(w * 0.46, 0);
    ctx.quadraticCurveTo(w * 0.05, -h * (1.05 + swim * 0.12), -w * 0.34, 0);
    ctx.quadraticCurveTo(w * 0.05, h * (1.05 - swim * 0.12), w * 0.46, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 长尾
    ctx.strokeStyle = sp.finColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-w * 0.34, 0);
    ctx.lineTo(-w * 0.78, swim * 10);
    ctx.stroke();
    ctx.fillStyle = sp.glowColor;
    ctx.beginPath();
    ctx.arc(w * 0.22, -h * 0.14, 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 通用精美暗黑卡通鱼体（支持 spear 剑鱼 / fang 獠牙 / whale 鲸鲨 / winged 飞鱼 / armored）
    const tailY = swim * h * 0.22;
    ctx.fillStyle = sp.finColor;
    ctx.beginPath();
    ctx.moveTo(-w * 0.36, 0);
    ctx.lineTo(-w * 0.68, -h * 0.48 + tailY);
    ctx.lineTo(-w * 0.56, tailY * 0.4);
    ctx.lineTo(-w * 0.68, h * 0.48 + tailY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 飞鱼翅膀
    if (sp.shape === 'winged') {
      ctx.fillStyle = `${sp.finColor}cc`;
      ctx.beginPath();
      ctx.ellipse(-w * 0.05, -h * 0.42, w * 0.3, h * 0.22, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 剑鱼长喙
    if (sp.shape === 'spear') {
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(w * 0.42, -h * 0.08);
      ctx.lineTo(w * 0.82, 0);
      ctx.lineTo(w * 0.42, h * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 主体
    ctx.fillStyle = sp.bodyColor;
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.48, h * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 鲸鲨荧光点斑 / 小丑鱼条纹
    if (sp.shape === 'whale') {
      ctx.fillStyle = '#93c5fd';
      for (let d = -2; d <= 1; d++) {
        ctx.beginPath();
        ctx.arc(d * w * 0.14, -h * 0.14, w * 0.04, 0, Math.PI * 2);
        ctx.arc(d * w * 0.14 + w * 0.06, h * 0.06, w * 0.032, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (sp.stripe) {
      ctx.fillStyle = sp.stripe;
      ctx.fillRect(-w * 0.12, -h * 0.42, w * 0.12, h * 0.84);
      ctx.fillRect(w * 0.1, -h * 0.36, w * 0.09, h * 0.72);
    }

    // 獠牙（食人鱼/蝰鱼）
    if (sp.shape === 'fang') {
      ctx.fillStyle = '#fff1f2';
      for (let t = 0; t < 3; t++) {
        const tx = w * (0.24 + t * 0.07);
        ctx.beginPath();
        ctx.moveTo(tx, h * 0.08);
        ctx.lineTo(tx + 3, h * 0.24);
        ctx.lineTo(tx + 6, h * 0.08);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 眼睛
    ctx.fillStyle = predator ? '#fecdd3' : '#f8fafc';
    ctx.beginPath();
    ctx.arc(w * 0.24, -h * 0.12, Math.max(2.6, w * 0.085), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = predator ? '#dc2626' : '#090d1f';
    ctx.beginPath();
    ctx.arc(w * 0.27, -h * 0.12, Math.max(1.4, w * 0.044), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // 3. 异常状态可视化（剧毒绿雾 / 雷电麻痹）
  if (f.poisonTimer > 0) {
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.54, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (f.stunTimer > 0) {
    ctx.strokeStyle = '#38f8ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, -h * 0.7);
    ctx.lineTo(0, -h * 0.55);
    ctx.lineTo(w * 0.3, -h * 0.72);
    ctx.stroke();
  }

  // 4. 头顶语义标签（天敌红标 / 基因图标 / 反杀标签）
  ctx.textAlign = 'center';
  if (predator) {
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.fillStyle = f.aiState === 'windup' || f.aiState === 'lunge' ? '#fef08a' : '#ff4d6d';
    ctx.fillText(f.aiState === 'windup' ? '⚠️ 突袭!' : '☠️ 危险', 0, -h * 0.72 - 6);
  } else if (isRevengeReady) {
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillStyle = '#4ade80';
    ctx.fillText('⚔️ 可反杀!', 0, -h * 0.72 - 6);
  } else if (sp.gene && edible) {
    const arch = ARCHETYPES[sp.gene];
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillStyle = arch.color;
    ctx.fillText(`${arch.icon} ${sp.geneName}`, 0, -h * 0.72 - 5);
  }

  ctx.restore();
}
