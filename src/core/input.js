/**
 * 统一输入层：竖屏单指滑动跟随（默认）+ 虚拟摇杆 + 键盘 + 双击/按钮冲刺
 */
import { SAVE } from './save.js';
import { clamp } from './state.js';
import { getCameraScale } from './camera.js';

export function createInputController(canvas, onDash) {
  const keys = {};
  const pointer = {
    active: false,
    pointerId: null,
    originX: 0,
    originY: 0,
    curX: 0,
    curY: 0,
    vecX: 0,
    vecY: 0,
    maxR: 62,
    lastTapTs: 0,
  };

  function handleKeyDown(e) {
    keys[e.code] = true;
    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      if (onDash) onDash();
    }
  }

  function handleKeyUp(e) {
    keys[e.code] = false;
  }

  function onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    const now = performance.now();
    // 双击屏幕快速触发冲刺（单手操作极度顺手）
    if (now - pointer.lastTapTs < 280) {
      if (onDash) onDash();
      pointer.lastTapTs = 0;
    } else {
      pointer.lastTapTs = now;
    }

    pointer.active = true;
    pointer.pointerId = e.pointerId;
    pointer.originX = e.clientX;
    pointer.originY = e.clientY;
    pointer.curX = e.clientX;
    pointer.curY = e.clientY;
    pointer.vecX = 0;
    pointer.vecY = 0;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // 忽略
    }
  }

  function onPointerMove(e) {
    if (!pointer.active || e.pointerId !== pointer.pointerId) return;
    pointer.curX = e.clientX;
    pointer.curY = e.clientY;
    const dx = pointer.curX - pointer.originX;
    const dy = pointer.curY - pointer.originY;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.01) {
      const clamped = Math.min(dist, pointer.maxR);
      pointer.vecX = (dx / dist) * (clamped / pointer.maxR);
      pointer.vecY = (dy / dist) * (clamped / pointer.maxR);
    } else {
      pointer.vecX = 0;
      pointer.vecY = 0;
    }
  }

  function onPointerUp(e) {
    if (e.pointerId !== pointer.pointerId) return;
    pointer.active = false;
    pointer.pointerId = null;
    pointer.vecX = 0;
    pointer.vecY = 0;
  }

  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);

  function reset() {
    pointer.active = false;
    pointer.pointerId = null;
    pointer.vecX = 0;
    pointer.vecY = 0;
    for (const k of Object.keys(keys)) keys[k] = false;
  }

  /**
   * 获取标准化方向向量 { ix, iy, throttle }
   */
  function getMoveVector(state, viewW, viewH) {
    let ix = 0;
    let iy = 0;
    let throttle = 0;

    if (keys.ArrowLeft || keys.KeyA) ix -= 1;
    if (keys.ArrowRight || keys.KeyD) ix += 1;
    if (keys.ArrowUp || keys.KeyW) iy -= 1;
    if (keys.ArrowDown || keys.KeyS) iy += 1;

    if (ix !== 0 || iy !== 0) {
      const m = Math.hypot(ix, iy);
      return { ix: ix / m, iy: iy / m, throttle: 1.0 };
    }

    if (pointer.active && state) {
      if (SAVE.settings.controlMode === 'follow') {
        const scale = getCameraScale(state.cam.w, viewW, viewH);
        const worldX = state.cam.x + (pointer.curX - viewW * 0.5) / scale;
        const worldY = state.cam.y + (pointer.curY - viewH * 0.5) / scale;
        const dx = worldX - state.player.x;
        const dy = worldY - state.player.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 14) {
          throttle = clamp((dist - 14) / 86, 0.18, 1.0);
          return { ix: dx / dist, iy: dy / dist, throttle };
        }
      } else {
        const m = Math.hypot(pointer.vecX, pointer.vecY);
        if (m > 0.08) {
          throttle = clamp((m - 0.08) / 0.72, 0.12, 1.0);
          return { ix: pointer.vecX / m, iy: pointer.vecY / m, throttle };
        }
      }
    }

    return { ix: 0, iy: 0, throttle: 0 };
  }

  return { pointer, keys, reset, getMoveVector };
}
