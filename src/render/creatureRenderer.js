/**
 * 34 种非 Boss 海洋生物手绘精灵渲染器
 * 零几何占位鱼，全部使用统一粗描边厚涂街机卡通精灵 + 清晰的基因/精英/天敌/反杀视觉标识！
 */
import { SPECIES } from '../config/species.js';
import { ARCHETYPES } from '../config/evolutions.js';
import { lenToPx, canPlayerEatFish, isFishPredator } from '../core/state.js';
import { getSpeciesSpriteRef, drawSprite } from './sprites.js';

export function drawCreature(ctx, f, player, timeSec) {
  const sp = SPECIES[f.species];
  if (!sp) return;

  const effLen = f.len * (f.shrinkScale ?? 1.0);
  const basePx = lenToPx(effLen);
  const ref = getSpeciesSpriteRef(f.species, f.inflated);
  const drawW = basePx * (ref.scaleMul || 1.28);
  const drawH = drawW * (ref.box[3] / ref.box[2]);

  const edible = player ? canPlayerEatFish(player, f) : true;
  const predator = player ? isFishPredator(player, f) : false;
  const isRevengeReady = edible && f.wasPredator;
  const isElite = sp.category === 'elite_gene';

  ctx.save();
  ctx.translate(f.x, f.y);

  // 1. 基因生物 / 深海精英基因光环
  if (sp.gene) {
    const arch = ARCHETYPES[sp.gene];
    const pulse = 0.88 + 0.14 * Math.sin(timeSec * 5 + f.uid);
    const auraR = Math.max(drawW, drawH) * (isElite ? 0.68 : 0.60) * pulse;
    const rg = ctx.createRadialGradient(0, 0, auraR * 0.2, 0, 0, auraR);
    rg.addColorStop(0, `${arch.color}48`);
    rg.addColorStop(0.7, `${arch.color}18`);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = isElite ? '#fde047' : `${arch.color}cc`;
    ctx.lineWidth = isElite ? 2.8 : 2;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, auraR * 0.85, timeSec * 1.4, timeSec * 1.4 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (f.species === 'golden_koi') {
    const auraR = drawW * 0.72;
    const rg = ctx.createRadialGradient(0, 0, auraR * 0.15, 0, 0, auraR);
    rg.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
    rg.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. 可反杀曾经天敌：翠绿高光环
  if (isRevengeReady) {
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(drawW, drawH) * 0.56 + Math.sin(timeSec * 8) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 3. 生物精灵绘制（带自然游动 Q 弹摇曳）
  ctx.save();
  if (sp.behavior === 'jelly') {
    ctx.rotate(Math.sin(f.anim * 2.2) * 0.12);
    const pulse = Math.sin(f.anim * 3.8) * 0.08;
    ctx.scale(1 + pulse, 1 - pulse * 0.7);
  } else {
    ctx.rotate(f.angle);
    if (Math.cos(f.angle) < 0) ctx.scale(1, -1);
    const swim = Math.sin(f.anim * 7.2) * 0.045;
    ctx.scale(1 + swim, 1 - swim * 0.65);
  }

  const filters = [];
  if (ref.filter) filters.push(ref.filter);
  if (f.poisonTimer > 0) filters.push('hue-rotate(75deg) saturate(1.4)');
  if (f.stunTimer > 0) filters.push('brightness(1.45) contrast(1.15)');
  if (filters.length > 0) ctx.filter = filters.join(' ');

  drawSprite(ctx, ref, 0, 0, drawW, drawH);
  ctx.filter = 'none';
  ctx.restore();

  // 4. 异常状态环（剧毒 / 雷电麻痹）
  if (f.poisonTimer > 0) {
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(drawW, drawH) * 0.48, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (f.stunTimer > 0) {
    ctx.strokeStyle = '#38f8ff';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-drawW * 0.25, -drawH * 0.55);
    ctx.lineTo(0, -drawH * 0.42);
    ctx.lineTo(drawW * 0.25, -drawH * 0.58);
    ctx.stroke();
  }

  // 5. 头顶清晰语义标识（带暗描边，明暗海域一律清晰可读）
  const labelY = -drawH * 0.56 - 6;
  ctx.textAlign = 'center';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(5, 10, 24, 0.92)';

  if (predator) {
    const txt = f.aiState === 'windup' || f.aiState === 'lunge' ? '⚠️ 突袭!' : '☠️ 危险';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.strokeText(txt, 0, labelY);
    ctx.fillStyle = f.aiState === 'windup' ? '#fef08a' : '#ff4d6d';
    ctx.fillText(txt, 0, labelY);
  } else if (isRevengeReady) {
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.strokeText('⚔️ 可反杀!', 0, labelY);
    ctx.fillStyle = '#4ade80';
    ctx.fillText('⚔️ 可反杀!', 0, labelY);
  } else if (sp.gene && edible) {
    const arch = ARCHETYPES[sp.gene];
    const txt = isElite ? `⭐ ${arch.icon}${sp.geneName}×2` : `${arch.icon} ${sp.geneName}`;
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.strokeText(txt, 0, labelY);
    ctx.fillStyle = isElite ? '#fde047' : arch.color;
    ctx.fillText(txt, 0, labelY);
  } else if (f.species === 'golden_koi') {
    ctx.font = '900 14px system-ui, sans-serif';
    ctx.strokeText('✨ 黄金锦鲤', 0, labelY);
    ctx.fillStyle = '#fde047';
    ctx.fillText('✨ 黄金锦鲤', 0, labelY);
  } else if (f.species === 'sea_turtle') {
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.strokeText('🐢 寻宝引路', 0, labelY);
    ctx.fillStyle = '#86efac';
    ctx.fillText('🐢 寻宝引路', 0, labelY);
  }

  ctx.restore();
}
