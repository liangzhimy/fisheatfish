/**
 * 开发者快速调参/试玩面板（用于一键测试 6 流派、隐藏组合、4 海域深度、4 Boss 与 5 随机事件）
 */
import { BIOMES } from '../config/biomes.js';
import { ARCHETYPES, ARCHETYPE_IDS } from '../config/evolutions.js';
import { OCEAN_EVENTS } from '../config/events.js';
import { getExpForLevel } from '../core/state.js';
import { grantExp } from '../systems/combat.js';
import { spawnZoneBoss } from '../systems/boss.js';
import { triggerOceanEvent } from '../systems/events.js';

export function createDebugPanel(getState) {
  const panel = document.getElementById('debug-panel');
  const toggleBtn = document.getElementById('btn-debug-toggle');
  const body = document.getElementById('debug-body');
  if (!panel || !body) return;

  let open = false;
  function setOpen(next) {
    open = next;
    panel.classList.toggle('open', open);
  }

  toggleBtn?.addEventListener('click', () => setOpen(!open));
  window.addEventListener('keydown', (e) => {
    if (e.code === 'F9') setOpen(!open);
  });

  function addBtn(container, label, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dbg-btn';
    b.textContent = label;
    b.addEventListener('click', () => {
      const s = getState();
      if (s) onClick(s);
    });
    container.appendChild(b);
  }

  // 构建调试按钮组
  body.innerHTML = `
    <div class="dbg-group" id="dbg-core"><span>核心快捷</span></div>
    <div class="dbg-group" id="dbg-genes"><span>定向+3基因</span></div>
    <div class="dbg-group" id="dbg-biomes"><span>跳转深度海域</span></div>
    <div class="dbg-group" id="dbg-bosses"><span>召唤海域 Boss</span></div>
    <div class="dbg-group" id="dbg-events"><span>触发海洋事件</span></div>
  `;

  const gCore = body.querySelector('#dbg-core');
  addBtn(gCore, '+1 级进化', (s) => {
    const need = getExpForLevel(s.player.level + 1) - s.player.exp + 1;
    grantExp(s, Math.max(10, need), { flat: true });
  });
  addBtn(gCore, '无敌开关', (s) => {
    s.player.godMode = !s.player.godMode;
    alert(`无敌模式：${s.player.godMode ? '已开启' : '已关闭'}`);
  });
  addBtn(gCore, '满血+暴食', (s) => {
    s.player.hp = s.player.maxHp;
    s.player.frenzyTimer = s.player.frenzyMax;
  });

  const gGenes = body.querySelector('#dbg-genes');
  for (const id of ARCHETYPE_IDS) {
    addBtn(gGenes, `${ARCHETYPES[id].icon}+3`, (s) => {
      s.player.genes[id] = (s.player.genes[id] || 0) + 3;
    });
  }

  const gBiomes = body.querySelector('#dbg-biomes');
  for (const b of BIOMES) {
    addBtn(gBiomes, b.name, (s) => {
      s.player.y = b.minY + 480;
    });
  }

  const gBosses = body.querySelector('#dbg-bosses');
  for (const b of BIOMES) {
    addBtn(gBosses, b.name.slice(0, 2) + 'Boss', (s) => {
      s.activeBoss = null;
      delete s.defeatedBosses[b.bossId];
      spawnZoneBoss(s, b.bossId);
    });
  }

  const gEvents = body.querySelector('#dbg-events');
  for (const ev of OCEAN_EVENTS) {
    addBtn(gEvents, ev.icon + ev.name.slice(0, 2), (s) => {
      triggerOceanEvent(s, ev.id);
    });
  }

  return {
    close: () => setOpen(false),
  };
}
