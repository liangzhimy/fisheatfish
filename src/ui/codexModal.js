/**
 * 38 种海洋生物手绘图鉴 & 6 大流派/隐藏组合图鉴弹窗
 */
import {
  SPECIES,
  NORMAL_SPECIES_IDS,
  GENE_SPECIES_IDS,
  WONDER_SPECIES_IDS,
  BOSS_SPECIES_IDS,
} from '../config/species.js';
import { ARCHETYPES, ARCHETYPE_IDS, HIDDEN_COMBOS } from '../config/evolutions.js';
import { SAVE } from '../core/save.js';
import { getSpeciesSpriteRef, HERO_ARCHETYPE_SPRITES, drawSpriteThumb } from '../render/sprites.js';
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
      { title: '🧬 基因与深海精英生物（12种）', ids: GENE_SPECIES_IDS },
      { title: '🐟 四大海域普通生态（20种）', ids: NORMAL_SPECIES_IDS },
      { title: '✨ 海洋奇遇与生态伙伴（2种）', ids: WONDER_SPECIES_IDS },
      { title: '👑 四大海域霸主 Boss（4只）', ids: BOSS_SPECIES_IDS },
    ];

    content.innerHTML = '';
    for (const g of groups) {
      const secTitle = document.createElement('div');
      secTitle.className = 'codex-section-title';
      secTitle.textContent = g.title;
      content.appendChild(secTitle);

      const grid = document.createElement('div');
      grid.className = 'codex-grid';

      for (const id of g.ids) {
        const sp = SPECIES[id];
        const isBoss = sp.category === 'boss';
        const rec = isBoss ? SAVE.codex.bosses[id] : SAVE.codex.species[id];
        const unlocked = isBoss ? rec?.defeated : rec?.eaten;
        const seen = rec?.seen || unlocked;
        const accent = sp.gene ? ARCHETYPES[sp.gene].color : sp.glowColor;

        const item = document.createElement('div');
        item.className = `codex-item ${unlocked ? 'unlocked' : seen ? 'seen' : 'locked'}`;
        item.style.setProperty('--accent', accent);
        item.innerHTML = `
          <div class="codex-row">
            <canvas class="codex-thumb ${seen ? '' : 'silhouette'}" width="86" height="58"></canvas>
            <div class="codex-body">
              <div class="codex-item-top">
                <span class="codex-name">${seen ? sp.name : '??? 未知深海生物'}</span>
                <span class="codex-status">${unlocked ? (isBoss ? '已击杀' : '已吞噬') : seen ? '已遭遇' : '未发现'}</span>
              </div>
              <div class="codex-desc">${seen ? sp.desc : '探索对应深度海域解锁该物种'}</div>
            </div>
          </div>
        `;
        const c = item.querySelector('.codex-thumb');
        drawSpriteThumb(c, getSpeciesSpriteRef(id));
        grid.appendChild(item);
      }
      content.appendChild(grid);
    }
  }

  function renderEvolutionsTab() {
    content.innerHTML = '';

    const t1 = document.createElement('div');
    t1.className = 'codex-section-title';
    t1.textContent = '🧬 六大进化流派形态';
    content.appendChild(t1);

    const grid1 = document.createElement('div');
    grid1.className = 'codex-grid';
    for (const id of ARCHETYPE_IDS) {
      const a = ARCHETYPES[id];
      const rec = SAVE.codex.archetypes[id];
      const item = document.createElement('div');
      item.className = `codex-item ${rec?.unlocked ? 'unlocked' : 'seen'}`;
      item.style.setProperty('--accent', a.color);
      item.innerHTML = `
        <div class="codex-row">
          <canvas class="codex-thumb" width="86" height="58"></canvas>
          <div class="codex-body">
            <div class="codex-item-top">
              <span class="codex-name">${a.icon} ${a.name} · ${a.formName}</span>
              <span class="codex-status">${rec?.unlocked ? '已觉醒' : '待解锁'}</span>
            </div>
            <div class="codex-desc">基因来源：${a.sourceName}（${a.geneName}） · ${a.tagline}</div>
          </div>
        </div>
      `;
      const c = item.querySelector('.codex-thumb');
      drawSpriteThumb(c, HERO_ARCHETYPE_SPRITES[id] || HERO_ARCHETYPE_SPRITES.base_high);
      grid1.appendChild(item);
    }
    content.appendChild(grid1);

    const t2 = document.createElement('div');
    t2.className = 'codex-section-title';
    t2.textContent = '🌟 六大隐藏组合进化';
    content.appendChild(t2);

    const grid2 = document.createElement('div');
    grid2.className = 'codex-grid';
    for (const c of HIDDEN_COMBOS) {
      const unlocked = Boolean(SAVE.codex.combos[c.id]);
      const recipe = `${ARCHETYPES[c.pair[0]].name} + ${ARCHETYPES[c.pair[1]].name}`;
      const item = document.createElement('div');
      item.className = `codex-item ${unlocked ? 'unlocked mythic' : 'locked'}`;
      item.style.setProperty('--accent', c.color);
      item.innerHTML = `
        <div class="codex-item-top">
          <span>${unlocked ? c.icon : '❓'}</span>
          <span class="codex-name">${unlocked ? c.name : '??? 隐藏形态'}</span>
          <span class="codex-status">${unlocked ? '已合成' : recipe}</span>
        </div>
        <div class="codex-desc">${unlocked ? c.desc : `同时构筑【${recipe}】并在升级时触发觉醒`}</div>
      `;
      grid2.appendChild(item);
    }
    content.appendChild(grid2);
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
