/**
 * 吞噬结算、食物链逆袭、连吃暴食、受击与护盾反杀系统
 */
import { BALANCE } from '../config/balance.js';
import { getBiomeAtY } from '../config/biomes.js';
import { SPECIES } from '../config/species.js';
import { ARCHETYPES, ARCHETYPE_IDS } from '../config/evolutions.js';
import {
  getAbilityLevel,
  hasCombo,
  getExpForLevel,
  getLenForLevel,
  lenToPx,
  distSq,
} from '../core/state.js';
import {
  SAVE,
  markSpeciesCodex,
  triggerHaptic,
} from '../core/save.js';
import { addScreenShake } from '../core/camera.js';
import {
  addFloatText,
  showBanner,
  spawnBurst,
  spawnGeneOrb,
  spawnShockwave,
  spawnLightningArc,
  triggerFlash,
} from './effects.js';
import { advanceBounty } from './oceanElements.js';
import { SFX } from '../audio/sound.js';

/**
 * 猎物体型比经验系数：鼓励向深海捕猎同阶大鱼，抑制跨阶刷小鱼带来的经验膨胀
 */
export function getPreySizeExpMultiplier(playerLen, fishBaseLen) {
  const ratio = fishBaseLen / Math.max(0.5, playerLen);
  if (ratio >= BALANCE.PREY_RATIO_BOLD) return BALANCE.PREY_EXP_BOLD;
  if (ratio >= BALANCE.PREY_RATIO_NORMAL) return BALANCE.PREY_EXP_NORMAL;
  if (ratio >= BALANCE.PREY_RATIO_SMALL) return BALANCE.PREY_EXP_SMALL;
  return BALANCE.PREY_EXP_TINY;
}

/**
 * 发放经验并结算升级
 * @param {object} opts { flat: boolean } 若为 true，则跳过海域/活动倍率（用于按当前等级阶梯比例发放的悬赏/宝箱/事件）
 */
export function grantExp(state, rawExp, opts = {}) {
  const p = state.player;
  let mult = 1.0;

  if (!opts.flat) {
    const biome = getBiomeAtY(p.y);
    mult = biome.expMult;

    const stomachLv = getAbilityLevel(p, 'void_stomach');
    if (stomachLv > 0) mult += stomachLv * 0.08;

    const feastLv = getAbilityLevel(p, 'endless_feast');
    if (p.frenzyTimer > 0 && feastLv > 0) mult += feastLv * 0.08;

    if (state.activeEvent?.id === 'biolum_bloom') mult *= BALANCE.BIOLUM_EXP_MULT;
  }

  const gained = Math.max(1, Math.round(rawExp * mult));
  p.exp += gained;

  // 检查是否达到下一进化等级
  while (p.exp >= getExpForLevel(p.level + 1)) {
    p.level += 1;
    p.targetLen = getLenForLevel(p.level, p.startSizeBonus);
    p.evoGlow = 1.0;
    // 偶数里程碑升级或低血量危机（<=2 血）时回复 +1 生命（保留生存张力，同时给予关键续航反馈）
    if (p.hp < p.maxHp && (p.level % 2 === 0 || p.hp <= 2)) {
      p.hp += 1;
      addFloatText(state, p.x, p.y - 54, '+1 生命恢复', '#fb7185', 19);
    }
    state.pendingLevelUps += 1;
    state.splashes.push({ x: p.x, y: p.y, size: 150, kind: 'swirl', life: 0.42, maxLife: 0.42 });
    spawnShockwave(state, p.x, p.y, lenToPx(p.len) * 2.1, '#fde047', 5);
    spawnBurst(state, p.x, p.y, '#fde047', 20, 210, 5);
  }

  return gained;
}

/**
 * 吞噬一条鱼（普通吞噬、触手吞噬、雷电击杀、尖刺击杀共用）
 */
export function consumeFish(state, fish, source = 'bite') {
  const p = state.player;
  const sp = SPECIES[fish.species];
  if (!sp) return;

  // 1. 连吃与暴食充能（含暴食冷却与单次续时上限，营造张弛有度的节奏高潮）
  const stomachLv = getAbilityLevel(p, 'void_stomach');
  const comboWindow = BALANCE.COMBO_WINDOW + stomachLv * 0.35;
  state.combo = state.comboTimer > 0 ? state.combo + 1 : 1;
  state.comboTimer = comboWindow;
  if (state.combo > state.maxCombo) state.maxCombo = state.combo;

  const feastLv = getAbilityLevel(p, 'endless_feast');
  const frenzyDur = p.frenzyMax + feastLv * 1.2;

  if (
    state.combo >= BALANCE.FRENZY_COMBO_REQ &&
    p.frenzyTimer <= 0 &&
    p.frenzyCooldown <= 0
  ) {
    p.frenzyTimer = frenzyDur;
    p.frenzyBonusUsed = 0;
    p.dashCd = 0;
    advanceBounty(state, 'combo', 1);
    SFX.playFrenzy();
    triggerHaptic([20, 25, 35]);
    showBanner(
      state,
      '🔥 暴食狂潮！',
      `吞噬上限与速度提升 · 得分 ×${BALANCE.FRENZY_SCORE_MULT}`,
      '#fde047',
      2.2
    );
    spawnShockwave(state, p.x, p.y, lenToPx(p.len) * 2.4, '#fde047', 5);
    triggerFlash(state, '#fde047', 0.2);
  } else if (p.frenzyTimer > 0 && p.frenzyBonusUsed < BALANCE.FRENZY_MAX_BONUS) {
    const extBase =
      state.activeEvent?.id === 'biolum_bloom'
        ? BALANCE.FRENZY_EXTEND_ON_EAT * 1.45
        : BALANCE.FRENZY_EXTEND_ON_EAT;
    const allowed = Math.min(extBase, BALANCE.FRENZY_MAX_BONUS - p.frenzyBonusUsed);
    if (allowed > 0) {
      p.frenzyTimer += allowed;
      p.frenzyBonusUsed += allowed;
    }
  }

  // 2. 分数与经验（按猎物原始体型占比结算，鼓励深潜猎杀同阶目标）
  const isFrenzy = p.frenzyTimer > 0;
  const comboMult = isFrenzy
    ? BALANCE.FRENZY_SCORE_MULT
    : state.combo >= 12
      ? 1.6
      : state.combo >= 6
        ? 1.3
        : 1.0;
  const isRevenge = fish.wasPredator || fish.uid === state.nemesisUid;
  const pts = Math.round(sp.score * comboMult * (isRevenge ? 2.0 : 1.0));

  state.score += pts;
  state.eatenCount += 1;
  advanceBounty(state, 'eat_any', 1);

  const sizeExpMult = getPreySizeExpMultiplier(p.len, fish.len);
  const expInput = sp.exp * sizeExpMult * (isRevenge ? 1.35 : 1.0);
  const gainedExp = grantExp(state, expInput);

  // 手绘水花溅射
  state.splashes.push({
    x: fish.x,
    y: fish.y,
    size: 62 + fish.len * 18,
    kind: 'splash',
    life: 0.34,
    maxLife: 0.34,
  });

  // 3. 图鉴标记
  markSpeciesCodex(fish.species, 'seen');
  markSpeciesCodex(fish.species, 'eaten');

  // 4. 基因掉落（基础 +1 / 深海精英 +2 / 基因潮汐额外 +1）
  if (sp.gene) {
    advanceBounty(state, 'eat_gene', 1);
    const baseAmt = sp.geneAmount || 1;
    const geneCount = state.activeEvent?.id === 'gene_tide' ? baseAmt + 1 : baseAmt;
    spawnGeneOrb(state, fish.x, fish.y, sp.gene, geneCount);
  }

  // 奇遇黄金锦鲤额外奖励结晶与随机基因球
  if (fish.species === 'golden_koi') {
    state.crystalsEarned += sp.crystals || 6;
    const randGene = ARCHETYPE_IDS[Math.floor(state.rng() * ARCHETYPE_IDS.length)];
    spawnGeneOrb(state, fish.x, fish.y, randGene, 1);
    addFloatText(state, fish.x, fish.y - 38, `✨ 黄金锦鲤 +${sp.crystals}💎!`, '#fde047', 24);
    spawnShockwave(state, fish.x, fish.y, 180, '#fde047', 5);
  }

  // 5. 食物链逆袭反杀反馈
  if (isRevenge) {
    state.revengeKills += 1;
    advanceBounty(state, 'revenge', 1);
    if (fish.uid === state.nemesisUid) {
      state.nemesisUid = null;
      state.nemesisSpecies = null;
    }
    state.hitstop = Math.max(state.hitstop, BALANCE.HITSTOP_REVENGE);
    addScreenShake(state, 10, 'both', SAVE.settings.shake);
    triggerFlash(state, '#4ade80', 0.24);
    addFloatText(state, fish.x, fish.y - 34, `逆袭反杀！+${pts}`, '#4ade80', 25);
    showBanner(state, '⚔️ 食物链逆袭！', `成功反杀曾经的天敌 · ${sp.name}`, '#4ade80', 2.2);
    spawnShockwave(state, fish.x, fish.y, 180, '#4ade80', 5);
    spawnBurst(state, fish.x, fish.y, '#4ade80', 20, 220, 5);
    SFX.playEvolve(false);
    triggerHaptic([24, 24, 40]);
  } else {
    const isBig = fish.len >= p.len * 0.65;
    if (isBig) {
      state.hitstop = Math.max(state.hitstop, BALANCE.HITSTOP_BIG);
      addScreenShake(state, 6, 'y', SAVE.settings.shake);
    } else if (fish.len >= p.len * 0.45) {
      state.hitstop = Math.max(state.hitstop, BALANCE.HITSTOP_MEDIUM);
    }
    addFloatText(
      state,
      fish.x,
      fish.y - 20,
      `+${gainedExp} EXP`,
      sp.gene ? ARCHETYPES[sp.gene].color : isFrenzy ? '#fde047' : '#bae6fd',
      isBig ? 21 : 16
    );
    spawnBurst(state, fish.x, fish.y, sp.glowColor || '#7dd3fc', isBig ? 14 : 8, 155, 4);
    SFX.playEat(state.combo, isBig, isFrenzy);
    triggerHaptic(isBig ? 16 : 7);
  }

  if (source === 'bite') {
    p.mouthOpen = 1.0;
    p.biteSquash = 1.0;
  }

  // 6. 触发【雷电流：连锁雷弧】（内置 0.35s 冷却防止鱼群瞬间连锁清屏）
  const chainLv = getAbilityLevel(p, 'chain_lightning');
  if (chainLv > 0 && source !== 'lightning' && p.chainLightningCd <= 0) {
    p.chainLightningCd = 0.35;
    const pPx = lenToPx(p.len);
    const range = pPx * 0.85 + 145 + chainLv * 25;
    triggerChainLightningFrom(state, fish.x, fish.y, chainLv + 1, range);
  }

  // 7. 触发【剧毒流：毒爆传染】
  const burstLv = getAbilityLevel(p, 'toxic_burst');
  if (burstLv > 0 && (fish.poisonTimer > 0 || sp.gene === 'venom')) {
    const pPx = lenToPx(p.len);
    const cloudR = pPx * 0.55 + 80 + burstLv * 24;
    state.poisonClouds.push({
      x: fish.x,
      y: fish.y,
      r: cloudR,
      life: 3.2 + burstLv * 0.45,
      maxLife: 3.2 + burstLv * 0.45,
      damageRate: 0.08 + burstLv * 0.025,
    });
    spawnShockwave(state, fish.x, fish.y, cloudR * 1.1, '#4ade80', 4);
  }
}

/**
 * 连锁闪电弹射伤害与麻痹
 */
export function triggerChainLightningFrom(state, originX, originY, bounces, range) {
  const visited = new Set();
  let curX = originX;
  let curY = originY;
  let hits = 0;

  for (let b = 0; b < bounces; b++) {
    let best = null;
    let bestDSq = range * range;
    for (const f of state.fishes) {
      if (visited.has(f.uid) || f.dead || f.isLeviathanHazard || f.friendly) continue;
      const d2 = distSq(curX, curY, f.x, f.y);
      if (d2 < bestDSq) {
        bestDSq = d2;
        best = f;
      }
    }
    if (!best) break;
    visited.add(best.uid);
    spawnLightningArc(state, curX, curY, best.x, best.y, '#38f8ff');
    spawnBurst(state, best.x, best.y, '#38f8ff', 6, 130, 3.5);
    best.stunTimer = Math.max(best.stunTimer || 0, 1.0);
    best.shrinkScale = Math.max(BALANCE.MIN_SHRINK_SCALE, (best.shrinkScale ?? 1.0) - 0.08);
    hits++;

    // 若目标远小于主角，直接电杀吞噬
    if (best.len * best.shrinkScale <= state.player.len * 0.72 && best.species !== 'puffer') {
      best.dead = true;
      consumeFish(state, best, 'lightning');
    }

    curX = best.x;
    curY = best.y;
  }

  if (hits > 0) {
    SFX.playLightning();
  }
}

/**
 * 玩家受击结算（含重甲撞击、骨盾、幻墨、尖刺反伤与雷电装甲反击）
 */
export function hurtPlayer(state, sourceName, fromX, fromY, attackerFish = null) {
  const p = state.player;
  if (p.invuln > 0 || p.godMode || state.runEnded) return false;

  // 重甲撞击：冲刺期间免疫正面非巨兽撞击并震碎敌人
  const ramLv = getAbilityLevel(p, 'juggernaut_ram');
  if (ramLv > 0 && p.dashTimer > 0 && attackerFish && !attackerFish.isLeviathanHazard) {
    attackerFish.stunTimer = Math.max(attackerFish.stunTimer || 0, 1.5);
    attackerFish.shrinkScale = Math.max(
      BALANCE.MIN_SHRINK_SCALE,
      (attackerFish.shrinkScale ?? 1.0) - (0.14 + ramLv * 0.03)
    );
    const dx = attackerFish.x - p.x;
    const dy = attackerFish.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    attackerFish.vx = (dx / d) * 320;
    attackerFish.vy = (dy / d) * 320;
    addFloatText(state, attackerFish.x, attackerFish.y - 26, '重甲震碎!', '#facc15', 22);
    spawnShockwave(state, p.x, p.y, lenToPx(p.len) * 1.4, '#facc15', 5);
    SFX.playShieldBlock();
    triggerHaptic(22);
    return false;
  }

  // 再生骨盾格挡
  if (p.shieldReady) {
    const shieldLv = getAbilityLevel(p, 'bio_shield');
    p.shieldReady = false;
    p.shieldCd = Math.max(12, 26 - shieldLv * 4);
    p.invuln = 0.9;

    const dx = p.x - fromX;
    const dy = p.y - fromY;
    const d = Math.hypot(dx, dy) || 1;
    p.vx = (dx / d) * 320;
    p.vy = (dy / d) * 320;

    if (attackerFish) {
      attackerFish.stunTimer = Math.max(attackerFish.stunTimer || 0, 1.6);
      attackerFish.shrinkScale = Math.max(
        BALANCE.MIN_SHRINK_SCALE,
        (attackerFish.shrinkScale ?? 1.0) - 0.14
      );
    }

    // 挡下 Boss 攻击时，延长其下一次破绽期 +0.8s！
    if (state.activeBoss && !attackerFish) {
      state.activeBoss.bonusVulnTime = Math.min(1.6, (state.activeBoss.bonusVulnTime || 0) + 0.8);
    }

    addFloatText(state, p.x, p.y - 40, '🛡️ 骨盾格挡！', '#facc15', 22);
    spawnShockwave(state, p.x, p.y, lenToPx(p.len) * 1.6, '#facc15', 5);
    SFX.playShieldBlock();
    triggerHaptic([18, 22]);

    if (hasCombo(p, 'storm_armor')) {
      triggerStormArmorBlast(state);
    }
    return false;
  }

  // 真实扣血
  p.hp -= 1;
  p.invuln = BALANCE.INVULN_DURATION;
  p.hitFlash = 0.3;
  state.combo = 0;
  state.comboTimer = 0;
  p.frenzyTimer = 0;

  const dx = p.x - fromX;
  const dy = p.y - fromY;
  const d = Math.hypot(dx, dy) || 1;
  p.vx = (dx / d) * 350;
  p.vy = (dy / d) * 350;

  // 咬中玩家后，天敌短暂后撤回气，避免贴身连咬造成无解秒杀
  if (attackerFish && !attackerFish.isLeviathanHazard) {
    attackerFish.aiState = 'recover';
    attackerFish.aiTimer = 1.9;
    attackerFish.vx = -(dx / d) * 180;
    attackerFish.vy = -(dy / d) * 180;
  }

  // 幻墨脱身被动触发
  const inkLv = getAbilityLevel(p, 'ink_veil');
  if (inkLv > 0) {
    p.inkStealthTimer = Math.max(p.inkStealthTimer, 1.4 + inkLv * 0.45);
    state.inkClouds.push({
      x: p.x,
      y: p.y,
      r: lenToPx(p.len) * 0.85 + 120 + inkLv * 25,
      life: 2.8,
      maxLife: 2.8,
    });
  }

  // 尖刺反伤
  const spikeLv = getAbilityLevel(p, 'spike_shell');
  if (spikeLv > 0 && attackerFish && !attackerFish.isLeviathanHazard) {
    attackerFish.stunTimer = Math.max(attackerFish.stunTimer || 0, 1.4);
    attackerFish.shrinkScale = Math.max(
      BALANCE.MIN_SHRINK_SCALE,
      (attackerFish.shrinkScale ?? 1.0) - 0.14
    );
    addFloatText(state, attackerFish.x, attackerFish.y - 24, '尖刺反伤!', '#facc15', 19);
  }

  addScreenShake(state, 15, 'both', SAVE.settings.shake);
  triggerFlash(state, '#ff2e54', 0.32);
  spawnBurst(state, p.x, p.y, '#ff4d6d', 18, 210, 5);
  addFloatText(state, p.x, p.y - 38, `-1 生命 (${sourceName})`, '#ff4d6d', 20);
  SFX.playHurt();
  triggerHaptic([40, 30, 45]);

  if (p.hp <= 0) {
    state.deathFreezeTimer = 0.65;
    state.deathReason = `被【${sourceName}】吞噬`;
  }
  return true;
}

export function triggerStormArmorBlast(state) {
  const p = state.player;
  const blastR = 320 + lenToPx(p.len) * 0.9;
  spawnShockwave(state, p.x, p.y, blastR, '#38f8ff', 6);
  triggerFlash(state, '#38f8ff', 0.25);
  addFloatText(state, p.x, p.y - 60, '⚡ 雷电装甲·雷暴反击！', '#38f8ff', 24);
  for (const f of state.fishes) {
    if (f.dead || f.isLeviathanHazard || f.friendly) continue;
    if (distSq(p.x, p.y, f.x, f.y) < blastR * blastR) {
      spawnLightningArc(state, p.x, p.y, f.x, f.y, '#38f8ff');
      f.stunTimer = Math.max(f.stunTimer || 0, 2.0);
      f.shrinkScale = Math.max(BALANCE.MIN_SHRINK_SCALE, (f.shrinkScale ?? 1.0) - 0.20);
    }
  }
  SFX.playLightning();
}
