/**
 * 四大海域 Boss 战状态机
 * 巨型食人鱼（阳光浅海）/ 装甲巨蟹（珊瑚海沟）/ 变异巨鲨（幽暗沉船）/ 深渊巨妖（无光深渊）
 * 严格遵循「清晰预警 → 猛烈攻击 → 破绽暴露 → 抓住窗口重创」攻防节奏，消除绕过机制的逃课打法！
 */
import { BALANCE } from '../config/balance.js';
import { getBiomeAtY } from '../config/biomes.js';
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
  const by = clamp(p.y + 360, BALANCE.SURFACE_Y + 320, BALANCE.WORLD_H - 260);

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
    stateTimer: 1.6,
    chargeAngle: 0,
    attacksLeft: 1,
    hitFlash: 0,
    anim: 0,
    hitCooldown: 0,
    poisonMeter: 0,
    poisonProcCd: 0,
    bonusVulnTime: 0,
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

  // 到达该海域深层且达到推荐进化等级，正式唤醒海域 Boss
  if (p.y >= biome.bossTriggerY && p.level >= biome.bossReqLevel) {
    spawnZoneBoss(state, biome.bossId);
  }
}

export function updateBossSystem(state, dt) {
  checkBossTriggers(state);

  // 更新 Boss 弹幕（如深渊巨妖的虚空能量球）
  const p = state.player;
  const pPx = lenToPx(p.len);
  const pHurtR = pPx * 0.32 * BALANCE.BODY_HURTBOX_SCALE;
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
  if (boss.poisonProcCd > 0) boss.poisonProcCd = Math.max(0, boss.poisonProcCd - dt);

  const dx = p.x - boss.x;
  const dy = p.y - boss.y;
  const dist = Math.hypot(dx, dy) || 1;
  const bossPx = lenToPx(boss.len);
  const bossRadius = bossPx * 0.38;
  const isPhase2 = boss.hp <= Math.ceil(boss.maxHp * 0.5);

  // 脱离太远则 Boss 温和回追，不会卡出视野
  const leashDist = Math.max(1400, bossPx * 3.8 + pPx * 2.0);
  if (dist > leashDist) {
    boss.x = lerp(boss.x, p.x, dt * 1.4);
    boss.y = lerp(boss.y, p.y + 380, dt * 1.4);
  }

  const engageRange = Math.max(760, bossPx * 2.2 + pPx * 1.8);

  if (boss.state === 'stalk') {
    boss.stateTimer -= dt;
    const desiredAng = Math.atan2(dy, dx);
    boss.angle = desiredAng;
    const stalkSpd =
      boss.id === 'boss_kraken'
        ? 230
        : boss.id === 'boss_shark'
          ? 220
          : boss.id === 'boss_crab'
            ? 172
            : 158;
    boss.vx = lerp(boss.vx, Math.cos(desiredAng) * stalkSpd, dt * 3.6);
    boss.vy = lerp(boss.vy, Math.sin(desiredAng) * stalkSpd, dt * 3.6);

    if (boss.stateTimer <= 0 && dist < engageRange) {
      boss.state = 'telegraph';
      boss.stateTimer =
        boss.id === 'boss_piranha'
          ? 0.95
          : boss.id === 'boss_shark'
            ? 0.74
            : boss.id === 'boss_kraken'
              ? 0.82
              : 0.88;
      boss.chargeAngle = Math.atan2(dy, dx);
      boss.attacksLeft =
        boss.id === 'boss_shark'
          ? 2
          : boss.id === 'boss_kraken'
            ? 2
            : isPhase2 && boss.id === 'boss_crab'
              ? 2
              : 1;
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
      boss.stateTimer = boss.id === 'boss_kraken' ? 0.84 : 0.74;
      const lungeSpd =
        boss.id === 'boss_kraken'
          ? 670
          : boss.id === 'boss_shark'
            ? 650
            : boss.id === 'boss_crab'
              ? 520
              : 520;
      boss.vx = Math.cos(boss.chargeAngle) * lungeSpd;
      boss.vy = Math.sin(boss.chargeAngle) * lungeSpd;

      // 深渊巨妖在突袭瞬间同步放出环形虚空荧光弹幕（半血二阶段弹幕增至 8 颗）
      if (boss.id === 'boss_kraken') {
        const orbs = isPhase2 ? 8 : 6;
        for (let k = 0; k < orbs; k++) {
          const a = boss.chargeAngle + (k / orbs) * Math.PI * 2;
          state.bossProjectiles.push({
            x: boss.x,
            y: boss.y,
            vx: Math.cos(a) * 320,
            vy: Math.sin(a) * 320,
            r: 19,
            color: '#f0abfc',
            life: 3.1,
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
        // 进入破绽期：发光核心高亮，玩家可撕咬/冲刺/技能重创！
        boss.state = 'vulnerable';
        boss.stateTimer = 3.2 + (boss.bonusVulnTime || 0);
        boss.bonusVulnTime = 0;
        addFloatText(state, boss.x, boss.y - bossRadius - 20, '⚡ 破绽暴露！冲刺撕咬！', '#4ade80', 22);
      }
    }
  } else if (boss.state === 'vulnerable') {
    boss.stateTimer -= dt;
    boss.vx *= 0.88;
    boss.vy *= 0.88;
    if (boss.stateTimer <= 0) {
      boss.state = 'stalk';
      boss.stateTimer = isPhase2 ? 1.35 : 1.6;
    }
  }

  boss.x += boss.vx * dt;
  boss.y = clamp(boss.y + boss.vy * dt, BALANCE.SURFACE_Y + 180, BALANCE.WORLD_H - 180);
  const bounds = getPlayableBoundsAtY(state.world, boss.y);
  boss.x = clamp(boss.x, bounds.minX + bossRadius, bounds.maxX - bossRadius);

  // 玩家与 Boss 交互判定（严格以破绽期为核心，暴食/嗜血冲刺在破绽期打出双倍重创！）
  const hitDist = bossRadius + pPx * 0.42;
  if (distSq(p.x, p.y, boss.x, boss.y) < hitDist * hitDist) {
    const bloodDashLv = getAbilityLevel(p, 'blood_dash');
    const ramLv = getAbilityLevel(p, 'juggernaut_ram');

    if (boss.state === 'vulnerable' && boss.hitCooldown <= 0) {
      const burstDmg = p.frenzyTimer > 0 || (p.dashTimer > 0 && bloodDashLv > 0) ? 2 : 1;
      damageBoss(state, boss, burstDmg);
      const nx = (p.x - boss.x) / dist;
      const ny = (p.y - boss.y) / dist;
      p.vx = nx * 270;
      p.vy = ny * 270;
      p.invuln = Math.max(p.invuln, 0.55);
    } else if (
      (boss.state === 'attack' || boss.state === 'stalk') &&
      p.dashTimer > 0 &&
      (ramLv > 0 || bloodDashLv > 0) &&
      p.invuln <= 0
    ) {
      // 重甲/嗜血冲刺与 Boss 冲锋对撞时安全弹开拼刀，而非无伤逃课秒杀
      const nx = (p.x - boss.x) / dist;
      const ny = (p.y - boss.y) / dist;
      p.vx = nx * 360;
      p.vy = ny * 360;
      p.invuln = 0.6;
      addFloatText(state, p.x, p.y - 34, '⚔️ 格挡弹开！等破绽反击', '#fde047', 19);
      spawnShockwave(state, (p.x + boss.x) * 0.5, (p.y + boss.y) * 0.5, 130, '#fde047', 4);
      SFX.playShieldBlock();
    } else if (boss.state === 'attack' || boss.state === 'stalk') {
      hurtPlayer(state, boss.name, boss.x, boss.y);
    }
  }

  // 玩家的尖刺可在破绽期远程打击 Boss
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
  boss.hitCooldown = 0.68;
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
  // Boss 经验按固定设计值发放（不叠海域倍率），精准推进约 35% ~ 45% 等级进度
  grantExp(state, sp.exp, { flat: true });

  // 爆出对应基因球
  for (let i = 0; i < 3; i++) {
    spawnGeneOrb(
      state,
      boss.x + (Math.random() - 0.5) * 90,
      boss.y + (Math.random() - 0.5) * 90,
      sp.gene,
      1
    );
  }

  // 击杀 Boss 回复定量生命，保持深潜续航的策略感
  const p = state.player;
  p.hp = Math.min(p.maxHp, p.hp + BALANCE.BOSS_HEAL_ON_KILL);

  spawnShockwave(state, boss.x, boss.y, 380, '#fde047', 7);
  spawnBurst(state, boss.x, boss.y, sp.glowColor, 42, 320, 6);
  triggerFlash(state, '#ffffff', 0.42);
  addScreenShake(state, 18, 'both', SAVE.settings.shake);
  SFX.playVictory();
  triggerHaptic([30, 30, 50, 30, 60]);

  if (boss.id === 'boss_kraken') {
    state.victoryAchieved = true;
    showBanner(state, '👑 终极异变达成 · 吞噬深渊巨妖！', '你已成为无光深渊的唯一主宰！', '#fde047', 4.0);
    state.deathFreezeTimer = 1.6;
    state.victory = true;
  } else {
    showBanner(
      state,
      `🏆 击杀霸主 · ${sp.name}！`,
      `回复 +${BALANCE.BOSS_HEAL_ON_KILL}❤️ · 获得 +${sp.crystals} 基因结晶 · 继续向更深海域进发！`,
      '#4ade80',
      3.4
    );
  }
}
