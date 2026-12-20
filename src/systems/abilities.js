/**
 * 六大进化流派（18 项基础能力）+ 6 种隐藏组合的实时技能结算引擎
 * 全部围绕「竖屏单手自动触发」设计，爽感清晰且差异鲜明。
 */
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
      p.spikeTimer = Math.max(1.8, 3.6 - spikeLv * 0.55);
      const count = 4 + spikeLv * 2;
      const toxicThorns = hasCombo(p, 'toxic_thorns');
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + p.angle;
        state.spikes.push({
          x: p.x + Math.cos(ang) * pPx * 0.4,
          y: p.y + Math.sin(ang) * pPx * 0.4,
          vx: Math.cos(ang) * 440,
          vy: Math.sin(ang) * 440,
          angle: ang,
          life: 0.72,
          toxic: toxicThorns,
        });
      }
      SFX.playThornBurst();
      if (hasCombo(p, 'storm_armor')) {
        triggerChainLightningFrom(state, p.x, p.y, 3, 280);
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
      if (f.dead || f.isLeviathanHazard) continue;
      const hitR = lenToPx(f.len * f.shrinkScale) * 0.42 + 12;
      if (distSq(spk.x, spk.y, f.x, f.y) < hitR * hitR) {
        f.stunTimer = Math.max(f.stunTimer, 1.3);
        f.shrinkScale = Math.max(0.5, f.shrinkScale - (spk.toxic ? 0.22 : 0.14));
        if (spk.toxic) {
          f.poisonTimer = Math.max(f.poisonTimer, 4.5);
          state.poisonClouds.push({
            x: f.x,
            y: f.y,
            r: 82,
            life: 2.8,
            maxLife: 2.8,
            damageRate: 0.14,
          });
        }
        spawnBurst(state, spk.x, spk.y, spk.toxic ? '#a3e635' : '#facc15', 5, 110, 3);
        if (canPlayerEatFish(p, f) && f.len * f.shrinkScale <= p.len * 0.85) {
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
      p.staticTimer = Math.max(1.5, 3.2 - staticLv * 0.5);
      const radius = pPx * 1.45 + 115 + staticLv * 45;
      spawnShockwave(state, p.x, p.y, radius, '#38f8ff', 4);
      let zapped = 0;
      for (const f of state.fishes) {
        if (f.dead || f.isLeviathanHazard) continue;
        if (distSq(p.x, p.y, f.x, f.y) <= radius * radius) {
          f.stunTimer = Math.max(f.stunTimer, 1.2 + staticLv * 0.4);
          f.shrinkScale = Math.max(0.56, f.shrinkScale - 0.08 * staticLv);
          if (zapped < 5) spawnLightningArc(state, p.x, p.y, f.x, f.y, '#38f8ff');
          zapped++;
        }
      }
      if (zapped > 0) SFX.playLightning();
    }
  }

  // 雷霆尾流：冲刺期间持续电晕身后追兵
  const voltLv = getAbilityLevel(p, 'volt_surge');
  if (voltLv > 0 && p.dashTimer > 0) {
    p.voltOrbTimer -= dt;
    if (p.voltOrbTimer <= 0) {
      p.voltOrbTimer = 0.12;
      triggerChainLightningFrom(state, p.x, p.y, 1 + voltLv, 170);
    }
  }

  // ================= 3. 🐙 触手流：自动抓取触手 + 雷电触手 + 多口巨妖 =================
  const tentacleLv = getAbilityLevel(p, 'grab_tentacles');
  if (tentacleLv > 0 && p.tentacles.length > 0) {
    const bindLv = getAbilityLevel(p, 'sucker_bind');
    const isThunderTentacle = hasCombo(p, 'thunder_tentacle');
    const isHydraKraken = hasCombo(p, 'hydra_kraken');
    const baseRange = (pPx * 1.5 + 115) * (1 + bindLv * 0.24) * (isHydraKraken ? 1.45 : 1.0);

    for (const t of p.tentacles) {
      t.phase += dt * 4.5;
      const anchorAng = p.angle + t.side * (1.25 + t.slot * 0.35);
      const restX = p.x + Math.cos(anchorAng) * (pPx * 0.85 + 24) + Math.sin(t.phase) * 14;
      const restY = p.y + Math.sin(anchorAng) * (pPx * 0.85 + 24) + Math.cos(t.phase) * 14;

      // 寻找范围内猎物（多口巨妖/吸盘缠绕也可攻击大型敌人）
      let target = null;
      let bestD2 = baseRange * baseRange;
      for (const f of state.fishes) {
        if (f.dead || f.isLeviathanHazard) continue;
        const edible = canPlayerEatFish(p, f);
        if (!edible && !isHydraKraken && bindLv === 0) continue;
        const d2 = distSq(p.x, p.y, f.x, f.y);
        if (d2 < bestD2) {
          bestD2 = d2;
          target = f;
        }
      }

      if (target) {
        t.tipX = lerp(t.tipX, target.x, Math.min(1, dt * 15));
        t.tipY = lerp(t.tipY, target.y, Math.min(1, dt * 15));

        const tipDistSq = distSq(t.tipX, t.tipY, target.x, target.y);
        if (tipDistSq < 46 * 46) {
          if (canPlayerEatFish(p, target)) {
            if (isHydraKraken) {
              // 多口巨妖：触手副口原地直接一口吞噬！
              target.dead = true;
              consumeFish(state, target, 'tentacle');
              spawnBurst(state, target.x, target.y, '#fb7185', 8, 130, 4);
              if (isThunderTentacle) {
                triggerChainLightningFrom(state, target.x, target.y, 2, 190);
              }
            } else {
              // 强力拉向嘴部吞噬
              const dx = p.x - target.x;
              const dy = p.y - target.y;
              const d = Math.hypot(dx, dy) || 1;
              target.x += (dx / d) * 340 * dt;
              target.y += (dy / d) * 340 * dt;
              if (d < pPx * 0.65) {
                target.dead = true;
                consumeFish(state, target, 'tentacle');
                if (isThunderTentacle) {
                  triggerChainLightningFrom(state, p.x, p.y, 2, 200);
                }
              }
            }
          } else {
            // 缠绕/撕咬大型天敌
            target.vx *= 0.85;
            target.vy *= 0.85;
            if (isHydraKraken) {
              target.shrinkScale = Math.max(0.52, target.shrinkScale - 0.16 * dt);
            } else if (bindLv > 0) {
              target.shrinkScale = Math.max(0.66, target.shrinkScale - 0.06 * dt);
            }
            if (isThunderTentacle && Math.random() < dt * 2.2) {
              target.stunTimer = Math.max(target.stunTimer, 0.8);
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
    (suctionLv > 0 ? pPx * 1.4 + 95 + suctionLv * 65 : 0) +
    (p.frenzyTimer > 0 ? 115 : 0) +
    (abyssalMaw ? 140 : 0);

  if (suctionRange > 0) {
    const pullSpeed = 230 + suctionLv * 85 + (abyssalMaw ? 160 : 0);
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
      p.whirlpoolTimer = Math.max(2.6, 5.6 - whirlLv * 0.9);
      const spawnDist = pPx * 1.2 + 90;
      const venomVortex = hasCombo(p, 'venom_vortex');
      state.whirlpools.push({
        x: p.x + Math.cos(p.angle) * spawnDist,
        y: p.y + Math.sin(p.angle) * spawnDist,
        r: 135 + whirlLv * 38 + (venomVortex ? 45 : 0),
        life: 3.4 + whirlLv * 0.5,
        maxLife: 3.4 + whirlLv * 0.5,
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
      if (f.dead || f.isLeviathanHazard) continue;
      const dx = wp.x - f.x;
      const dy = wp.y - f.y;
      const d = Math.hypot(dx, dy);
      if (d > 8 && d < wp.r) {
        const pull = (canPlayerEatFish(p, f) ? 260 : 120) * (1 - d / wp.r);
        f.x += (dx / d) * pull * dt;
        f.y += (dy / d) * pull * dt;
        if (wp.venom) {
          f.poisonTimer = Math.max(f.poisonTimer, 2.8);
          f.shrinkScale = Math.max(0.46, f.shrinkScale - 0.12 * dt);
        }
      }
    }
  }

  // ================= 5. ☠️ 剧毒流：毒雾尾迹 =================
  const poisonLv = getAbilityLevel(p, 'poison_trail');
  if (poisonLv > 0) {
    p.poisonTimer -= dt;
    const speedMag = Math.hypot(p.vx, p.vy);
    if (p.poisonTimer <= 0 && speedMag > 35) {
      p.poisonTimer = Math.max(0.32, 0.62 - poisonLv * 0.08);
      state.poisonClouds.push({
        x: p.x - Math.cos(p.angle) * pPx * 0.45,
        y: p.y - Math.sin(p.angle) * pPx * 0.45,
        r: (56 + poisonLv * 18) * (1 + (p.len - 1) * 0.14),
        life: 3.2 + poisonLv * 0.5,
        maxLife: 3.2 + poisonLv * 0.5,
        damageRate: 0.1 + poisonLv * 0.04,
      });
    }
  }

  for (let i = state.poisonClouds.length - 1; i >= 0; i--) {
    const cloud = state.poisonClouds[i];
    cloud.life -= dt;
    if (cloud.life <= 0) {
      state.poisonClouds.splice(i, 1);
      continue;
    }
    for (const f of state.fishes) {
      if (f.dead || f.isLeviathanHazard) continue;
      if (distSq(cloud.x, cloud.y, f.x, f.y) < cloud.r * cloud.r) {
        f.poisonTimer = Math.max(f.poisonTimer, 2.4);
      }
    }
  }
}

export { triggerStormArmorBlast };
