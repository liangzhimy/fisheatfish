/**
 * 主角程序化变异鱼渲染器
 * 精致暗黑卡通轮廓 + 生物荧光发光纹理 + 六大流派实时动态长出的变异器官！
 */
import { ARCHETYPES } from '../config/evolutions.js';
import {
  lenToPx,
  getAbilityLevel,
  hasCombo,
  getDominantArchetype,
} from '../core/state.js';

/**
 * 在世界坐标中绘制玩家触手（必须在鱼身之前绘制，形成自然伸出层次）
 */
export function drawPlayerTentacles(ctx, player, timeSec) {
  if (!player.tentacles || player.tentacles.length === 0) return;
  const isThunder = hasCombo(player, 'thunder_tentacle');
  const isHydra = hasCombo(player, 'hydra_kraken');
  const baseColor = isThunder ? '#a855f7' : isHydra ? '#fb7185' : '#e879f9';

  ctx.save();
  for (const t of player.tentacles) {
    const midX = (player.x + t.tipX) * 0.5 + Math.sin(timeSec * 6 + t.phase) * 18;
    const midY = (player.y + t.tipY) * 0.5 + Math.cos(timeSec * 6 + t.phase) * 18;

    // 外暗描边
    ctx.strokeStyle = '#090d1f';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.quadraticCurveTo(midX, midY, t.tipX, t.tipY);
    ctx.stroke();

    // 荧光主干
    ctx.strokeStyle = baseColor;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.quadraticCurveTo(midX, midY, t.tipX, t.tipY);
    ctx.stroke();

    // 末端吸盘 / 副口（多口巨妖）
    ctx.fillStyle = isHydra ? '#ff2e54' : '#fdf4ff';
    ctx.beginPath();
    ctx.arc(t.tipX, t.tipY, isHydra ? 8.5 : 5.5, 0, Math.PI * 2);
    ctx.fill();

    if (isHydra) {
      ctx.strokeStyle = '#fff1f2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(t.tipX, t.tipY, 5, 0.3, Math.PI * 1.7);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * 绘制主角鱼本体与全部已觉醒的流派外观变异器官
 */
export function drawPlayerFish(ctx, player, timeSec, overrideOpts = null) {
  const p = overrideOpts ? { ...player, ...overrideOpts } : player;
  const pxLen = overrideOpts?.pxLen || lenToPx(p.len);
  const w = pxLen;
  const h = pxLen * 0.54;

  const dom = getDominantArchetype(p);
  const archColor = dom ? ARCHETYPES[dom].color : '#38bdf8';

  const teethLv = getAbilityLevel(p, 'sharp_teeth') + getAbilityLevel(p, 'blood_dash');
  const voltLv = getAbilityLevel(p, 'static_skin') + getAbilityLevel(p, 'chain_lightning');
  const vortexLv = getAbilityLevel(p, 'abyss_suction') + getAbilityLevel(p, 'mini_whirlpool');
  const venomLv = getAbilityLevel(p, 'poison_trail') + getAbilityLevel(p, 'neuro_toxin');
  const thornLv = getAbilityLevel(p, 'spike_shell') + getAbilityLevel(p, 'bio_shield');
  const isFrenzy = (p.frenzyTimer || 0) > 0;

  ctx.save();
  if (!overrideOpts) {
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    if (Math.cos(p.angle) < 0) ctx.scale(1, -1);
  }

  // 隐身半透明反馈
  if ((p.inkStealthTimer || 0) > 0) ctx.globalAlpha = 0.52;
  else if ((p.invuln || 0) > 0 && Math.floor(timeSec * 16) % 2 === 0) ctx.globalAlpha = 0.65;

  // 游泳摆动 + 吞噬弹跳 Squash & Stretch
  const swim = Math.sin(p.swimPhase || timeSec * 7);
  const squash = 1 + (p.biteSquash || 0) * 0.16;
  ctx.scale((1 + swim * 0.04) * squash, (1 - swim * 0.035) * (2 - squash * 0.96));

  // 1. 暴食狂潮 / 进化高光 / 吸附流光环
  if (isFrenzy || (p.evoGlow || 0) > 0.05) {
    const glowR = w * 0.95;
    const gr = ctx.createRadialGradient(0, 0, w * 0.15, 0, 0, glowR);
    gr.addColorStop(0, isFrenzy ? 'rgba(253, 224, 71, 0.58)' : `${archColor}88`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();
  }

  if (vortexLv > 0 || hasCombo(p, 'abyssal_maw')) {
    ctx.save();
    ctx.strokeStyle = hasCombo(p, 'abyssal_maw') ? 'rgba(244, 63, 94, 0.55)' : 'rgba(96, 165, 250, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(w * 0.36, 0, w * (0.45 + 0.05 * Math.sin(timeSec * 7)), -0.95, 0.95);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 2. 尾鳍（随游泳摆动）
  const tailSwing = swim * h * 0.24;
  ctx.fillStyle = archColor;
  ctx.strokeStyle = '#070b18';
  ctx.lineWidth = Math.max(2.4, w * 0.042);
  ctx.beginPath();
  ctx.moveTo(-w * 0.36, 0);
  ctx.quadraticCurveTo(-w * 0.62, -h * 0.48 + tailSwing, -w * 0.72, -h * 0.55 + tailSwing);
  ctx.quadraticCurveTo(-w * 0.52, tailSwing * 0.4, -w * 0.72, h * 0.55 + tailSwing);
  ctx.quadraticCurveTo(-w * 0.62, h * 0.48 + tailSwing, -w * 0.36, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 3. 暴食流：锋利鲨鱼背鳍
  ctx.fillStyle = teethLv > 0 ? '#ff4d6d' : archColor;
  ctx.beginPath();
  ctx.moveTo(-w * 0.14, -h * 0.38);
  ctx.quadraticCurveTo(w * 0.02, -h * (teethLv > 0 ? 0.96 : 0.72), w * 0.18, -h * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 4. 剧毒流：发光幽灵水母伞盖边缘与飘带
  if (venomLv > 0) {
    ctx.save();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.75;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(-w * 0.25, k * h * 0.28);
      ctx.quadraticCurveTo(
        -w * 0.65,
        k * h * 0.35 + Math.sin(timeSec * 6 + k) * 10,
        -w * 0.95,
        k * h * 0.25 + Math.cos(timeSec * 5 + k) * 12
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  // 5. 主躯体（暗黑海蓝渐变 + 流派生物荧光侧纹）
  const bodyGrad = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
  bodyGrad.addColorStop(0, p.hitFlash > 0 ? '#ffffff' : '#1e293b');
  bodyGrad.addColorStop(0.55, p.hitFlash > 0 ? '#ffe4e6' : '#0f172a');
  bodyGrad.addColorStop(1, p.hitFlash > 0 ? '#ffffff' : archColor);

  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(w * 0.52, 0);
  ctx.bezierCurveTo(w * 0.42, -h * 0.54, -w * 0.28, -h * 0.52, -w * 0.46, 0);
  ctx.bezierCurveTo(-w * 0.28, h * 0.52, w * 0.42, h * 0.54, w * 0.52, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 荧光侧线斑纹（随流派发光）
  ctx.save();
  ctx.strokeStyle = isFrenzy ? '#fde047' : archColor;
  ctx.lineWidth = Math.max(2, w * 0.045);
  ctx.lineCap = 'round';
  ctx.shadowColor = isFrenzy ? '#fde047' : archColor;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(-w * 0.26, -h * 0.05);
  ctx.quadraticCurveTo(0, -h * 0.16, w * 0.2, -h * 0.02);
  ctx.stroke();
  ctx.restore();

  // 6. 荆棘流：体表发光骨刺
  if (thornLv > 0) {
    ctx.fillStyle = hasCombo(p, 'toxic_thorns') ? '#a3e635' : '#facc15';
    ctx.strokeStyle = '#090d1f';
    ctx.lineWidth = 1.8;
    const spineSpots = [
      [-w * 0.24, -h * 0.42, -1.8],
      [w * 0.04, -h * 0.48, -1.5],
      [-w * 0.22, h * 0.42, 1.8],
      [w * 0.05, h * 0.48, 1.5],
    ];
    for (const [sx, sy, rot] of spineSpots) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(w * 0.16, 0);
      ctx.lineTo(0, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // 7. 雷电流：背部跳跃电弧纹理
  if (voltLv > 0) {
    ctx.save();
    ctx.strokeStyle = '#38f8ff';
    ctx.lineWidth = 2.4;
    ctx.shadowColor = '#38f8ff';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, -h * 0.12);
    ctx.lineTo(-w * 0.12, -h * 0.28 + Math.sin(timeSec * 24) * 3);
    ctx.lineTo(w * 0.02, -h * 0.08);
    ctx.lineTo(w * 0.18, -h * 0.24 + Math.cos(timeSec * 22) * 3);
    ctx.stroke();
    ctx.restore();
  }

  // 8. 暴食流 / 咬合张嘴獠牙
  const openAmt = Math.max(p.mouthOpen || 0, teethLv > 0 ? 0.35 : 0);
  if (openAmt > 0.1) {
    ctx.save();
    ctx.fillStyle = '#090d1f';
    ctx.beginPath();
    ctx.moveTo(w * 0.22, h * 0.06);
    ctx.lineTo(w * 0.52, -h * 0.06 * openAmt);
    ctx.lineTo(w * 0.48, h * 0.28 * openAmt);
    ctx.closePath();
    ctx.fill();

    // 发光尖牙
    ctx.fillStyle = teethLv > 0 ? '#fff1f2' : '#e2e8f0';
    const fangCount = teethLv > 0 ? 3 : 2;
    for (let f = 0; f < fangCount; f++) {
      const fx = w * (0.28 + f * 0.075);
      ctx.beginPath();
      ctx.moveTo(fx, h * 0.02);
      ctx.lineTo(fx + 3, h * (0.14 + (teethLv > 0 ? 0.06 : 0)) * openAmt);
      ctx.lineTo(fx + 6, h * 0.02);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 9. 灵动荧光眼睛
  ctx.fillStyle = isFrenzy ? '#fef08a' : '#f8fafc';
  ctx.strokeStyle = '#070b18';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(w * 0.24, -h * 0.13, Math.max(4, w * 0.095), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isFrenzy ? '#dc2626' : '#020617';
  ctx.beginPath();
  ctx.arc(w * 0.27, -h * 0.13, Math.max(2.2, w * 0.05), 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(w * 0.285, -h * 0.16, Math.max(1.2, w * 0.022), 0, Math.PI * 2);
  ctx.fill();

  // 10. 再生骨盾光罩
  if (p.shieldReady) {
    ctx.save();
    const shieldColor = hasCombo(p, 'storm_armor') ? '#38f8ff' : '#facc15';
    ctx.strokeStyle = shieldColor;
    ctx.fillStyle = hasCombo(p, 'storm_armor')
      ? 'rgba(56, 248, 255, 0.12)'
      : 'rgba(250, 204, 21, 0.12)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.66, h * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 11. 冲刺流线残影
  if ((p.dashTimer || 0) > 0) {
    ctx.save();
    ctx.strokeStyle = isFrenzy ? 'rgba(253, 224, 71, 0.9)' : 'rgba(186, 230, 253, 0.85)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(-w * 0.56, i * h * 0.26);
      ctx.lineTo(-w * 1.05 - Math.abs(i) * 10, i * h * 0.3);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}
