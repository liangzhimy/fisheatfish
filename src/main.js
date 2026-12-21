/**
 * 《深海异变》主入口与核心游戏循环
 */
import { ARCHETYPES, COMBO_MAP } from './config/evolutions.js';
import { SAVE, persistSave, triggerHaptic } from './core/save.js';
import { createGameState, getDominantArchetype } from './core/state.js';
import { getCameraScale, updateCamera } from './core/camera.js';
import { createInputController } from './core/input.js';
import { buildVerticalWorld } from './systems/world.js';
import { triggerPlayerDash, updatePlayerMovement } from './systems/movement.js';
import { populateInitialEcosystem, updateSpawnDirector, updateFishesAndCollisions } from './systems/ai.js';
import { updateAbilities } from './systems/abilities.js';
import { applyEvolutionChoice } from './systems/evolution.js';
import { updateBossSystem } from './systems/boss.js';
import { updateOceanEvents } from './systems/events.js';
import { updateOceanElements } from './systems/oceanElements.js';
import { updateEffects, showBanner } from './systems/effects.js';
import { renderGameWorld } from './render/worldRenderer.js';
import { createHudController } from './ui/hud.js';
import { createEvoModalController } from './ui/evoModal.js';
import { createCodexModalController } from './ui/codexModal.js';
import { createMetaModalController } from './ui/metaModal.js';
import { createDebugPanel } from './ui/debugPanel.js';
import { SFX } from './audio/sound.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

let viewW = window.innerWidth;
let viewH = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 2);

let appState = 'title'; // title | playing | evo | paused | result
let G = null;
let wakeLock = null;

// 用于标题界面的深海动态背景演示状态
const titleSeed = 20261220;
const titleWorld = buildVerticalWorld(titleSeed);
const titlePreviewState = createGameState(titleWorld, titleSeed);
populateInitialEcosystem(titlePreviewState);

function resizeCanvas() {
  const vv = window.visualViewport;
  viewW = Math.max(1, Math.round(vv ? vv.width : window.innerWidth));
  viewH = Math.max(1, Math.round(vv ? vv.height : window.innerHeight));
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(viewW * dpr);
  canvas.height = Math.floor(viewH * dpr);
  canvas.style.width = `${viewW}px`;
  canvas.style.height = `${viewH}px`;
}

window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 150));
if (window.visualViewport) window.visualViewport.addEventListener('resize', resizeCanvas);
resizeCanvas();

async function requestWakeLock() {
  if (!('wakeLock' in navigator) || document.hidden || wakeLock) return;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', () => { wakeLock = null; });
  } catch {
    // 忽略
  }
}
function releaseWakeLock() {
  if (!wakeLock) return;
  try { wakeLock.release(); } catch {}
  wakeLock = null;
}

// === UI 控制器初始化 ===
const hud = createHudController();
const codexModal = createCodexModalController();
const metaModal = createMetaModalController(() => updateTitleStats());

const evoModal = createEvoModalController((choice) => {
  if (!G) return;
  applyEvolutionChoice(G, choice);
  if (G.pendingLevelUps > 0) {
    G.pendingLevelUps -= 1;
    evoModal.open(G);
  } else {
    appState = 'playing';
    requestWakeLock();
  }
});

const input = createInputController(canvas, () => {
  if (appState === 'playing' && G) {
    triggerPlayerDash(G);
  }
});

const debugPanel = createDebugPanel(() => G);

// === DOM 元素引用 ===
const titleScreen = document.getElementById('title-screen');
const hudRoot = document.getElementById('hud-root');
const pauseModal = document.getElementById('pause-modal');
const resultModal = document.getElementById('result-modal');

function updateTitleStats() {
  const bestScoreEl = document.getElementById('title-best-score');
  const bestDepthEl = document.getElementById('title-best-depth');
  const crystalEl = document.getElementById('title-crystals');
  if (bestScoreEl) bestScoreEl.textContent = (SAVE.bestScore || 0).toLocaleString();
  if (bestDepthEl) bestDepthEl.textContent = `${SAVE.bestDepth || 0}m`;
  if (crystalEl) crystalEl.textContent = String(SAVE.crystals || 0);
}

function syncSettingsButtons() {
  const btnSound = document.getElementById('btn-toggle-sound');
  const btnControl = document.getElementById('btn-toggle-control');
  const btnShake = document.getElementById('btn-toggle-shake');
  if (btnSound) btnSound.textContent = SAVE.settings.sound ? '🔊 音效：开' : '🔇 音效：关';
  if (btnControl) {
    btnControl.textContent =
      SAVE.settings.controlMode === 'follow' ? '👆 操控：单指跟随' : '🕹️ 操控：虚拟摇杆';
  }
  if (btnShake) btnShake.textContent = SAVE.settings.shake ? '📳 震屏：开' : '📳 震屏：关';
}

function startNewRun() {
  SFX.ensure();
  SFX.playClick();
  input.reset();
  debugPanel?.close();

  const seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
  const world = buildVerticalWorld(seed);
  G = createGameState(world, seed);
  populateInitialEcosystem(G);
  showBanner(G, '🌊 潜入阳光浅海', '吞噬荧光鱼快速成长 · 吃特殊生物获取进化基因！', '#38bdf8', 3.0);

  titleScreen.classList.remove('open');
  pauseModal.classList.remove('open');
  resultModal.classList.remove('open');
  evoModal.close();
  hudRoot.classList.add('open');

  appState = 'playing';
  requestWakeLock();
  hud.update(G);
}

function finishRun() {
  if (!G || G.runEnded) return;
  G.runEnded = true;
  appState = 'result';
  input.reset();
  releaseWakeLock();

  const p = G.player;
  // 结晶结算采用平方根收敛模型，避免高分局一次毕业：前期轻松拿 20~35💎 买首批强化，全通关约 180~250💎
  const scoreCrystals = Math.floor(Math.sqrt(Math.max(0, G.score)) * 0.35);
  const depthCrystals = Math.floor(G.maxDepth / 200);
  const victoryBonus = G.victory ? 35 : 0;
  const totalCrystals = Math.max(8, scoreCrystals + depthCrystals + victoryBonus + G.crystalsEarned);

  SAVE.crystals = (SAVE.crystals || 0) + totalCrystals;
  SAVE.totalRuns = (SAVE.totalRuns || 0) + 1;
  SAVE.totalEaten = (SAVE.totalEaten || 0) + G.eatenCount;
  if (G.score > SAVE.bestScore) SAVE.bestScore = G.score;
  if (G.maxDepth > SAVE.bestDepth) SAVE.bestDepth = G.maxDepth;
  if (p.level > SAVE.bestLevel) SAVE.bestLevel = p.level;
  persistSave();
  updateTitleStats();

  // 填充结算面板
  const dom = getDominantArchetype(p);
  const formText = dom ? `${ARCHETYPES[dom].icon} ${ARCHETYPES[dom].formName}` : '🐟 初始异变体';
  const combosUnlocked = Object.keys(p.combos)
    .map((id) => `${COMBO_MAP[id].icon}${COMBO_MAP[id].name}`)
    .join(' · ');

  document.getElementById('result-title').textContent = G.victory
    ? '👑 终极异变 · 制霸深渊！'
    : '💀 深海异变中止';
  document.getElementById('result-subtitle').textContent = G.victory
    ? '你成功吞噬无光深渊巨妖，登顶深海食物链之巅！'
    : G.deathReason || '深海危机四伏，进化后再来复仇！';
  document.getElementById('res-score').textContent = G.score.toLocaleString();
  document.getElementById('res-depth').textContent = `${G.maxDepth}m`;
  document.getElementById('res-level').textContent = `Lv.${p.level}`;
  document.getElementById('res-form').textContent = formText;
  document.getElementById('res-revenge').textContent = `${G.revengeKills} 次`;
  document.getElementById('res-crystals').textContent = `+${totalCrystals} 💎`;

  const comboRow = document.getElementById('res-combos');
  if (comboRow) {
    comboRow.textContent = combosUnlocked ? `觉醒隐藏组合：${combosUnlocked}` : '提示：同时构筑两种互补流派可触发隐藏组合进化！';
  }

  resultModal.classList.add('open');
  triggerHaptic(G.victory ? [30, 30, 50] : [50, 40]);
}

function returnToTitle() {
  SFX.playClick();
  appState = 'title';
  G = null;
  input.reset();
  debugPanel?.close();
  releaseWakeLock();
  hudRoot.classList.remove('open');
  pauseModal.classList.remove('open');
  resultModal.classList.remove('open');
  evoModal.close();
  titleScreen.classList.add('open');
  updateTitleStats();
}

function togglePause() {
  if (appState === 'playing') {
    SFX.playClick();
    appState = 'paused';
    input.reset();
    releaseWakeLock();
    pauseModal.classList.add('open');
  } else if (appState === 'paused') {
    SFX.playClick();
    pauseModal.classList.remove('open');
    appState = 'playing';
    requestWakeLock();
  }
}

// === 按钮事件绑定 ===
document.getElementById('btn-start-game')?.addEventListener('click', startNewRun);
document.getElementById('btn-open-codex')?.addEventListener('click', () => {
  SFX.playClick();
  codexModal.open();
});
document.getElementById('btn-open-meta')?.addEventListener('click', () => {
  SFX.playClick();
  metaModal.open();
});
document.getElementById('btn-pause')?.addEventListener('click', togglePause);
document.getElementById('btn-resume')?.addEventListener('click', togglePause);
document.getElementById('btn-pause-restart')?.addEventListener('click', startNewRun);
document.getElementById('btn-pause-title')?.addEventListener('click', returnToTitle);
document.getElementById('btn-result-retry')?.addEventListener('click', startNewRun);
document.getElementById('btn-result-meta')?.addEventListener('click', () => {
  SFX.playClick();
  metaModal.open();
});
document.getElementById('btn-result-title')?.addEventListener('click', returnToTitle);

document.getElementById('btn-dash')?.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  if (appState === 'playing' && G) triggerPlayerDash(G);
});

document.getElementById('btn-toggle-sound')?.addEventListener('click', () => {
  SAVE.settings.sound = !SAVE.settings.sound;
  SFX.setEnabled(SAVE.settings.sound);
  persistSave();
  syncSettingsButtons();
  SFX.playClick();
});
document.getElementById('btn-toggle-control')?.addEventListener('click', () => {
  SAVE.settings.controlMode = SAVE.settings.controlMode === 'follow' ? 'joystick' : 'follow';
  persistSave();
  syncSettingsButtons();
  SFX.playClick();
});
document.getElementById('btn-toggle-shake')?.addEventListener('click', () => {
  SAVE.settings.shake = !SAVE.settings.shake;
  persistSave();
  syncSettingsButtons();
  SFX.playClick();
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (appState === 'playing' || appState === 'paused') togglePause();
  }
});

// 暴露只读测试接口便于自动化验证
window.__GAME_DEBUG__ = {
  getState: () => G,
  getAppState: () => appState,
  startNewRun,
};

// === 主渲染与物理更新循环 ===
let lastTs = performance.now();

function frame(ts) {
  const rawDt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;
  const timeSec = ts * 0.001;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (appState === 'title') {
    // 标题背景缓慢下潜漫游预览
    const tp = titlePreviewState.player;
    tp.swimPhase += rawDt * 6;
    tp.x = 1200 + Math.sin(timeSec * 0.45) * 180;
    tp.y = 460 + Math.sin(timeSec * 0.25) * 110;
    tp.angle = Math.cos(timeSec * 0.45) * 0.35;
    titlePreviewState.cam.x = tp.x;
    titlePreviewState.cam.y = tp.y + 40;
    titlePreviewState.cam.w = 430;
    renderGameWorld(ctx, titlePreviewState, viewW, viewH, timeSec, null);
  } else if (G) {
    if (appState === 'playing') {
      if (G.deathFreezeTimer > 0) {
        G.deathFreezeTimer -= rawDt;
        updateEffects(G, rawDt * 0.35);
        if (G.deathFreezeTimer <= 0) {
          finishRun();
        }
      } else if (G.hitstop > 0) {
        G.hitstop = Math.max(0, G.hitstop - rawDt);
        updateEffects(G, rawDt * 0.25);
      } else {
        G.elapsed += rawDt;
        const moveVec = input.getMoveVector(G, viewW, viewH);
        const scale = getCameraScale(G.cam.w, viewW, viewH);

        updatePlayerMovement(G, rawDt, moveVec);
        updateSpawnDirector(G, rawDt, viewW, viewH, scale);
        updateFishesAndCollisions(G, rawDt);
        updateAbilities(G, rawDt);
        updateBossSystem(G, rawDt);
        updateOceanEvents(G, rawDt);
        updateOceanElements(G, rawDt);
        updateEffects(G, rawDt);
        updateCamera(G, rawDt, viewW, viewH);

        // 触发三选一进化弹窗
        if (G.pendingLevelUps > 0 && G.deathFreezeTimer <= 0) {
          G.pendingLevelUps -= 1;
          appState = 'evo';
          input.reset();
          releaseWakeLock();
          evoModal.open(G);
        }
      }
      hud.update(G);
    }

    renderGameWorld(
      ctx,
      G,
      viewW,
      viewH,
      timeSec,
      appState === 'playing' ? input.pointer : null
    );
  }

  requestAnimationFrame(frame);
}

// 初始化标题数据与设置文案
updateTitleStats();
syncSettingsButtons();
requestAnimationFrame(frame);

// 注册离线 PWA Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
