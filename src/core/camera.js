/**
 * 竖屏优先动态镜头缩放系统
 * 核心保证：无论主角从 Lv.1 成长到 Lv.12，其在屏幕上的视觉宽度稳定保持在屏宽的 18% ~ 32%。
 */
import { BALANCE } from '../config/balance.js';
import { clamp, lerp, lenToPx } from './state.js';

/**
 * 计算当前逻辑世界宽 -> 屏幕像素缩放比
 */
export function getCameraScale(camW, viewW, viewH) {
  // 竖屏手机以 viewW 为基准；桌面横屏限制等效宽度避免视野过宽变形
  const effectiveViewW = viewW > viewH * 0.9 ? Math.min(viewW, viewH * 0.72) : viewW;
  return effectiveViewW / Math.max(120, camW);
}

/**
 * 根据主角当前体型计算目标逻辑视野宽 camW
 * 目标：主角视觉长度占屏幕宽度 21%~28%（处于设计规范 18%~32% 黄金区间内）
 */
export function computeTargetCamW(player, hasBoss = false) {
  const playerPx = lenToPx(player.len);
  // 体型越大，屏幕占比从 22% 缓慢增长到 29%，既有明显变大爽感又不塞满屏幕
  const t = clamp((player.len - 1.0) / (BALANCE.MAX_PLAYER_LEN - 1.0), 0, 1);
  const desiredRatio = lerp(0.22, 0.29, t);
  let targetCamW = playerPx / desiredRatio;
  if (hasBoss) targetCamW *= 1.24;
  return targetCamW;
}

export function updateCamera(state, dt, viewW, viewH) {
  const p = state.player;
  const targetW = computeTargetCamW(p, Boolean(state.activeBoss));
  state.cam.w = lerp(state.cam.w, targetW, Math.min(1, dt * 2.8));

  const scale = getCameraScale(state.cam.w, viewW, viewH);
  const visW = viewW / scale;
  const visH = viewH / scale;

  // 视线前瞻：向下潜泳时多给 14% 下方视野，让玩家提前看清深处危险与基因猎物
  const speedMag = Math.hypot(p.vx, p.vy);
  const moveFactor = clamp(speedMag / 220, 0, 1);
  const targetLeadX = Math.cos(p.angle) * visW * 0.11 * moveFactor;
  const downwardBias = Math.sin(p.angle) > 0.15 ? visH * 0.14 : visH * 0.08;
  const targetLeadY = Math.sin(p.angle) * downwardBias * moveFactor + visH * 0.03;

  state.cam.leadX = lerp(state.cam.leadX, targetLeadX, Math.min(1, dt * 3.5));
  state.cam.leadY = lerp(state.cam.leadY, targetLeadY, Math.min(1, dt * 3.5));

  const halfVisW = visW * 0.5;
  const halfVisH = visH * 0.5;
  const minX = Math.min(BALANCE.WORLD_W * 0.5, halfVisW);
  const maxX = Math.max(BALANCE.WORLD_W * 0.5, BALANCE.WORLD_W - halfVisW);
  const minY = Math.min(BALANCE.WORLD_H * 0.5, halfVisH);
  const maxY = Math.max(BALANCE.WORLD_H * 0.5, BALANCE.WORLD_H - halfVisH);

  const desiredX = clamp(p.x + state.cam.leadX, minX, maxX);
  const desiredY = clamp(p.y + state.cam.leadY, minY, maxY);

  state.cam.x = lerp(state.cam.x, desiredX, Math.min(1, dt * 6.8));
  state.cam.y = lerp(state.cam.y, desiredY, Math.min(1, dt * 6.8));

  if (state.cam.shake > 0) {
    state.cam.shake = Math.max(0, state.cam.shake - dt * 36);
  }
}

export function addScreenShake(state, intensity, axis = 'both', enabled = true) {
  if (!enabled) return;
  if (intensity >= state.cam.shake) {
    state.cam.shake = intensity;
    state.cam.shakeAxis = axis;
  }
}
