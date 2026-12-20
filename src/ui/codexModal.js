/**
 * 生物图鉴 & 进化流派/隐藏组合图鉴弹窗
 */
import { SPECIES, NORMAL_SPECIES_IDS, GENE_SPECIES_IDS, BOSS_SPECIES_IDS } from '../config/species.js';
import { ARCHETYPES, ARCHETYPE_IDS, HIDDEN_COMBOS } from '../config/evolutions.js';
import { SAVE } from '../core/save.js';
import { SFX } from '../audio/sound.js';

export function createCodexModalController() {
  const modal = document.getElementById('codex-modal');
  const content = document.getElementById('codex-content');
  const tabSpecies = document.getElementById('codex-tab-species');
  const tabEvolutions = document.getElementById('codex-tab-evolutions');
  const btnClose = document.getElementById('btn-close-codex');

  let activeTab = 'species';

  function renderSpeciesTab() {
    const groups = [
      { title: '🧬 特殊基因生物（吃什么，变什么）', ids: GENE_SPECIES_IDS },
      { title: '🐟 海洋普通物种（12种）', ids: NORMAL_SPECIES_IDS },
      { title: '👑 四大海域霸主 Boss', ids: BOSS_SPECIES_IDS },
    ];

    let html = '';
    for (const g of groups) {
      html += `<div class="codex-section-title">${g.title}</div><div class="codex-grid">`;
      for (const id of g.ids) {
        const sp = SPECIES[id];
        const isBoss = sp.category === 'boss';
        const rec = isBoss ? SAVE.codex.bosses[id] : SAVE.codex.species[id];
        const unlocked = isBoss ? rec?.defeated : rec?.eaten;
        const seen = rec?.seen || unlocked;
        const accent = sp.gene ? ARCHETYPES[sp.gene].color : sp.glowColor;
        html += `
          <div class="codex-item ${unlocked ? 'unlocked' : seen ? 'seen' : 'locked'}" style="--accent:${accent}">
            <div class="codex-item-top">
              <span class="codex-dot" style="background:${accent}"></span>
              <span class="codex-name">${seen ? sp.name : '??? 未知生物'}</span>
              <span class="codex-status">${unlocked ? (isBoss ? '已击杀' : '已吞噬') : seen ? '已遭遇' : '未发现'}</span>
            </div>
            <div class="codex-desc">${seen ? sp.desc : '探索更深海域解锁该物种信息'}</div>
          </div>
        `;
      }
      html += `</div>`;
    }
    content.innerHTML = html;
  }

  function renderEvolutionsTab() {
    let html = `<div class="codex-section-title">🧬 六大进化流派</div><div class="codex-grid">`;
    for (const id of ARCHETYPE_IDS) {
      const a = ARCHETYPES[id];
      const rec = SAVE.codex.archetypes[id];
      html += `
        <div class="codex-item ${rec?.unlocked ? 'unlocked' : 'seen'}" style="--accent:${a.color}">
          <div class="codex-item-top">
            <span>${a.icon}</span>
            <span class="codex-name">${a.name} · ${a.formName}</span>
            <span class="codex-status">${rec?.unlocked ? '已觉醒' : '待解锁'}</span>
          </div>
          <div class="codex-desc">基因来源：${a.sourceName}（${a.geneName}） · ${a.tagline}</div>
        </div>
      `;
    }
    html += `</div><div class="codex-section-title">🌟 六大隐藏组合进化</div><div class="codex-grid">`;
    for (const c of HIDDEN_COMBOS) {
      const unlocked = Boolean(SAVE.codex.combos[c.id]);
      const recipe = `${ARCHETYPES[c.pair[0]].name} + ${ARCHETYPES[c.pair[1]].name}`;
      html += `
        <div class="codex-item ${unlocked ? 'unlocked mythic' : 'locked'}" style="--accent:${c.color}">
          <div class="codex-item-top">
            <span>${unlocked ? c.icon : '❓'}</span>
            <span class="codex-name">${unlocked ? c.name : '??? 隐藏形态'}</span>
            <span class="codex-status">${unlocked ? '已合成' : recipe}</span>
          </div>
          <div class="codex-desc">${unlocked ? c.desc : `同时构筑【${recipe}】并在升级时触发觉醒`}</div>
        </div>
      `;
    }
    html += `</div>`;
    content.innerHTML = html;
  }

  function render() {
    tabSpecies?.classList.toggle('active', activeTab === 'species');
    tabEvolutions?.classList.toggle('active', activeTab === 'evolutions');
    if (activeTab === 'species') renderSpeciesTab();
    else renderEvolutionsTab();
  }

  tabSpecies?.addEventListener('click', () => {
    SFX.playClick();
    activeTab = 'species';
    render();
  });
  tabEvolutions?.addEventListener('click', () => {
    SFX.playClick();
    activeTab = 'evolutions';
    render();
  });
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
