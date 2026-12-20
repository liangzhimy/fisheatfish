/**
 * 竖屏随机三选一进化弹窗：支持基因共鸣高亮、隐藏组合金色传说卡与突变重塑刷新
 */
import { ARCHETYPES } from '../config/evolutions.js';
import { rollEvolutionChoices } from '../systems/evolution.js';
import { SFX } from '../audio/sound.js';

export function createEvoModalController(onSelectChoice) {
  const modal = document.getElementById('evo-modal');
  const elLevelBadge = document.getElementById('evo-level-badge');
  const elGeneHint = document.getElementById('evo-gene-hint');
  const elCards = document.getElementById('evo-cards');
  const btnReroll = document.getElementById('btn-evo-reroll');

  let currentState = null;

  function renderCards(state, choices) {
    elCards.innerHTML = '';
    const p = state.player;

    // 顶部提示当前最高基因倾向
    let topArch = null;
    let topVal = 0;
    for (const [id, val] of Object.entries(p.genes)) {
      if (val > topVal) {
        topVal = val;
        topArch = id;
      }
    }
    if (elGeneHint) {
      elGeneHint.textContent = topArch
        ? `当前基因倾向：${ARCHETYPES[topArch].icon} ${ARCHETYPES[topArch].geneName} ×${topVal} · 对应流派概率已提升`
        : '吞噬基因生物（食人鱼/电鳗/章鱼/鲸鲨/水母/河豚）定向进化！';
    }

    if (btnReroll) {
      if (p.rerollsLeft > 0) {
        btnReroll.style.display = 'inline-flex';
        btnReroll.textContent = `🎲 刷新进化选项 (${p.rerollsLeft})`;
      } else {
        btnReroll.style.display = 'none';
      }
    }

    choices.forEach((choice) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'evo-card';

      if (choice.kind === 'combo') {
        const c = choice.combo;
        card.classList.add('evo-card-combo');
        card.style.setProperty('--card-accent', c.color);
        card.innerHTML = `
          <div class="evo-card-head">
            <span class="evo-icon">${c.icon}</span>
            <div class="evo-title-col">
              <div class="evo-name">${c.name}</div>
              <div class="evo-tags">
                <span class="evo-tag mythic">🌟 隐藏组合觉醒</span>
                <span class="evo-tag">${ARCHETYPES[c.pair[0]].name} + ${ARCHETYPES[c.pair[1]].name}</span>
              </div>
            </div>
          </div>
          <div class="evo-stat">${c.shortStat}</div>
          <div class="evo-desc">${c.desc}</div>
        `;
      } else if (choice.kind === 'ability') {
        const ab = choice.ability;
        const arch = ARCHETYPES[ab.archetype];
        card.style.setProperty('--card-accent', arch.color);
        if (choice.geneMatch) card.classList.add('evo-card-match');
        card.innerHTML = `
          <div class="evo-card-head">
            <span class="evo-icon">${ab.icon}</span>
            <div class="evo-title-col">
              <div class="evo-name">${ab.name} <span class="evo-lv">Lv.${choice.nextLv}</span></div>
              <div class="evo-tags">
                <span class="evo-tag" style="color:${arch.color};border-color:${arch.color}66">${arch.icon} ${arch.name}</span>
                ${choice.geneMatch ? '<span class="evo-tag match">🧬 基因共鸣 ↑</span>' : ''}
              </div>
            </div>
          </div>
          <div class="evo-stat">${ab.shortStat(choice.nextLv)}</div>
          <div class="evo-desc">${ab.desc(choice.nextLv)}</div>
        `;
      } else {
        card.style.setProperty('--card-accent', '#fde047');
        card.innerHTML = `
          <div class="evo-card-head">
            <span class="evo-icon">${choice.icon}</span>
            <div class="evo-title-col">
              <div class="evo-name">${choice.name}</div>
              <div class="evo-tags"><span class="evo-tag mythic">终极强化</span></div>
            </div>
          </div>
          <div class="evo-stat">${choice.shortStat}</div>
          <div class="evo-desc">${choice.desc}</div>
        `;
      }

      card.addEventListener('click', () => {
        close();
        onSelectChoice(choice);
      });

      elCards.appendChild(card);
    });
  }

  function open(state) {
    currentState = state;
    const choices = rollEvolutionChoices(state);
    state.currentEvoChoices = choices;
    if (elLevelBadge) elLevelBadge.textContent = `Lv.${state.player.level} 异变进化`;
    renderCards(state, choices);
    modal.classList.add('open');
  }

  function close() {
    modal.classList.remove('open');
  }

  if (btnReroll) {
    btnReroll.addEventListener('click', () => {
      if (!currentState || currentState.player.rerollsLeft <= 0) return;
      currentState.player.rerollsLeft -= 1;
      SFX.playClick();
      const fresh = rollEvolutionChoices(currentState);
      currentState.currentEvoChoices = fresh;
      renderCards(currentState, fresh);
    });
  }

  return { open, close };
}
