/**
 * P2 局外永久养成弹窗：深海基因实验室
 */
import { META_UPGRADES } from '../config/balance.js';
import { SAVE, getMetaUpgradeCost, buyMetaUpgrade } from '../core/save.js';
import { SFX } from '../audio/sound.js';

export function createMetaModalController(onMetaChanged) {
  const modal = document.getElementById('meta-modal');
  const listEl = document.getElementById('meta-list');
  const crystalEl = document.getElementById('meta-crystal-count');
  const btnClose = document.getElementById('btn-close-meta');

  function render() {
    if (crystalEl) crystalEl.textContent = String(SAVE.crystals || 0);
    if (!listEl) return;
    listEl.innerHTML = '';

    for (const u of META_UPGRADES) {
      const lv = SAVE.meta[u.id] || 0;
      const isMax = lv >= u.maxLv;
      const cost = getMetaUpgradeCost(u.id);
      const canBuy = !isMax && SAVE.crystals >= cost;

      const row = document.createElement('div');
      row.className = 'meta-row';
      row.innerHTML = `
        <div class="meta-info">
          <div class="meta-title">${u.icon} ${u.name} <span class="meta-lv">Lv.${lv}/${u.maxLv}</span></div>
          <div class="meta-desc">${u.desc}</div>
          <div class="meta-effect">${lv > 0 ? u.effectText(lv) : '尚未强化'}</div>
        </div>
        <button type="button" class="meta-buy-btn ${canBuy ? 'can-buy' : ''}" ${canBuy ? '' : 'disabled'}>
          ${isMax ? '已满级' : `💎 ${cost}`}
        </button>
      `;

      const btn = row.querySelector('.meta-buy-btn');
      btn.addEventListener('click', () => {
        if (buyMetaUpgrade(u.id)) {
          SFX.playEvolve(false);
          render();
          if (onMetaChanged) onMetaChanged();
        }
      });
      listEl.appendChild(row);
    }
  }

  btnClose?.addEventListener('click', () => {
    SFX.playClick();
    modal.classList.remove('open');
  });

  return {
    open() {
      render();
      modal.classList.add('open');
    },
    close() {
      modal.classList.remove('open');
    },
  };
}
