/**
 * 六大进化流派（18 项基础能力）+ 6 种隐藏组合的实时技能结算引擎
 * - 技能射程与体长联动，保证从浅海到深渊体验一致；
 * - 修复触手目标去重与毒雾伤害系数未生效问题；
 * - 为全部六大流派提供清晰公平的 Boss 战协同交互。
 */
import { BALANCE } from '../config/balance.js';
import {
  getAbilityLevel,
  hasCombo,
  lenToPx,
  distSq,
  lerp,
  canPlayerEatFish,
} from '../core/state.js';
import {
  consumeFish,
  triggerChainLightningFrom,
  triggerStormArmorBlast,
} from './combat.js';
import { damageBoss } from './boss.js';
import {
  spawnBurst,
  spawnShockwave,
  spawnLightningArc,
  addFloatText,
} from './effects.js';
import { SFX } from '../audio/sound.js';

export function updateAbilities(state, dt) {
  const p = state.player;
  const pPx = lenToPx(p.len);
  const sizeScale = 1 + (p.len - 1) * 0.08;
  const boss = state.activeBoss;
  const bossR = boss ? lenToPx(boss.len) * 0.38 : 0;

  if (p.chainLightningCd > 0) p.chainLightningCd = Math.max(0, p.chainLightningCd - dt);
  if (p.tentacleChainCd > 0) p.tentacleChainCd = Math.max(0, p.tentacleChainCd - dt);

  // ================= 1. 🛡️ 荆棘流：再生骨盾 & 尖刺齐射 & 剧毒荆棘/雷电装甲 =================
  const shieldLv = getAbilityLevel(p, 'bio_shield');
  if (shieldLv > 0 && !p.shieldReady) {
    p.shieldCd -= dt;
    if (p.shieldCd <= 0) {
      p.shieldReady = true;
      spawnShockwave(state, p.x, p.y, pPx * 1.1, '#facc15', 3);
      SFX.playShieldBlock();
    }
  }

  const spikeLv = getAbilityLevel(p, 'spike_shell');
  if (spikeLv > 0) {
    p.spikeTimer -= dt;
    if (p.spikeTimer <= 0) {
      p.spikeTimer = Math.max(2.2, 4.0 - spikeLv * 0.55);
      const count = 4 + spikeLv * 2;
      const toxicThorns = hasCombo(p, 'toxic_thorns');
      const spkSpeed = 420 * sizeScale;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + p.angle;
        state.spikes.push({
          x: p.x + Math.cos(ang) * pPx * 0.4,
          y: p.y + Math.sin(ang) * pPx * 0.4,
          vx: Math.cos(ang) * spkSpeed,
          vy: Math.sin(ang) * spkSpeed,
          angle: ang,
          life: 0.72,
          toxic: toxicThorns,
        });
      }
      SFX.playThornBurst();
      if (hasCombo(p, 'storm_armor')) {
        triggerChainLightningFrom(state, p.x, p.y, 2, pPx * 0.9 + 180);
      }
    }
  }

  // 更新飞行中的尖刺
  for (let i = state.spikes.length - 1; i >= 0; i--) {
    const spk = state.spikes[i];
    spk.life -= dt;
    spk.x += spk.vx * dt;
    spk.y += spk.vy * dt;
    if (spk.life <= 0) {
      state.spikes.splice(i, 1);
      continue;
    }

    let hit = false;
    for (let j = state.fishes.length - 1; j >= 0; j--) {
      const f = state.fishes[j];
      if (f.dead || f.isLeviathanHazard || f.friendly) continue;
      const hitR = lenToPx(f.len * f.shrinkScale) * 0.42 + 12;
      if (distSq(spk.x, spk.y, f.x, f.y) < hitR * hitR) {
        f.stunTimer = Math.max(f.stunTimer, 1.0);
        f.shrinkScale = Math.max(
          BALANCE.MIN_SHRINK_SCALE,
          f.shrinkScale - (spk.toxic ? 0.16 : 0.10)
        );
        if (spk.toxic) {
          f.poisonTimer = Math.max(f.poisonTimer, 3.8);
          f.poisonStrength = Math.max(f.poisonStrength || 0, 0.085);
          state.poisonClouds.push({
            x: f.x,
            y: f.y,
            r: 68 * sizeScale,
            life: 2.5,
            maxLife: 2.5,
            damageRate: 0.085,
          });
        }
        spawnBurst(state, spk.x, spk.y, spk.toxic ? '#a3e635' : '#facc15', 5, 110, 3);
        if (canPlayerEatFish(p, f) && f.len * f.shrinkScale <= p.len * 0.72) {
          f.dead = true;
          consumeFish(state, f, 'spike');
          state.fishes.splice(j, 1);
        }
        hit = true;
        break;
      }
    }
    if (hit) state.spikes.splice(i, 1);
  }

  // ================= 2. ⚡ 雷电流：静电外皮脉冲 & 雷霆尾流 =================
  const staticLv = getAbilityLevel(p, 'static_skin');
  if (staticLv > 0) {
    p.staticTimer -= dt;
    if (p.staticTimer <= 0) {
      p.staticTimer = Math.max(2.35, 3.8 - staticLv * 0.45);
      const radius = pPx * 1.35 + 100 + staticLv * 32;
      spawnShockwave(state, p.x, p.y, radius, '#38f8ff', 4);
      let zapped = 0;
      const stunDur = 0.85 + staticLv * 0.25;
      for (const f of state.fishes) {
        if (f.dead || f.isLeviathanHazard || f.friendly) continue;
        if (distSq(p.x, p.y, f.x, f.y) <= radius * radius) {
          f.stunTimer = Math.max(f.stunTimer, stunDur);
          f.shrinkScale = Math.max(BALANCE.MIN_SHRINK_SCALE, f.shrinkScale - 0.06 * staticLv);
          if (zapped < 5) spawnLightningArc(state, p.x, p.y, f.x, f.y, '#38f8ff');
          zapped++;
        }
      }
      // 雷电流 Boss 交互：破绽期内电击直接造成伤害，游弋期小幅加快其蓄力节奏
      if (boss && distSq(p.x, p.y, boss.x, boss.y) <= (radius + bossR) ** 2) {
        spawnLightningArc(state, p.x, p.y, boss.x, boss.y, '#38f8ff');
        zapped++;
        if (boss.state === 'vulnerable' && boss.hitCooldown <= 0) {
          damageBoss(state, boss, 1);
        } else if (boss.state === 'stalk') {
          boss.stateTimer = Math.max(0.15, boss.stateTimer - 0.35);
        }
      }
      if (zapped > 0) SFX.playLightning();
    }
  }

  // 雷霆尾流：冲刺期间身后电链晕眩追兵
  const voltLv = getAbilityLevel(p, 'volt_surge');
  if (voltLv > 0 && p.dashTimer > 0) {
    p.voltOrbTimer -= dt;
    if (p.voltOrbTimer <= 0) {
      p.voltOrbTimer = 0.18;
      const bounces = 1 + Math.ceil(voltLv / 2);
      triggerChainLightningFrom(state, p.x, p.y, bounces, pPx * 0.8 + 140);
    }
  }

  // ================= 3. 🐙 触手流：独立目标抓取触手 + 雷电触手 + 多口巨妖 =================
  const tentacleLv = getAbilityLevel(p, 'grab_tentacles');
  if (tentacleLv > 0 && p.tentacles.length > 0) {
    const bindLv = getAbilityLevel(p, 'sucker_bind');
    const isThunderTentacle = hasCombo(p, 'thunder_tentacle');
    const isHydraKraken = hasCombo(p, 'hydra_kraken');
    const baseRange =
      (pPx * 1.32 + 95) * (1 + bindLv * 0.16) * (isHydraKraken ? 1.25 : 1.0);
    const claimedUids = new Set();

    for (const t of p.tentacles) {
      t.phase += dt * 4.5;
      const anchorAng = p.angle + t.side * (1.25 + t.slot * 0.35);
      const restX = p.x + Math.cos(anchorAng) * (pPx * 0.85 + 24) + Math.sin(t.phase) * 14;
      const restY = p.y + Math.sin(anchorAng) * (pPx * 0.85 + 24) + Math.cos(t.phase) * 14;

      // 优先检查破绽期 Boss（触手流远程鞭击 Boss）
      if (
        boss &&
        boss.state === 'vulnerable' &&
        distSq(p.x, p.y, boss.x, boss.y) < (baseRange + bossR) ** 2
      ) {
        t.tipX = lerp(t.tipX, boss.x, Math.min(1, dt * 14));
        t.tipY = lerp(t.tipY, boss.y, Math.min(1, dt * 14));
        if (
          boss.hitCooldown <= 0 &&
          distSq(t.tipX, t.tipY, boss.x, boss.y) < (bossR + 36) ** 2
        ) {
          damageBoss(state, boss, 1);
          spawnBurst(state, boss.x, boss.y, '#e879f9', 10, 160, 4);
        }
        continue;
      }

      // 目标去重：每条触手优先抓取不同目标，避免多触手叠加单目标导致数值溢出
      let target = null;
      let bestD2 = baseRange * baseRange;
      for (const f of state.fishes) {
        if (f.dead || f.isLeviathanHazard || f.friendly || claimedUids.has(f.uid)) continue;
        const edible = canPlayerEatFish(p, f);
        if (!edible && !isHydraKraken && bindLv === 0) continue;
        const d2 = distSq(p.x, p.y, f.x, f.y);
        if (d2 < bestD2) {
          bestD2 = d2;
          target = f;
        }
      }

      if (target) {
        claimedUids.add(target.uid);
        t.tipX = lerp(t.tipX, target.x, Math.min(1, dt * 14));
        t.tipY = lerp(t.tipY, target.y, Math.min(1, dt * 14));

        const tipDistSq = distSq(t.tipX, t.tipY, target.x, target.y);
        if (tipDistSq < 46 * 46) {
          if (canPlayerEatFish(p, target)) {
            if (isHydraKraken) {
              target.dead = true;
              consumeFish(state, target, 'tentacle');
              spawnBurst(state, target.x, target.y, '#fb7185', 8, 130, 4);
              if (isThunderTentacle && p.tentacleChainCd <= 0) {
                p.tentacleChainCd = 0.5;
                triggerChainLightningFrom(state, target.x, target.y, 2, pPx * 0.8 + 150);
              }
            } else {
              const dx = p.x - target.x;
              const dy = p.y - target.y;
              const d = Math.hypot(dx, dy) || 1;
              target.x += (dx / d) * (250 * sizeScale) * dt;
              target.y += (dy / d) * (250 * sizeScale) * dt;
              if (d < pPx * 0.65) {
                target.dead = true;
                consumeFish(state, target, 'tentacle');
                if (isThunderTentacle && p.tentacleChainCd <= 0) {
                  p.tentacleChainCd = 0.5;
                  triggerChainLightningFrom(state, p.x, p.y, 2, pPx * 0.8 + 160);
                }
              }
            }
          } else {
            // 缠绕/撕咬大型天敌
            target.vx *= 0.88;
            target.vy *= 0.88;
            if (isHydraKraken) {
              target.shrinkScale = Math.max(BALANCE.MIN_SHRINK_SCALE, target.shrinkScale - 0.09 * dt);
            } else if (bindLv > 0) {
              target.shrinkScale = Math.max(
                Math.max(BALANCE.MIN_SHRINK_SCALE, 0.68),
                target.shrinkScale - 0.045 * dt
              );
            }
            if (isThunderTentacle && Math.random() < dt * 1.6) {
              target.stunTimer = Math.max(target.stunTimer, 0.75);
              spawnLightningArc(state, t.tipX, t.tipY, target.x, target.y, '#a855f7');
            }
          }
        }
      } else {
        t.tipX = lerp(t.tipX, restX, Math.min(1, dt * 7));
        t.tipY = lerp(t.tipY, restY, Math.min(1, dt * 7));
      }
    }
  }

  // ================= 4. 🌀 吸附流：深海吸力 + 虚空漩涡 + 深渊巨口/剧毒漩涡 =================
  const suctionLv = getAbilityLevel(p, 'abyss_suction');
  const abyssalMaw = hasCombo(p, 'abyssal_maw');
  const suctionRange =
    (suctionLv > 0 ? pPx * 1.15 + 65 + suctionLv * 42 : 0) +
    (p.frenzyTimer > 0 ? 75 : 0) +
    (abyssalMaw ? 95 : 0);

  if (suctionRange > 0) {
    const pullSpeed = (180 + suctionLv * 55 + (abyssalMaw ? 90 : 0)) * sizeScale;
    for (const f of state.fishes) {
      if (f.dead || !canPlayerEatFish(p, f)) continue;
      const dx = p.x - f.x;
      const dy = p.y - f.y;
      const d = Math.hypot(dx, dy);
      if (d > 10 && d < suctionRange) {
        const strength = pullSpeed * (1 - d / suctionRange);
        f.x += (dx / d) * strength * dt;
        f.y += (dy / d) * strength * dt;
      }
    }
  }

  const whirlLv = getAbilityLevel(p, 'mini_whirlpool');
  if (whirlLv > 0) {
    p.whirlpoolTimer -= dt;
    if (p.whirlpoolTimer <= 0) {
      p.whirlpoolTimer = Math.max(3.2, 6.2 - whirlLv * 0.85);
      const spawnDist = pPx * 1.15 + 85;
      const venomVortex = hasCombo(p, 'venom_vortex');
      state.whirlpools.push({
        x: p.x + Math.cos(p.angle) * spawnDist,
        y: p.y + Math.sin(p.angle) * spawnDist,
        r: pPx * 0.65 + 90 + whirlLv * 28 + (venomVortex ? 32 : 0),
        life: 3.0 + whirlLv * 0.4,
        maxLife: 3.0 + whirlLv * 0.4,
        spin: 0,
        venom: venomVortex,
      });
      SFX.playVortex();
    }
  }

  for (let i = state.whirlpools.length - 1; i >= 0; i--) {
    const wp = state.whirlpools[i];
    wp.life -= dt;
    wp.spin += dt * 7.5;
    if (wp.life <= 0) {
      state.whirlpools.splice(i, 1);
      continue;
    }
    for (const f of state.fishes) {
      if (f.dead || f.isLeviathanHazard || f.friendly) continue;
      const dx = wp.x - f.x;
      const dy = wp.y - f.y;
      const d = Math.hypot(dx, dy);
      if (d > 8 && d < wp.r) {
        const pull = (canPlayerEatFish(p, f) ? 225 : 95) * sizeScale * (1 - d / wp.r);
        f.x += (dx / d) * pull * dt;
        f.y += (dy / d) * pull * dt;
        if (wp.venom) {
          f.poisonTimer = Math.max(f.poisonTimer, 2.5);
          f.poisonStrength = Math.max(f.poisonStrength || 0, 0.08);
        }
      }
    }
    // 漩涡牵制 Boss（小幅减速并在剧毒漩涡下叠加毒蚀）
    if (boss && distSq(wp.x, wp.y, boss.x, boss.y) < (wp.r + bossR) ** 2) {
      if (boss.state === 'stalk') {
        boss.vx *= 0.94;
        boss.vy *= 0.94;
      }
      if (wp.venom) {
        boss.poisonMeter = (boss.poisonMeter || 0) + 0.42 * dt;
      }
    }
  }

  // ================= 5. ☠️ 剧毒流：毒雾尾迹（真正按 damageRate 生效 + Boss 毒蚀破甲） =================
  const poisonLv = getAbilityLevel(p, 'poison_trail');
  if (poisonLv > 0) {
    p.poisonTimer -= dt;
    const speedMag = Math.hypot(p.vx, p.vy);
    if (p.poisonTimer <= 0 && speedMag > 35) {
      p.poisonTimer = Math.max(0.36, 0.66 - poisonLv * 0.08);
      state.poisonClouds.push({
        x: p.x - Math.cos(p.angle) * pPx * 0.45,
        y: p.y - Math.sin(p.angle) * pPx * 0.45,
        r: (50 + poisonLv * 14) * (1 + (p.len - 1) * 0.13),
        life: 3.0 + poisonLv * 0.45,
        maxLife: 3.0 + poisonLv * 0.45,
        damageRate: 0.055 + poisonLv * 0.022,
      });
    }
  }

  const neuroLv = getAbilityLevel(p, 'neuro_toxin');
  for (let i = state.poisonClouds.length - 1; i >= 0; i--) {
    const cloud = state.poisonClouds[i];
    cloud.life -= dt;
    if (cloud.life <= 0) {
      state.poisonClouds.splice(i, 1);
      continue;
    }
    for (const f of state.fishes) {
      if (f.dead || f.isLeviathanHazard || f.friendly) continue;
      if (distSq(cloud.x, cloud.y, f.x, f.y) < cloud.r * cloud.r) {
        f.poisonTimer = Math.max(f.poisonTimer, 2.4);
        f.poisonStrength = Math.max(f.poisonStrength || 0, cloud.damageRate || 0.06);
      }
    }
    // 剧毒流 Boss 交互：Boss 穿过毒云累积毒蚀槽，满槽直接爆发 1 点毒蚀破甲伤害（走位放风筝专长！）
    if (boss && distSq(cloud.x, cloud.y, boss.x, boss.y) < (cloud.r + bossR * 0.85) ** 2) {
      const rate = (0.28 + poisonLv * 0.07 + neuroLv * 0.12) * (boss.state === 'vulnerable' ? 1.5 : 1.0);
      boss.poisonMeter = (boss.poisonMeter || 0) + rate * dt;
    }
  }

  // 结算 Boss 毒蚀触发
  if (boss && (boss.poisonMeter || 0) >= 1.0 && (boss.poisonProcCd || 0) <= 0) {
    boss.poisonMeter = 0;
    boss.poisonProcCd = 3.2;
    addFloatText(state, boss.x, boss.y - bossR - 14, '☠️ 剧毒破甲!', '#4ade80', 22);
    damageBoss(state, boss, 1);
  }
}

export { triggerStormArmorBlast };
