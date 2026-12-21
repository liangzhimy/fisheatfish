/**
 * 海洋生态刷怪导演 & 生物 AI 系统
 * - 开局 18~24 秒稳步升至 Lv.2，形成顺滑上手曲线；
 * - 感知范围、追击数与刷新密度随体长和深度动态缩放，深海压迫感贯穿全流程；
 * - 毒雾腐蚀按实际 poisonStrength 生效，缩水受 MIN_SHRINK_SCALE 下限保护。
 */
import { BALANCE } from '../config/balance.js';
import { getBiomeAtY } from '../config/biomes.js';
import { SPECIES } from '../config/species.js';
import {
  clamp,
  lerp,
  angleDiff,
  distSq,
  lenToPx,
  canPlayerEatFish,
  isFishPredator,
  getAbilityLevel,
} from '../core/state.js';
import { getMetaValue, markSpeciesCodex } from '../core/save.js';
import { getPlayableBoundsAtY } from './world.js';
import { consumeFish, hurtPlayer } from './combat.js';
import { addFloatText, spawnBurst } from './effects.js';

let nextFishUid = 1;

export function makeFish(speciesId, x, y, extra = {}) {
  const sp = SPECIES[speciesId];
  return {
    uid: nextFishUid++,
    species: speciesId,
    x,
    y,
    vx: 0,
    vy: 0,
    angle: Math.random() < 0.5 ? 0 : Math.PI,
    len: sp.len * (0.95 + Math.random() * 0.10),
    shrinkScale: 1.0,
    anim: Math.random() * 10,
    aiState: 'patrol',
    aiTimer: 1.0 + Math.random() * 2.2,
    homeY: y,
    inflated: false,
    inflateTimer: 2.0 + Math.random() * 2.0,
    stunTimer: 0,
    poisonTimer: 0,
    poisonStrength: 0,
    poisonTick: 0,
    wasPredator: false,
    friendly: Boolean(sp.friendly),
    dead: false,
    ...extra,
  };
}

function pickWeighted(pool, rng) {
  let total = 0;
  for (const item of pool) total += item.weight;
  let roll = rng() * total;
  for (const item of pool) {
    roll -= item.weight;
    if (roll <= 0) return item.id;
  }
  return pool[0].id;
}

/**
 * 开局生态铺设：前方立即有 5 只银鱼 + 1 小丑鱼 + 1 可吞狂暴食人鱼 + 1 寻宝海龟 + 下方绯红鲷鱼作为首个目标天敌
 * （总初始经验 ~70，配合随后探索与刷怪约 18~24 秒稳定触发 Lv.2 首次进化）
 */
export function populateInitialEcosystem(state) {
  const p = state.player;
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const dist = 125 + (i % 2) * 65;
    state.fishes.push(
      makeFish('sardine', p.x + Math.cos(ang) * dist, p.y + Math.sin(ang) * dist + 50)
    );
  }
  state.fishes.push(makeFish('clownfish', p.x + 145, p.y + 185, { len: 0.78 }));
  state.fishes.push(makeFish('piranha', p.x - 165, p.y + 135, { len: 0.86 }));
  state.fishes.push(makeFish('puffer', p.x + 210, p.y + 250, { len: 1.02, inflated: false, inflateTimer: 3.5 }));
  state.fishes.push(makeFish('sea_turtle', p.x + 230, p.y + 290));
  state.fishes.push(makeFish('snapper', p.x + 35, p.y + 440));
}

/**
 * 动态刷怪导演：围绕玩家当前深度与视野边缘智能补怪
 */
export function updateSpawnDirector(state, dt, viewW, viewH, camScale) {
  state.spawnTimer -= dt;
  if (state.spawnTimer > 0) return;

  const isFeast = state.activeEvent?.id === 'fish_feast';
  const isGeneTide = state.activeEvent?.id === 'gene_tide';
  state.spawnTimer = isFeast ? 0.42 : 0.74;

  const p = state.player;
  const visW = viewW / camScale;
  const visH = viewH / camScale;

  const despawnDistY = visH * 1.45 + 680;
  const despawnDistX = visW * 1.45 + 680;
  for (let i = state.fishes.length - 1; i >= 0; i--) {
    const f = state.fishes[i];
    if (f.dead) {
      state.fishes.splice(i, 1);
      continue;
    }
    if (Math.abs(f.y - p.y) > despawnDistY || Math.abs(f.x - p.x) > despawnDistX) {
      state.fishes.splice(i, 1);
    }
  }

  let maxCap = isFeast ? BALANCE.MAX_FISH_ALIVE + 14 : BALANCE.MAX_FISH_ALIVE;
  if (state.activeBoss) maxCap = Math.round(maxCap * BALANCE.BOSS_FISH_CAP_MULT);
  if (state.fishes.length >= maxCap) return;

  let edibleNear = 0;
  let geneNear = 0;
  let predatorNear = 0;
  let hasWonderNear = false;
  for (const f of state.fishes) {
    if (Math.abs(f.y - p.y) < visH * 0.95 && Math.abs(f.x - p.x) < visW * 0.95) {
      if (canPlayerEatFish(p, f)) edibleNear++;
      if (SPECIES[f.species]?.gene) geneNear++;
      if (isFishPredator(p, f)) predatorNear++;
      if (SPECIES[f.species]?.category === 'wonder') hasWonderNear = true;
    }
  }

  const spawnCount = isFeast ? 3 : 2;
  const geneDropMult = getMetaValue('geneDrop') || 1.0;

  for (let k = 0; k < spawnCount; k++) {
    if (state.fishes.length >= maxCap) break;

    const edge = state.rng();
    let sx = p.x;
    let sy = p.y;
    if (edge < 0.36) {
      sy = p.y + visH * (0.55 + state.rng() * 0.35);
      sx = p.x + (state.rng() - 0.5) * visW * 1.3;
    } else if (edge < 0.60) {
      sy = p.y - visH * (0.55 + state.rng() * 0.3);
      sx = p.x + (state.rng() - 0.5) * visW * 1.3;
    } else {
      sy = p.y + (state.rng() - 0.5) * visH * 1.1;
      sx = p.x + (edge < 0.8 ? -1 : 1) * visW * (0.58 + state.rng() * 0.25);
    }

    sy = clamp(sy, BALANCE.SURFACE_Y + 90, BALANCE.WORLD_H - 180);
    const bounds = getPlayableBoundsAtY(state.world, sy);
    sx = clamp(sx, bounds.minX + 70, bounds.maxX - 70);

    const biome = getBiomeAtY(sy);
    const predCap = 3 + biome.index; // 浅海 3 -> 深渊 6 附近潜在威胁
    let speciesId;

    // 1. 保底可吞食物（避免断粮，但不过量堆积）
    if (edibleNear < 6 || isFeast) {
      const edibleCandidates = biome.normalPool.filter(
        (item) => SPECIES[item.id].len * BALANCE.EAT_RATIO <= p.len * 1.06
      );
      speciesId = edibleCandidates.length > 0 ? pickWeighted(edibleCandidates, state.rng) : 'sardine';
      edibleNear++;
    }
    // 2. 奇遇生物（黄金锦鲤 / 引路海龟）
    else if (!hasWonderNear && state.rng() < 0.07) {
      speciesId = state.rng() < 0.56 ? 'golden_koi' : 'sea_turtle';
      hasWonderNear = true;
    }
    // 3. 基因生物（中深层刷出 +2 基因深海精英）
    else if (geneNear < (isGeneTide ? 8 : 4) && state.rng() < (isGeneTide ? 0.68 : 0.34 * geneDropMult)) {
      if (biome.index >= 1 && biome.eliteGenePool && state.rng() < (biome.index >= 2 ? 0.42 : 0.22)) {
        speciesId = pickWeighted(biome.eliteGenePool, state.rng);
      } else {
        speciesId = pickWeighted(biome.genePool, state.rng);
      }
      geneNear++;
    }
    // 4. 压迫感天敌（随深度递增概率）
    else if (
      predatorNear < predCap &&
      state.elapsed > BALANCE.SAFE_START_SEC + 4 &&
      state.rng() < (biome.predatorSpawnChance || 0.28)
    ) {
      speciesId = pickWeighted(biome.predatorPool, state.rng);
      predatorNear++;
    } else {
      speciesId = pickWeighted(biome.normalPool, state.rng);
    }

    const sp = SPECIES[speciesId];
    if (sp.behavior === 'school' && state.fishes.length + 3 <= maxCap) {
      const groupSize = isFeast ? 4 : 3;
      for (let g = 0; g < groupSize; g++) {
        state.fishes.push(
          makeFish(
            speciesId,
            clamp(sx + (state.rng() - 0.5) * 95, bounds.minX + 60, bounds.maxX - 60),
            clamp(sy + (state.rng() - 0.5) * 85, BALANCE.SURFACE_Y + 80, BALANCE.WORLD_H - 160)
          )
        );
      }
    } else {
      const extra = {};
      if (sp.gene && biome.index === 0 && sp.len > p.len * 1.15 && p.level <= 2) {
        extra.len = p.len * 0.89;
      }
      state.fishes.push(makeFish(speciesId, sx, sy, extra));
    }
  }
}

/**
 * 更新所有海洋生物的 AI、状态异常（麻痹/剧毒）、磁吸能量球与玩家吞噬/受击碰撞
 */
export function updateFishesAndCollisions(state, dt) {
  const p = state.player;
  const pPx = lenToPx(p.len);
  const pHurtR = pPx * 0.34 * BALANCE.BODY_HURTBOX_SCALE;
  const currentBiome = getBiomeAtY(p.y);
  const maxChasers = currentBiome.maxChasers || 2;

  const dashBiteMul = p.dashTimer > 0 ? 1.16 : 1.0;
  const frenzyBiteMul = p.frenzyTimer > 0 ? BALANCE.FRENZY_BITE_MULT : 1.0;
  const mouthOffset = pPx * 0.44;
  const mouthR = pPx * 0.28 * BALANCE.MOUTH_HITBOX_BONUS * dashBiteMul * frenzyBiteMul;

  const mX0 = p.prevX + Math.cos(p.angle) * mouthOffset;
  const mY0 = p.prevY + Math.sin(p.angle) * mouthOffset;
  const mX1 = p.x + Math.cos(p.angle) * mouthOffset;
  const mY1 = p.y + Math.sin(p.angle) * mouthOffset;

  let playerHidden = p.inkStealthTimer > 0;
  if (!playerHidden) {
    for (const ink of state.inkClouds) {
      if (distSq(p.x, p.y, ink.x, ink.y) < ink.r * ink.r) {
        playerHidden = true;
        break;
      }
    }
  }

  let activeChasers = 0;
  for (const f of state.fishes) {
    if (f.aiState === 'chase' || f.aiState === 'windup' || f.aiState === 'lunge') activeChasers++;
  }

  const bloodDashLv = getAbilityLevel(p, 'blood_dash');
  const neuroLv = getAbilityLevel(p, 'neuro_toxin');

  for (let i = state.fishes.length - 1; i >= 0; i--) {
    const f = state.fishes[i];
    if (f.dead) {
      state.fishes.splice(i, 1);
      continue;
    }

    const sp = SPECIES[f.species];
    f.anim += dt;
    if (f.stunTimer > 0) f.stunTimer = Math.max(0, f.stunTimer - dt);

    // 剧毒持续腐蚀（真正读取毒云强度 f.poisonStrength + 神经毒素加成）
    if (f.poisonTimer > 0) {
      f.poisonTimer = Math.max(0, f.poisonTimer - dt);
      const shrinkRate = (f.poisonStrength || 0.06) + neuroLv * 0.032;
      f.shrinkScale = Math.max(BALANCE.MIN_SHRINK_SCALE, f.shrinkScale - shrinkRate * dt);
      f.poisonTick -= dt;
      if (f.poisonTick <= 0) {
        f.poisonTick = 0.38;
        spawnBurst(state, f.x, f.y, '#4ade80', 2, 45, 3.2);
      }
    } else if (f.poisonStrength > 0) {
      f.poisonStrength = 0;
    }

    if (sp.behavior === 'puffer') {
      f.inflateTimer -= dt;
      if (f.inflateTimer <= 0) {
        f.inflated = !f.inflated;
        f.inflateTimer = f.inflated ? 2.2 : 3.0;
      }
    }

    const dxToP = p.x - f.x;
    const dyToP = p.y - f.y;
    const distToP = Math.hypot(dxToP, dyToP) || 1;
    const effLen = f.len * f.shrinkScale;
    const fPx = lenToPx(effLen);

    if (distToP < state.cam.w * 0.72) {
      markSpeciesCodex(f.species, 'seen');
    }

    // 友好引路海龟：悠闲游向附近最近的珍珠蚌或沉船宝箱
    if (sp.behavior === 'turtle') {
      let target = null;
      let bestD2 = Infinity;
      for (const c of state.world.clams) {
        if (c.cooldown > 0) continue;
        const d2 = distSq(f.x, f.y, c.x, c.y);
        if (d2 < bestD2) { bestD2 = d2; target = c; }
      }
      for (const ch of state.world.chests) {
        if (ch.opened) continue;
        const d2 = distSq(f.x, f.y, ch.x, ch.y);
        if (d2 < bestD2) { bestD2 = d2; target = ch; }
      }
      if (target && bestD2 > 95 * 95) {
        const ang = Math.atan2(target.y - f.y, target.x - f.x);
        f.angle += clamp(angleDiff(f.angle, ang), -dt * 1.8, dt * 1.8);
        f.x += Math.cos(f.angle) * sp.speed * dt;
        f.y = clamp(f.y + Math.sin(f.angle) * sp.speed * dt, BALANCE.SURFACE_Y + 90, BALANCE.WORLD_H - 160);
      }
      continue;
    }

    const edible = canPlayerEatFish(p, f);
    const predator = isFishPredator(p, f);

    // 磁吸能量球聚怪（半径随体长缩放）
    const magnetR = Math.max(320, pPx * 2.4 + 140);
    if (p.magnetTimer > 0 && edible && distToP < magnetR && distToP > 12) {
      const pull = (320 + pPx * 0.4) * (1 - distToP / magnetR);
      f.x += (dxToP / distToP) * pull * dt;
      f.y += (dyToP / distToP) * pull * dt;
    }

    // 随体长缩放的感知半径：保证深海镜头拉远后，大型猎手依然拥有清晰狩猎压迫感
    const aggroR = Math.max(275, pPx * 1.45 + fPx * 1.15);
    const giveUpR = aggroR * 1.38;
    const fleeR = Math.max(195, pPx * 1.45 + 70);

    // 记录曾经威胁过玩家的天敌，成长后可触发【食物链逆袭】高光！
    if (predator && distToP < aggroR) {
      f.wasPredator = true;
      if (!state.nemesisUid && state.elapsed > 20) {
        state.nemesisUid = f.uid;
        state.nemesisSpecies = f.species;
      }
    }

    // AI 移动逻辑（区分主动追击型/突袭型与领地巡游型，赋予不同物种清晰生态性格）
    let spd = sp.speed;
    if (f.poisonTimer > 0) spd *= Math.max(0.46, 0.80 - neuroLv * 0.08);
    const isActiveHunter = sp.behavior === 'chase' || sp.behavior === 'aggressive';

    if (f.stunTimer > 0) {
      f.vx *= 0.88;
      f.vy *= 0.88;
    } else if (sp.behavior === 'jelly') {
      f.vx = Math.sin(f.anim * 0.7) * 30;
      f.vy = Math.sin(f.anim * 1.4) * 54;
    } else if (predator && !playerHidden && state.elapsed > BALANCE.SAFE_START_SEC) {
      // 天敌追击 / 蓄力突袭 / 领地近身驱逐
      if (sp.behavior === 'lunge') {
        if (f.aiState === 'windup') {
          f.aiTimer -= dt;
          f.angle = Math.atan2(dyToP, dxToP);
          spd = 28;
          if (f.aiTimer <= 0) {
            f.aiState = 'lunge';
            f.aiTimer = 0.56;
          }
        } else if (f.aiState === 'lunge') {
          f.aiTimer -= dt;
          spd = sp.speed * 1.92;
          if (f.aiTimer <= 0) {
            f.aiState = 'recover';
            f.aiTimer = 1.1;
          }
        } else if (f.aiState === 'recover') {
          f.aiTimer -= dt;
          spd = 42;
          if (f.aiTimer <= 0) f.aiState = 'patrol';
        } else if (distToP < aggroR && activeChasers < maxChasers) {
          f.aiState = 'windup';
          f.aiTimer = 0.78;
          activeChasers++;
        } else {
          f.aiState = 'patrol';
        }
      } else if (
        isActiveHunter &&
        f.aiState === 'recover'
      ) {
        f.aiTimer -= dt;
        spd = sp.speed * 0.55;
        if (f.aiTimer <= 0) f.aiState = 'patrol';
      } else if (
        isActiveHunter &&
        distToP < aggroR &&
        (f.aiState === 'chase' || activeChasers < maxChasers)
      ) {
        if (f.aiState !== 'chase') {
          activeChasers++;
          f.aiState = 'chase';
          f.aiTimer = 3.4; // 单次全力追击最多持续 3.4 秒，之后喘息回气，奖励灵活走位甩脱
        }
        f.aiTimer -= dt;
        f.angle += clamp(angleDiff(f.angle, Math.atan2(dyToP, dxToP)), -dt * 2.35, dt * 2.35);
        spd = sp.speed * 1.12;
        if (f.aiTimer <= 0) {
          f.aiState = 'recover';
          f.aiTimer = 1.8;
        } else if (distToP > giveUpR) {
          f.aiState = 'patrol';
        }
      } else if (
        !isActiveHunter &&
        f.aiState === 'recover'
      ) {
        f.aiTimer -= dt;
        spd = sp.speed * 0.65;
        if (f.aiTimer <= 0) f.aiState = 'patrol';
      } else if (
        !isActiveHunter &&
        distToP < aggroR * 0.46 &&
        (f.aiState === 'chase' || activeChasers < maxChasers)
      ) {
        // 领地型大型鱼仅在玩家逼近其近身警戒区时短距驱逐，不跨屏穷追
        if (f.aiState !== 'chase') {
          activeChasers++;
          f.aiState = 'chase';
          f.aiTimer = 2.0;
        }
        f.aiTimer -= dt;
        f.angle += clamp(angleDiff(f.angle, Math.atan2(dyToP, dxToP)), -dt * 2.1, dt * 2.1);
        spd = sp.speed * 1.04;
        if (f.aiTimer <= 0 || distToP > aggroR * 0.68) {
          f.aiState = 'recover';
          f.aiTimer = 1.6;
        }
      } else {
        f.aiState = 'patrol';
        f.aiTimer -= dt;
        if (f.aiTimer <= 0) {
          f.aiTimer = 1.6 + state.rng() * 2.6;
          const driftY = Math.abs(f.y - f.homeY) > 260 ? Math.sign(f.homeY - f.y) * 0.45 : (state.rng() - 0.5) * 0.7;
          f.angle = (Math.cos(f.angle) >= 0 ? 0 : Math.PI) + driftY;
        }
      }
      f.vx = lerp(f.vx, Math.cos(f.angle) * spd, Math.min(1, dt * 5));
      f.vy = lerp(f.vy, Math.sin(f.angle) * spd, Math.min(1, dt * 5));
    } else if (edible && distToP < fleeR && state.elapsed > 4) {
      // 小鱼受惊轻微逃逸
      const fleeAngle = Math.atan2(-dyToP, -dxToP);
      f.angle += clamp(angleDiff(f.angle, fleeAngle), -dt * 3.5, dt * 3.5);
      spd *= sp.behavior === 'golden' ? 1.24 : sp.behavior === 'burst' ? 1.14 : 1.06;
      f.vx = lerp(f.vx, Math.cos(f.angle) * spd, Math.min(1, dt * 5));
      f.vy = lerp(f.vy, Math.sin(f.angle) * spd, Math.min(1, dt * 5));
    } else {
      // 自然巡游
      f.aiTimer -= dt;
      if (f.aiTimer <= 0) {
        f.aiTimer = 1.6 + state.rng() * 2.6;
        const driftY = Math.abs(f.y - f.homeY) > 260 ? Math.sign(f.homeY - f.y) * 0.45 : (state.rng() - 0.5) * 0.7;
        f.angle = (Math.cos(f.angle) >= 0 ? 0 : Math.PI) + driftY;
      }
      if (sp.behavior === 'burst') {
        spd *= Math.sin(f.anim * 2.6) > 0.3 ? 1.42 : 0.48;
      }
      f.vx = lerp(f.vx, Math.cos(f.angle) * spd, Math.min(1, dt * 3.5));
      f.vy = lerp(f.vy, Math.sin(f.angle) * spd, Math.min(1, dt * 3.5));
    }

    f.x += f.vx * dt;
    f.y = clamp(f.y + f.vy * dt, BALANCE.SURFACE_Y + 60, BALANCE.WORLD_H - 130);

    const bounds = getPlayableBoundsAtY(state.world, f.y);
    if (f.x < bounds.minX + 55) {
      f.x = bounds.minX + 55;
      f.angle = 0;
    } else if (f.x > bounds.maxX - 55) {
      f.x = bounds.maxX - 55;
      f.angle = Math.PI;
    }

    // 碰撞判定
    const fBodyR = fPx * (f.inflated ? 0.46 : 0.34);

    // 1. 膨胀河豚扎伤判定
    if (sp.behavior === 'puffer' && f.inflated && !edible) {
      if (distSq(p.x, p.y, f.x, f.y) < (pHurtR + fBodyR) ** 2) {
        hurtPlayer(state, sp.name, f.x, f.y, f);
        continue;
      }
    }

    // 2. 玩家吞噬判定（三段扫掠，高速冲刺不漏吃）
    if (edible) {
      let eaten = false;
      for (let s = 0; s <= 2; s++) {
        const sx = lerp(mX0, mX1, s / 2);
        const sy = lerp(mY0, mY1, s / 2);
        if (distSq(sx, sy, f.x, f.y) <= (mouthR + fBodyR * 0.96) ** 2) {
          eaten = true;
          break;
        }
      }
      if (eaten) {
        f.dead = true;
        consumeFish(state, f, 'bite');
        state.fishes.splice(i, 1);
        continue;
      }
    }

    // 3. 暴食流【嗜血冲刺】：冲刺撞击不可吃的大鱼可直接撕咬缩水！
    if (!edible && bloodDashLv > 0 && p.dashTimer > 0 && !f.dashBitten) {
      if (distSq(mX1, mY1, f.x, f.y) <= (mouthR + fBodyR) ** 2) {
        f.dashBitten = true;
        f.shrinkScale = Math.max(BALANCE.MIN_SHRINK_SCALE, f.shrinkScale - (0.14 + bloodDashLv * 0.03));
        f.stunTimer = Math.max(f.stunTimer, 0.85);
        addFloatText(state, f.x, f.y - 24, '嗜血撕咬！体型削弱', '#ff4d6d', 19);
        spawnBurst(state, f.x, f.y, '#ff4d6d', 10, 170, 4);
        continue;
      }
    } else if (p.dashTimer <= 0 && f.dashBitten) {
      f.dashBitten = false;
    }

    // 4. 天敌反咬玩家判定（略收紧咬合判定，保留惊险擦肩闪避的爽感）
    if (predator && f.stunTimer <= 0) {
      const predMouthX = f.x + Math.cos(f.angle) * fPx * 0.34;
      const predMouthY = f.y + Math.sin(f.angle) * fPx * 0.34;
      if (distSq(predMouthX, predMouthY, p.x, p.y) <= (fPx * 0.19 + pHurtR) ** 2) {
        hurtPlayer(state, sp.name, f.x, f.y, f);
      }
    }
  }
}
