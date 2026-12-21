/**
 * 竖屏局内 HUD 控制器：深度计、体型/经验、连吃暴食、6 基因计数、Boss 血条、事件倒计时与右侧深度标尺
 */
import { BALANCE } from '../config/balance.js';
import { getBiomeAtY, getDepthMeters } from '../config/biomes.js';
import { ARCHETYPES, ARCHETYPE_IDS } from '../config/evolutions.js';
import { getExpForLevel, clamp } from '../core/state.js';

export function createHudController() {
  const elDepth = document.getElementById('hud-depth');
  const elBiome = document.getElementById('hud-biome');
  const elLevel = document.getElementById('hud-level');
  const elExpFill = document.getElementById('hud-exp-fill');
  const elHp = document.getElementById('hud-hp');
  const elScore = document.getElementById('hud-score');
  const elTimer = document.getElementById('hud-timer');
  const elComboWrap = document.getElementById('hud-combo-wrap');
  const elComboText = document.getElementById('hud-combo-text');
  const elFrenzyFill = document.getElementById('hud-frenzy-fill');
  const elGeneBar = document.getElementById('hud-gene-bar');
  const elDepthPin = document.getElementById('depth-ruler-pin');
  const elBanner = document.getElementById('hud-banner');
  const elBannerTitle = document.getElementById('hud-banner-title');
  const elBannerSub = document.getElementById('hud-banner-sub');
  const elBossBar = document.getElementById('hud-boss-bar');
  const elBossName = document.getElementById('hud-boss-name');
  const elBossFill = document.getElementById('hud-boss-fill');
  const elEventPill = document.getElementById('hud-event-pill');
  const elBountyPill = document.getElementById('hud-bounty-pill');
  const elDashBtn = document.getElementById('btn-dash');
  const elDashFill = document.getElementById('btn-dash-cd');

  // 初始化底部 6 基因徽章
  const geneCells = {};
  if (elGeneBar) {
    elGeneBar.innerHTML = '';
    for (const id of ARCHETYPE_IDS) {
      const arch = ARCHETYPES[id];
      const cell = document.createElement('div');
      cell.className = 'gene-chip';
      cell.style.setProperty('--gene-color', arch.color);
      cell.innerHTML = `<span class="gene-icon">${arch.icon}</span><span class="gene-val">0</span>`;
      elGeneBar.appendChild(cell);
      geneCells[id] = {
        el: cell,
        val: cell.querySelector('.gene-val'),
      };
    }
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function update(state) {
    if (!state) return;
    const p = state.player;
    const depth = getDepthMeters(p.y);
    const biome = getBiomeAtY(p.y);

    if (elDepth) elDepth.textContent = `${depth}m`;
    if (elBiome) {
      elBiome.textContent = biome.name;
      elBiome.style.color = biome.accentColor;
    }

    if (elLevel) elLevel.textContent = `Lv.${p.level}`;
    if (elExpFill) {
      const curBase = getExpForLevel(p.level);
      const nextReq = getExpForLevel(p.level + 1);
      const ratio = clamp((p.exp - curBase) / Math.max(1, nextReq - curBase), 0, 1);
      elExpFill.style.width = `${(ratio * 100).toFixed(1)}%`;
    }

    if (elHp) {
      let hearts = '';
      for (let i = 0; i < p.maxHp; i++) {
        hearts += i < p.hp ? '❤️' : '🖤';
      }
      if (p.shieldReady) hearts += ' 🛡️';
      elHp.textContent = hearts;
    }

    if (elScore) elScore.textContent = state.score.toLocaleString();
    if (elTimer) elTimer.textContent = formatTime(state.elapsed);

    // 暴食 / 连吃槽
    if (elComboWrap) {
      const showCombo = state.combo >= 2 || p.frenzyTimer > 0;
      elComboWrap.classList.toggle('visible', showCombo);
      if (p.frenzyTimer > 0) {
        const feastLv = p.abilities?.endless_feast || 0;
        const maxDur = p.frenzyMax + feastLv * 1.2 + BALANCE.FRENZY_MAX_BONUS;
        elComboWrap.classList.add('frenzy');
        elComboText.textContent = `🔥 暴食狂潮 ${p.frenzyTimer.toFixed(1)}s`;
        elFrenzyFill.style.width = `${clamp((p.frenzyTimer / Math.max(1, maxDur)) * 100, 0, 100)}%`;
      } else {
        elComboWrap.classList.remove('frenzy');
        elComboText.textContent = `${state.combo} 连吃 (${state.combo}/${BALANCE.FRENZY_COMBO_REQ})`;
        elFrenzyFill.style.width = `${clamp((state.combo / BALANCE.FRENZY_COMBO_REQ) * 100, 0, 100)}%`;
      }
    }

    // 底部 6 基因槽
    for (const id of ARCHETYPE_IDS) {
      const count = p.genes[id] || 0;
      const cell = geneCells[id];
      if (!cell) continue;
      cell.val.textContent = String(count);
      cell.el.classList.toggle('active', count > 0);
    }

    // 右侧纵向深度标尺指针
    if (elDepthPin) {
      const pct = clamp(p.y / BALANCE.WORLD_H, 0.01, 0.99) * 100;
      elDepthPin.style.top = `${pct.toFixed(1)}%`;
    }

    // 中央全局提示横幅
    if (elBanner) {
      if (state.banner) {
        elBanner.classList.add('visible');
        elBannerTitle.textContent = state.banner.title;
        elBannerTitle.style.color = state.banner.color;
        elBannerSub.textContent = state.banner.subtitle || '';
      } else {
        elBanner.classList.remove('visible');
      }
    }

    // Boss 血条
    if (elBossBar) {
      if (state.activeBoss) {
        const b = state.activeBoss;
        elBossBar.classList.add('visible');
        elBossName.textContent = `👑 ${b.name} ${b.state === 'vulnerable' ? '· 弱点暴露!' : ''}`;
        elBossFill.style.width = `${clamp((b.hp / b.maxHp) * 100, 0, 100)}%`;
        elBossFill.classList.toggle('vulnerable', b.state === 'vulnerable');
      } else {
        elBossBar.classList.remove('visible');
      }
    }

    // 随机海洋事件胶囊
    if (elEventPill) {
      if (state.activeEvent) {
        elEventPill.classList.add('visible');
        elEventPill.textContent = `${state.activeEvent.icon} ${state.activeEvent.name} ${Math.ceil(state.activeEvent.timeLeft)}s`;
        elEventPill.style.borderColor = state.activeEvent.bannerColor;
      } else {
        elEventPill.classList.remove('visible');
      }
    }

    // 局内动态小悬赏胶囊
    if (elBountyPill) {
      if (state.bounty && !state.activeBoss) {
        elBountyPill.classList.add('visible');
        elBountyPill.textContent = `🎯 悬赏：${state.bounty.label} (${state.bounty.progress}/${state.bounty.target})`;
      } else {
        elBountyPill.classList.remove('visible');
      }
    }

    // 冲刺按钮冷却环
    if (elDashBtn && elDashFill) {
      const ready = p.dashCd <= 0;
      elDashBtn.classList.toggle('ready', ready);
      const maxCd = Math.max(0.2, p.dashMaxCd || BALANCE.DASH_COOLDOWN);
      const pct = ready ? 0 : clamp((p.dashCd / maxCd) * 100, 0, 100);
      elDashFill.style.height = `${pct.toFixed(0)}%`;
    }
  }

  return { update };
}
