/**
 * 四大海域 Boss 战状态机
 * 巨型食人鱼（阳光浅海）/ 装甲巨蟹（珊瑚海沟）/ 变异巨鲨（幽暗沉船）/ 深渊巨妖（无光深渊）
 * 遵循「清晰预警 → 猛烈攻击 → 明显破绽期 → 爽快吞噬弱点」风险回报设计！
 */
import { BALANCE } from '../config/balance.js';
import { BIOMES, getBiomeAtY } from '../config/biomes.js';
import { SPECIES } from '../config/species.js';
import { clamp, lerp, distSq, lenToPx, getAbilityLevel } from '../core/state.js';
import { SAVE, markBossCodex, triggerHaptic } from '../core/save.js';
import { addScreenShake } from '../core/camera.js';
import { getPlayableBoundsAtY } from './world.js';
import { grantExp, hurtPlayer } from './combat.js';
import {
  showBanner,
  addFloatText,
  spawnBurst,
  spawnGeneOrb,
  spawnShockwave,
  triggerFlash,
} from './effects.js';
import { SFX } from '../audio/sound.js';

export function spawnZoneBoss(state, bossId) {
  if (state.activeBoss || state.defeatedBosses[bossId]) return null;
  const sp = SPECIES[bossId];
  if (!sp) return null;

  const p = state.player;
  const bounds = getPlayableBoundsAtY(state.world, p.y);
  const bx = clamp((bounds.minX + bounds.maxX) * 0.5, bounds.minX + 260, bounds.maxX - 260);
  const by = clamp(p.y + 340, BALANCE.SURFACE_Y + 320, BALANCE.WORLD_H - 260);

  const boss = {
    id: bossId,
    name: sp.name,
    biome: sp.biome,
    x: bx,
    y: by,
    vx: 0,
    vy: 0,
    angle: -Math.PI * 0.5,
    len: sp.len,
    hp: sp.maxHp,
    maxHp: sp.maxHp,
    state: 'stalk', // stalk -> telegraph -> attack -> vulnerable -> stalk
    stateTimer: 1.8,
    chargeAngle: 0,
    attacksLeft: 1,
    hitFlash: 0,
    anim: 0,
    hitCooldown: 0,
  };

  state.activeBoss = boss;
  markBossCodex(bossId, 'seen');
  showBanner(state, `⚠️ 海域霸主现身 · ${sp.name}`, '躲开红光突袭，在它力竭暴露弱点时冲上去撕咬！', sp.glowColor, 3.6);
  SFX.playWarning();
  triggerHaptic([35, 45, 55]);
  addScreenShake(state, 12, 'both', SAVE.settings.shake);
  return boss;
}

export function checkBossTriggers(state) {
  if (state.activeBoss) return;
  const p = state.player;
  const biome = getBiomeAtY(p.y);
  if (!biome || !biome.bossId || state.defeatedBosses[biome.bossId]) return;

  // 到达该海域深层且等级接近推荐门槛，自动唤醒海域 Boss
  if (p.y >= biome.bossTriggerY && p.level >= biome.bossReqLevel - 1) {
    spawnZoneBoss(state, biome.bossId);
  }
}

export function updateBossSystem(state, dt) {
  checkBossTriggers(state);

  // 更新 Boss 弹幕（如深渊巨妖的虚空能量球）
  const p = state.player;
  const pHurtR = lenToPx(p.len) * 0.32 * BALANCE.BODY_HURTBOX_SCALE;
  for (let i = state.bossProjectiles.length - 1; i >= 0; i--) {
    const pr = state.bossProjectiles[i];
    pr.life -= dt;
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    if (pr.life <= 0) {
      state.bossProjectiles.splice(i, 1);
      continue;
    }
    if (distSq(pr.x, pr.y, p.x, p.y) < (pr.r + pHurtR) ** 2) {
      hurtPlayer(state, pr.sourceName || '深海弹幕', pr.x, pr.y);
      state.bossProjectiles.splice(i, 1);
    }
  }

  const boss = state.activeBoss;
  if (!boss) return;

  const sp = SPECIES[boss.id];
  boss.anim += dt;
  if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt * 3);
  if (boss.hitCooldown > 0) boss.hitCooldown = Math.max(0, boss.hitCooldown - dt);

  const dx = p.x - boss.x;
  const dy = p.y - boss.y;
  const dist = Math.hypot(dx, dy) || 1;

  // 脱离太远则 Boss 温和回追，不会卡出视野
  if (dist > 1450) {
    boss.x = lerp(boss.x, p.x, dt * 1.4);
    boss.y = lerp(boss.y, p.y + 380, dt * 1.4);
  }

  const bossPx = lenToPx(boss.len);
  const bossRadius = bossPx * 0.38;

  // 技能毒雾/雷电对 Boss 的辅助削弱
  if (boss.state === 'stalk') {
    boss.stateTimer -= dt;
    const desiredAng = Math.atan2(dy, dx);
    boss.angle = desiredAng;
    const stalkSpd = 155 + (boss.id === 'boss_shark' ? 45 : 0);
    boss.vx = lerp(boss.vx, Math.cos(desiredAng) * stalkSpd, dt * 3.5);
    boss.vy = lerp(boss.vy, Math.sin(desiredAng) * stalkSpd, dt * 3.5);

    if (boss.stateTimer <= 0 && dist < 760) {
      boss.state = 'telegraph';
      boss.stateTimer = boss.id === 'boss_shark' ? 0.72 : 0.88;
      boss.chargeAngle = Math.atan2(dy, dx);
      boss.attacksLeft = boss.id === 'boss_shark' ? 2 : boss.id === 'boss_kraken' ? 2 : 1;
      SFX.playWarning();
    }
  } else if (boss.state === 'telegraph') {
    boss.stateTimer -= dt;
    boss.vx *= 0.85;
    boss.vy *= 0.85;
    boss.chargeAngle = Math.atan2(dy, dx);
    boss.angle = boss.chargeAngle;
    if (boss.stateTimer <= 0) {
      boss.state = 'attack';
      boss.stateTimer = boss.id === 'boss_kraken' ? 0.9 : 0.78;
      const lungeSpd = boss.id === 'boss_shark' ? 660 : boss.id === 'boss_crab' ? 510 : 580;
      boss.vx = Math.cos(boss.chargeAngle) * lungeSpd;
      boss.vy = Math.sin(boss.chargeAngle) * lungeSpd;

      // 深渊巨妖在突袭瞬间同步放出环形虚空荧光弹幕
      if (boss.id === 'boss_kraken') {
        const orbs = 6;
        for (let k = 0; k < orbs; k++) {
          const a = boss.chargeAngle + (k / orbs) * Math.PI * 2;
          state.bossProjectiles.push({
            x: boss.x,
            y: boss.y,
            vx: Math.cos(a) * 260,
            vy: Math.sin(a) * 260,
            r: 14,
            color: '#f0abfc',
            life: 2.8,
            sourceName: boss.name,
          });
        }
      }
      spawnShockwave(state, boss.x, boss.y, bossRadius * 1.9, sp.glowColor, 4);
    }
  } else if (boss.state === 'attack') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.attacksLeft -= 1;
      if (boss.attacksLeft > 0) {
        boss.state = 'telegraph';
        boss.stateTimer = 0.6;
      } else {
        // 进入破绽期：发光核心高亮，玩家可冲刺/撕咬造成伤害！
        boss.state = 'vulnerable';
        boss.stateTimer = 3.2;
        addFloatText(state, boss.x, boss.y - bossRadius - 20, '⚡ 破绽暴露！冲刺撕咬！', '#4ade80', 22);
      }
    }
  } else if (boss.state === 'vulnerable') {
    boss.stateTimer -= dt;
    boss.vx *= 0.88;
    boss.vy *= 0.88;
    if (boss.stateTimer <= 0) {
      boss.state = 'stalk';
      boss.stateTimer = 1.6;
    }
  }

  boss.x += boss.vx * dt;
  boss.y = clamp(boss.y + boss.vy * dt, BALANCE.SURFACE_Y + 180, BALANCE.WORLD_H - 180);
  const bounds = getPlayableBoundsAtY(state.world, boss.y);
  boss.x = clamp(boss.x, bounds.minX + bossRadius, bounds.maxX - bossRadius);

  // 玩家与 Boss 交互判定
  const pPx = lenToPx(p.len);
  const hitDist = bossRadius + pPx * 0.42;

  if (distSq(p.x, p.y, boss.x, boss.y) < hitDist * hitDist) {
    // 破绽期 或 玩家正在冲刺/暴食攻击时，对 Boss 造成有效撕咬伤害！
    const canStrikeBoss =
      boss.state === 'vulnerable' ||
      p.frenzyTimer > 0 ||
      (p.dashTimer > 0 && getAbilityLevel(p, 'blood_dash') > 0);

    if (canStrikeBoss && boss.hitCooldown <= 0) {
      damageBoss(state, boss, p.frenzyTimer > 0 ? 2 : 1);
      // 弹开一点距离避免同帧误伤
      const nx = (p.x - boss.x) / dist;
      const ny = (p.y - boss.y) / dist;
      p.vx = nx * 280;
      p.vy = ny * 280;
      p.invuln = Math.max(p.invuln, 0.55);
    } else if (boss.state === 'attack' || boss.state === 'stalk') {
      hurtPlayer(state, boss.name, boss.x, boss.y);
    }
  }

  // 玩家的尖刺与毒雾也可以在破绽期加速打击 Boss
  if (boss.state === 'vulnerable' && boss.hitCooldown <= 0) {
    for (let i = state.spikes.length - 1; i >= 0; i--) {
      const spk = state.spikes[i];
      if (distSq(spk.x, spk.y, boss.x, boss.y) < (bossRadius + 16) ** 2) {
        state.spikes.splice(i, 1);
        damageBoss(state, boss, 1);
        break;
      }
    }
  }
}

export function damageBoss(state, boss, dmg = 1) {
  const sp = SPECIES[boss.id];
  boss.hp = Math.max(0, boss.hp - dmg);
  boss.hitFlash = 1.0;
  boss.hitCooldown = 0.55;
  state.hitstop = Math.max(state.hitstop, BALANCE.HITSTOP_BOSS);
  addScreenShake(state, 13, 'both', SAVE.settings.shake);
  triggerFlash(state, '#fde047', 0.22);
  spawnBurst(state, boss.x, boss.y, sp.glowColor, 20, 240, 5);
  spawnShockwave(state, boss.x, boss.y, 190, '#fde047', 5);
  addFloatText(state, boss.x, boss.y - 45, `重创 -${dmg}!`, '#fde047', 26);
  SFX.playBossHit();
  triggerHaptic([22, 20, 35]);

  if (boss.hp <= 0) {
    defeatBoss(state, boss);
  }
}

function defeatBoss(state, boss) {
  const sp = SPECIES[boss.id];
  state.defeatedBosses[boss.id] = true;
  state.activeBoss = null;
  state.bossProjectiles = [];

  markBossCodex(boss.id, 'defeated');
  SAVE.totalBossKills = (SAVE.totalBossKills || 0) + 1;

  state.score += sp.score;
  state.crystalsEarned += sp.crystals;
  grantExp(state, sp.exp);

  // 爆出大量对应基因球
  for (let i = 0; i < 3; i++) {
    spawnGeneOrb(
      state,
      boss.x + (Math.random() - 0.5) * 90,
      boss.y + (Math.random() - 0.5) * 90,
      sp.gene,
      1
    );
  }

  state.player.hp = state.player.maxHp;
  spawnShockwave(state, boss.x, boss.y, 380, '#fde047', 7);
  spawnBurst(state, boss.x, boss.y, sp.glowColor, 42, 320, 6);
  triggerFlash(state, '#ffffff', 0.42);
  addScreenShake(state, 18, 'both', SAVE.settings.shake);
  SFX.playVictory();
  triggerHaptic([30, 30, 50, 30, 60]);

  if (boss.id === 'boss_kraken') {
    // 击败最终深渊巨妖，达成终极通关！
    state.victoryAchieved = true;
    showBanner(state, '👑 终极异变达成 · 吞噬深渊巨妖！', '你已成为无光深渊的唯一主宰！', '#fde047', 4.0);
    state.deathFreezeTimer = 1.6;
    state.victory = true;
  } else {
    showBanner(
      state,
      `🏆 击杀霸主 · ${sp.name}！`,
      `获得海量经验与 +${sp.crystals} 基因结晶 · 继续向更深海域进发！`,
      '#4ade80',
      3.4
    );
  }
}
