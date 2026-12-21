/**
 * 活体海洋交互系统：
 * 珍珠蚌 / 沉船宝箱 / 远古基因胶囊 / 3 种漂浮增益球（磁吸/疾流/暴食）/ 气泡加速流 / 深渊热泉 / 局内动态小悬赏
 * 奖励经验统一按当前等级阶梯比例（getLevelExpStep）动态缩放，确保浅海不跳级、深渊仍有高价值！
 */
import { BALANCE } from '../config/balance.js';
import { ARCHETYPE_IDS } from '../config/evolutions.js';
import { clamp, distSq, lenToPx, getLevelExpStep, getAbilityLevel } from '../core/state.js';
import { triggerHaptic } from '../core/save.js';
import { getPlayableBoundsAtY } from './world.js';
import { grantExp } from './combat.js';
import {
  addFloatText,
  showBanner,
  spawnBurst,
  spawnGeneOrb,
  spawnShockwave,
} from './effects.js';
import { SFX } from '../audio/sound.js';

const PICKUP_DEFS = {
  magnet: { label: '🧲 漩涡磁吸', color: '#38f8ff', icon: '🧲' },
  surge: { label: '⚡ 洋流疾速', color: '#4ade80', icon: '⚡' },
  frenzy: { label: '🔥 瞬发暴食', color: '#fde047', icon: '🔥' },
};

const BOUNTY_TEMPLATES = [
  { kind: 'eat_any', label: '吞噬 10 条海洋鱼', target: 10, expPct: 0.12, crystals: 4, score: 240 },
  { kind: 'eat_gene', label: '吞噬 2 只基因生物', target: 2, expPct: 0.15, crystals: 6, score: 340 },
  { kind: 'combo', label: '达成 1 次暴食狂潮', target: 1, expPct: 0.14, crystals: 5, score: 300 },
  { kind: 'revenge', label: '反杀 1 只曾经的天敌', target: 1, expPct: 0.18, crystals: 8, score: 440 },
  { kind: 'treasure', label: '开启 1 个珍珠蚌或海宝', target: 1, expPct: 0.12, crystals: 5, score: 280 },
];

export function advanceBounty(state, kind, amount = 1) {
  const b = state.bounty;
  if (!b || b.kind !== kind) return;
  b.progress += amount;
  if (b.progress >= b.target) {
    const expReward = Math.round(getLevelExpStep(state.player.level) * b.expPct);
    state.score += b.score;
    state.crystalsEarned += b.crystals;
    grantExp(state, expReward, { flat: true });
    addFloatText(state, state.player.x, state.player.y - 52, `🎯 悬赏完成！+${b.crystals}💎`, '#4ade80', 22);
    showBanner(state, '🎯 悬赏达成！', `${b.label} · 奖励 +${b.crystals} 结晶 & +${expReward} 经验`, '#4ade80', 2.4);
    spawnBurst(state, state.player.x, state.player.y, '#4ade80', 18, 200, 5);
    SFX.playEvolve(false);
    triggerHaptic([18, 22, 30]);
    state.bounty = null;
    state.bountyCooldown = 28;
  }
}

export function spawnOceanPickupNearPlayer(state) {
  const p = state.player;
  const kinds = ['magnet', 'surge', 'frenzy'];
  const kind = kinds[Math.floor(state.rng() * kinds.length)];
  const sy = clamp(p.y + (state.rng() - 0.3) * 520, BALANCE.SURFACE_Y + 110, BALANCE.WORLD_H - 180);
  const bounds = getPlayableBoundsAtY(state.world, sy);
  const sx = clamp(p.x + (state.rng() - 0.5) * 620, bounds.minX + 90, bounds.maxX - 90);
  state.pickups.push({
    kind,
    x: sx,
    y: sy,
    life: 24,
    anim: state.rng() * 6,
  });
}

export function updateOceanElements(state, dt) {
  const p = state.player;
  const pR = lenToPx(p.len) * 0.38;

  if (p.magnetTimer > 0) p.magnetTimer = Math.max(0, p.magnetTimer - dt);
  if (p.surgeTimer > 0) p.surgeTimer = Math.max(0, p.surgeTimer - dt);

  // 1. 局内小悬赏调度
  if (!state.bounty) {
    state.bountyCooldown -= dt;
    if (state.bountyCooldown <= 0) {
      const tpl = BOUNTY_TEMPLATES[Math.floor(state.rng() * BOUNTY_TEMPLATES.length)];
      state.bounty = { ...tpl, progress: 0 };
    }
  }

  // 2. 漂浮能量球刷新与拾取（节奏拉宽，拾取更具惊喜感）
  state.pickupSpawnTimer -= dt;
  if (state.pickupSpawnTimer <= 0 && state.pickups.length < 2) {
    spawnOceanPickupNearPlayer(state);
    state.pickupSpawnTimer = 26 + state.rng() * 12;
  }

  for (let i = state.pickups.length - 1; i >= 0; i--) {
    const pk = state.pickups[i];
    pk.life -= dt;
    pk.anim += dt;
    if (pk.life <= 0) {
      state.pickups.splice(i, 1);
      continue;
    }
    if (distSq(p.x, p.y, pk.x, pk.y) < (pR + 34) ** 2) {
      const def = PICKUP_DEFS[pk.kind];
      if (pk.kind === 'magnet') {
        p.magnetTimer = 6.5;
      } else if (pk.kind === 'surge') {
        p.surgeTimer = 5.5;
        p.dashCd = 0;
      } else if (pk.kind === 'frenzy') {
        const feastLv = getAbilityLevel(p, 'endless_feast');
        p.frenzyTimer = Math.max(p.frenzyTimer, p.frenzyMax + feastLv * 1.2);
        p.frenzyCooldown = 0;
        p.frenzyBonusUsed = 0;
        p.dashCd = 0;
        advanceBounty(state, 'combo', 1);
      }
      addFloatText(state, pk.x, pk.y - 26, `${def.label}！`, def.color, 22);
      spawnShockwave(state, pk.x, pk.y, 165, def.color, 4);
      spawnBurst(state, pk.x, pk.y, def.color, 16, 190, 5);
      SFX.playFrenzy();
      triggerHaptic([16, 20]);
      state.pickups.splice(i, 1);
    }
  }

  // 3. 深海珍珠蚌
  for (const clam of state.world.clams) {
    clam.anim += dt;
    if (clam.cooldown > 0) {
      clam.cooldown = Math.max(0, clam.cooldown - dt);
      continue;
    }
    if (distSq(p.x, p.y, clam.x, clam.y) < (pR + 48) ** 2) {
      clam.cooldown = 52;
      advanceBounty(state, 'treasure', 1);
      spawnBurst(state, clam.x, clam.y - 16, '#fde047', 20, 190, 5);
      spawnShockwave(state, clam.x, clam.y, 150, '#fde047', 4);
      SFX.playGeneAbsorb();
      triggerHaptic([16, 20, 26]);
      if (p.hp < p.maxHp) {
        p.hp += 1;
        state.score += 140;
        addFloatText(state, clam.x, clam.y - 36, '🦪 珍珠回血 +1 ❤️', '#fb7185', 22);
      } else {
        const expVal = Math.round(getLevelExpStep(p.level) * 0.12);
        grantExp(state, expVal, { flat: true });
        p.surgeTimer = Math.max(p.surgeTimer, 4.5);
        state.crystalsEarned += 3;
        state.score += 180;
        addFloatText(state, clam.x, clam.y - 36, `🦪 璀璨珍珠 +${expVal} EXP!`, '#fde047', 22);
      }
    }
  }

  // 4. 沉船宝箱
  for (const ch of state.world.chests) {
    ch.anim += dt;
    if (ch.opened) {
      ch.respawnTimer -= dt;
      if (ch.respawnTimer <= 0) ch.opened = false;
      continue;
    }
    if (distSq(p.x, p.y, ch.x, ch.y) < (pR + 54) ** 2) {
      ch.opened = true;
      ch.respawnTimer = 80;
      advanceBounty(state, 'treasure', 1);
      const expVal = Math.round(getLevelExpStep(p.level) * 0.18);
      state.crystalsEarned += 8;
      state.score += 420;
      grantExp(state, expVal, { flat: true });
      for (let g = 0; g < 2; g++) {
        const gid = ARCHETYPE_IDS[Math.floor(state.rng() * ARCHETYPE_IDS.length)];
        spawnGeneOrb(state, ch.x + (g - 0.5) * 40, ch.y - 18, gid, 1);
      }
      addFloatText(state, ch.x, ch.y - 44, '💰 沉船宝箱 +8💎 & 基因×2!', '#fde047', 23);
      spawnShockwave(state, ch.x, ch.y, 210, '#fde047', 5);
      spawnBurst(state, ch.x, ch.y, '#fde047', 26, 230, 5);
      SFX.playEvolve(false);
      triggerHaptic([20, 25, 35]);
    }
  }

  // 5. 远古基因胶囊
  for (const cap of state.world.capsules) {
    cap.anim += dt;
    if (cap.opened) {
      cap.respawnTimer -= dt;
      if (cap.respawnTimer <= 0) cap.opened = false;
      continue;
    }
    if (distSq(p.x, p.y, cap.x, cap.y) < (pR + 50) ** 2) {
      cap.opened = true;
      cap.respawnTimer = 85;
      advanceBounty(state, 'treasure', 1);
      const expVal = Math.round(getLevelExpStep(p.level) * 0.14);
      state.crystalsEarned += 5;
      state.score += 320;
      grantExp(state, expVal, { flat: true });
      for (let g = 0; g < 3; g++) {
        const gid = ARCHETYPE_IDS[Math.floor(state.rng() * ARCHETYPE_IDS.length)];
        spawnGeneOrb(state, cap.x + (g - 1) * 32, cap.y - 14, gid, 1);
      }
      addFloatText(state, cap.x, cap.y - 44, '🧬 远古基因胶囊 · 基因爆发 ×3!', '#e879f9', 23);
      spawnShockwave(state, cap.x, cap.y, 210, '#e879f9', 5);
      spawnBurst(state, cap.x, cap.y, '#38f8ff', 24, 220, 5);
      SFX.playEvolve(true);
      triggerHaptic([18, 22, 34]);
    }
  }

  // 6. 气泡加速洋流
  for (const cur of state.world.currents) {
    cur.phase += dt * 3;
    if (
      Math.abs(p.x - cur.x) < cur.w * 0.52 &&
      Math.abs(p.y - cur.y) < cur.h * 0.52
    ) {
      p.vx += cur.dirX * 260 * dt;
      p.vy += cur.dirY * 320 * dt;
    }
  }

  // 7. 深渊火山热泉（间歇喷发击晕削弱大型敌人）
  for (const v of state.world.vents) {
    if (v.erupting) {
      v.eruptLeft -= dt;
      if (Math.random() < dt * 14) {
        spawnBurst(state, v.x + (Math.random() - 0.5) * 44, v.y - 40, '#38f8ff', 2, 160, 4);
      }
      for (const f of state.fishes) {
        if (f.dead || f.friendly) continue;
        if (Math.abs(f.x - v.x) < 75 && f.y < v.y + 30 && f.y > v.y - 290) {
          f.stunTimer = Math.max(f.stunTimer, 1.2);
          f.shrinkScale = Math.max(BALANCE.MIN_SHRINK_SCALE, f.shrinkScale - 0.14 * dt);
          f.vy -= 260 * dt;
        }
      }
      if (v.eruptLeft <= 0) {
        v.erupting = false;
        v.timer = 4.4 + state.rng() * 3.0;
      }
    } else {
      v.timer -= dt;
      if (v.timer <= 0) {
        v.erupting = true;
        v.eruptLeft = 2.6;
        spawnShockwave(state, v.x, v.y, 140, '#38f8ff', 4);
      }
    }
  }

  // 8. 手绘水花/漩涡短特效衰减
  for (let i = state.splashes.length - 1; i >= 0; i--) {
    state.splashes[i].life -= dt;
    if (state.splashes[i].life <= 0) state.splashes.splice(i, 1);
  }
}
