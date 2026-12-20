/**
 * 四大海域 Boss + 深渊巨兽追杀黑影渲染器
 * 强调强烈剪影对比、清晰红光突袭预警与高亮翠绿破绽核心！
 */
import { SPECIES } from '../config/species.js';
import { lenToPx } from '../core/state.js';

export function drawBossEntity(ctx, boss, timeSec) {
  if (!boss) return;
  const sp = SPECIES[boss.id];
  const w = lenToPx(boss.len);
  const h = w * 0.58;

  ctx.save();
  ctx.translate(boss.x, boss.y);

  // 1. 攻击前红光预警线（Telegraph）
  if (boss.state === 'telegraph') {
    ctx.save();
    ctx.rotate(boss.chargeAngle);
    const pulse = 0.4 + 0.4 * Math.sin(timeSec * 28);
    ctx.strokeStyle = `rgba(255, 59, 92, ${pulse})`;
    ctx.lineWidth = h * 0.52;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.3, 0);
    ctx.lineTo(w * 2.6, 0);
    ctx.stroke();

    ctx.strokeStyle = '#fff1f2';
    ctx.lineWidth = 3;
    ctx.setLineDash([16, 12]);
    ctx.beginPath();
    ctx.moveTo(w * 0.3, 0);
    ctx.lineTo(w * 2.6, 0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 2. 破绽期翠绿高亮光环（明确告诉玩家：现在冲上去咬它！）
  if (boss.state === 'vulnerable') {
    const pulse = 0.85 + 0.15 * Math.sin(timeSec * 12);
    ctx.strokeStyle = '#4ade80';
    ctx.fillStyle = 'rgba(74, 222, 128, 0.15)';
    ctx.lineWidth = 5;
    ctx.setLineDash([14, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.62 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 3. Boss 专属剪影主体
  ctx.save();
  ctx.rotate(boss.angle);
  if (Math.cos(boss.angle) < 0) ctx.scale(1, -1);
  const swim = Math.sin(boss.anim * 6);

  ctx.strokeStyle = '#050711';
  ctx.lineWidth = 5;

  if (boss.id === 'boss_crab') {
    // 装甲巨蟹：巨型甲壳 + 挥舞双螯
    ctx.fillStyle = boss.hitFlash > 0 ? '#ffffff' : sp.bodyColor;
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.44, h * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 双螯
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(w * 0.32, side * h * 0.42);
      ctx.rotate(side * (0.25 + Math.sin(boss.anim * 5) * 0.18));
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(w * 0.16, 0, w * 0.18, 0.4, Math.PI * 1.75);
      ctx.lineTo(w * 0.16, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else if (boss.id === 'boss_kraken') {
    // 深渊巨妖：带暗边描边的波动荧光巨触手 + 渐变暗紫躯体 + 荧光斑纹冠冕
    ctx.lineCap = 'round';
    for (let k = -3; k <= 3; k++) {
      const ctrlX = -w * 0.48;
      const ctrlY = k * h * 0.24 + Math.sin(boss.anim * 4.5 + k * 0.9) * 28;
      const endX = -w * 0.88 + Math.abs(k) * 14;
      const endY = k * h * 0.34 + Math.cos(boss.anim * 3.8 + k) * 24;

      ctx.strokeStyle = '#050711';
      ctx.lineWidth = 17;
      ctx.beginPath();
      ctx.moveTo(-w * 0.14, k * h * 0.1);
      ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
      ctx.stroke();

      ctx.strokeStyle = k % 2 === 0 ? '#a855f7' : '#c084fc';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(-w * 0.14, k * h * 0.1);
      ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
      ctx.stroke();

      // 发光吸盘点
      ctx.fillStyle = '#f5d0fe';
      ctx.beginPath();
      ctx.arc(ctrlX * 0.9, ctrlY * 0.85, 3.8, 0, Math.PI * 2);
      ctx.arc(endX * 0.92, endY * 0.92, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    const krakenGrad = ctx.createRadialGradient(w * 0.16, -h * 0.12, w * 0.08, 0, 0, w * 0.54);
    krakenGrad.addColorStop(0, boss.hitFlash > 0 ? '#ffffff' : '#a855f7');
    krakenGrad.addColorStop(0.55, boss.hitFlash > 0 ? '#fde68a' : '#581c87');
    krakenGrad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = krakenGrad;
    ctx.strokeStyle = '#050711';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(w * 0.05, 0, w * 0.48, h * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 生物荧光冠纹斑点
    ctx.fillStyle = 'rgba(240, 171, 252, 0.55)';
    [
      [-w * 0.18, -h * 0.16, 11],
      [-w * 0.04, -h * 0.24, 9],
      [-w * 0.22, h * 0.14, 10],
      [-w * 0.02, h * 0.22, 8],
    ].forEach(([sx, sy, sr]) => {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    });
  } else {
    // 巨型食人鱼 & 变异巨鲨：凶悍流线巨颚
    ctx.fillStyle = sp.finColor;
    ctx.beginPath();
    ctx.moveTo(-w * 0.38, 0);
    ctx.lineTo(-w * 0.78, -h * 0.56 + swim * 20);
    ctx.lineTo(-w * 0.62, swim * 10);
    ctx.lineTo(-w * 0.78, h * 0.56 + swim * 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 巨大背鳍
    ctx.beginPath();
    ctx.moveTo(-w * 0.12, -h * 0.42);
    ctx.lineTo(w * 0.05, -h * 0.92);
    ctx.lineTo(w * 0.22, -h * 0.38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = boss.hitFlash > 0 ? '#ffffff' : sp.bodyColor;
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.52, h * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 锯齿巨口
    ctx.fillStyle = '#fff1f2';
    for (let f = 0; f < 4; f++) {
      const fx = w * (0.2 + f * 0.075);
      ctx.beginPath();
      ctx.moveTo(fx, h * 0.08);
      ctx.lineTo(fx + 6, h * 0.28);
      ctx.lineTo(fx + 12, h * 0.08);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 发光魔眼 / 破绽核心
  ctx.fillStyle = boss.state === 'vulnerable' ? '#4ade80' : '#fef08a';
  ctx.shadowColor = boss.state === 'vulnerable' ? '#4ade80' : '#ff2e54';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(w * 0.22, -h * 0.12, w * 0.085, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.restore();

  // Boss 名称与状态提示
  ctx.textAlign = 'center';
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.fillStyle = boss.state === 'vulnerable' ? '#4ade80' : '#ff4d6d';
  ctx.fillText(
    boss.state === 'vulnerable' ? '⚡ 弱点暴露 · 冲刺撕咬!' : `👑 ${boss.name}`,
    0,
    -h * 0.68 - 14
  );

  ctx.restore();
}

/**
 * 绘制「深渊巨兽追杀」事件中的远古阴影巨兽
 */
export function drawAbyssalHunter(ctx, hunter, timeSec) {
  if (!hunter) return;
  const w = lenToPx(hunter.len);
  const h = w * 0.48;

  ctx.save();
  ctx.translate(hunter.x, hunter.y);
  ctx.rotate(hunter.angle);
  if (Math.cos(hunter.angle) < 0) ctx.scale(1, -1);

  const grad = ctx.createRadialGradient(0, 0, w * 0.1, 0, 0, w * 0.85);
  grad.addColorStop(0, 'rgba(255, 46, 84, 0.35)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.85, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#07040f';
  ctx.strokeStyle = '#ff2e54';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.54, h * 0.46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 三只猩红发光巨眼
  ctx.fillStyle = '#ff2e54';
  ctx.shadowColor = '#ff2e54';
  ctx.shadowBlur = 16;
  const eyes = [
    [w * 0.28, -h * 0.14, 12],
    [w * 0.18, -h * 0.24, 8],
    [w * 0.18, h * 0.02, 7],
  ];
  for (const [ex, ey, er] of eyes) {
    ctx.beginPath();
    ctx.arc(ex, ey, er + Math.sin(timeSec * 8) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
