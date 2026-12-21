/**
 * Synchronizes the Diablo-inspired gothic DOM HUD, automap toggle,
 * combat log, Loaded Art Assets drawer, and Hero Selection modal.
 */
export class HUD {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.el = {
      heroBadge: document.getElementById('hud-hero-badge'),
      floorBadge: document.getElementById('hud-floor-badge'),
      gold: document.getElementById('hud-gold'),
      level: document.getElementById('hud-level'),
      hpFill: document.getElementById('orb-hp-fill'),
      hpText: document.getElementById('hud-hp-text'),
      mpFill: document.getElementById('orb-mp-fill'),
      mpText: document.getElementById('hud-mp-text'),
      xpFill: document.getElementById('hud-xp-fill'),
      xpText: document.getElementById('hud-xp-text'),
      hpCount: document.getElementById('belt-hp-count'),
      mpCount: document.getElementById('belt-mp-count'),
      novaSlot: document.getElementById('belt-slot-3'),
      novaTag: document.getElementById('belt-nova-tag'),
      logList: document.getElementById('combat-log'),
      interactHint: document.getElementById('interact-hint'),
      minimapPanel: document.getElementById('minimap-panel'),
      minimapCoords: document.getElementById('minimap-coords'),
      assetDrawer: document.getElementById('asset-drawer'),
      assetSlotList: document.getElementById('asset-slot-list'),
      heroModal: document.getElementById('hero-modal'),
      heroGrid: document.getElementById('hero-grid'),
      gameoverOverlay: document.getElementById('gameover-overlay'),
      gameoverSummary: document.getElementById('gameover-summary'),
    };

    this.maxLogEntries = 26;

    document.getElementById('btn-hero').addEventListener('click', () => this.toggleHeroModal());
    document.getElementById('btn-close-hero').addEventListener('click', () => this.toggleHeroModal(false));
    document.getElementById('btn-minimap').addEventListener('click', () => this.toggleMinimap());
    document.getElementById('btn-assets').addEventListener('click', () => this.toggleAssetDrawer());
    document.getElementById('btn-close-assets').addEventListener('click', () => this.toggleAssetDrawer(false));
    document.getElementById('btn-new-run').addEventListener('click', () => callbacks.onNewRun());
    document.getElementById('btn-respawn').addEventListener('click', () => callbacks.onNewRun());
    document.getElementById('btn-switch-hero-dead').addEventListener('click', () => {
      this.el.gameoverOverlay.classList.add('hidden');
      this.toggleHeroModal(true);
    });

    document.getElementById('belt-slot-1').addEventListener('click', () => callbacks.onUseHpPotion());
    document.getElementById('belt-slot-2').addEventListener('click', () => callbacks.onUseMpPotion());
    document.getElementById('belt-slot-3').addEventListener('click', () => callbacks.onCastNova());
    document.getElementById('belt-slot-4').addEventListener('click', () => callbacks.onInteract());
  }

  renderHeroOptions(heroes, assets, activeHeroId) {
    this.el.heroGrid.innerHTML = '';
    for (const hero of heroes) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `hero-card ${hero.id === activeHeroId ? 'hero-card--active' : ''}`;
      card.dataset.heroId = hero.id;

      const previewUrl = assets.getHeroPreviewDataUrl(hero.id);

      card.innerHTML = `
        <div class="hero-token-frame">
          <img src="${previewUrl}" alt="${hero.fullName} top-down token" class="hero-token-img" />
        </div>
        <div class="hero-info">
          <div class="hero-name">${hero.fullName}</div>
          <div class="hero-class">${hero.classTitle}</div>
          <p class="hero-bio">${hero.bio}</p>
          <div class="hero-stats-row">
            <span class="hero-stat hero-stat--hp">HP ${hero.stats.maxHp}</span>
            <span class="hero-stat hero-stat--mp">MP ${hero.stats.maxMp}</span>
            <span class="hero-stat">${hero.attack.name}</span>
          </div>
          <span class="hero-choose-cta">Play as ${hero.name}</span>
        </div>
      `;

      card.addEventListener('click', () => {
        this.callbacks.onSelectHero(hero.id);
      });

      this.el.heroGrid.appendChild(card);
    }
  }

  setActiveHero(hero) {
    this.el.heroBadge.textContent = `${hero.name} — ${hero.classTitle}`;
    this.el.novaSlot.title = `${hero.nova.name} — Costs ${hero.nova.cost} Mana (Q / 3)`;
    this.el.novaTag.textContent = hero.id === 'corval' ? 'Nova' : 'Blast';

    // Highlight active card in hero modal
    this.el.heroGrid.querySelectorAll('.hero-card').forEach((card) => {
      card.classList.toggle('hero-card--active', card.dataset.heroId === hero.id);
    });
  }

  renderAssetStatus(statusList) {
    this.el.assetSlotList.innerHTML = '';
    for (const item of statusList) {
      const li = document.createElement('li');
      li.className = 'asset-slot-item';

      const meta = document.createElement('div');
      meta.className = 'asset-slot-meta';

      const name = document.createElement('span');
      name.className = 'asset-slot-name';
      name.textContent = item.label;

      const path = document.createElement('span');
      path.className = 'asset-slot-path';
      path.textContent = item.path.replace('./', '');

      meta.appendChild(name);
      meta.appendChild(path);

      const badge = document.createElement('span');
      badge.className =
        item.source === 'custom'
          ? 'asset-badge asset-badge--custom'
          : 'asset-badge asset-badge--fallback';
      badge.textContent = item.source === 'custom' ? 'Loaded' : 'Fallback';
      badge.title = item.note;

      li.appendChild(meta);
      li.appendChild(badge);
      this.el.assetSlotList.appendChild(li);
    }
  }

  update(player, floorName, depth, interactPrompt) {
    const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
    const mpPct = Math.max(0, Math.min(100, (player.mp / player.maxMp) * 100));
    const xpPct = Math.max(0, Math.min(100, (player.xp / player.xpToNext) * 100));

    this.el.floorBadge.textContent = floorName || `Candlekeep Underlevel — Depth ${depth}`;
    this.el.gold.textContent = String(player.gold);
    this.el.level.textContent = String(player.level);

    this.el.hpFill.style.height = `${hpPct.toFixed(1)}%`;
    this.el.hpText.textContent = `${Math.ceil(player.hp)}/${player.maxHp}`;

    this.el.mpFill.style.height = `${mpPct.toFixed(1)}%`;
    this.el.mpText.textContent = `${Math.floor(player.mp)}/${player.maxMp}`;

    this.el.xpFill.style.width = `${xpPct.toFixed(1)}%`;
    this.el.xpText.textContent = `${player.xp} / ${player.xpToNext}`;

    this.el.hpCount.textContent = String(player.hpPotions);
    this.el.mpCount.textContent = String(player.mpPotions);
    this.el.minimapCoords.textContent = `${player.tileX}, ${player.tileY}`;

    if (interactPrompt && !player.dead && !this.isHeroModalOpen()) {
      this.el.interactHint.textContent = interactPrompt;
      this.el.interactHint.classList.remove('hidden');
    } else {
      this.el.interactHint.classList.add('hidden');
    }

    if (player.dead && !this.isHeroModalOpen()) {
      this.el.gameoverSummary.textContent = `${player.hero.fullName} fell in ${floorName} with ${player.gold} gold (Level ${player.level}).`;
      this.el.gameoverOverlay.classList.remove('hidden');
    } else {
      this.el.gameoverOverlay.classList.add('hidden');
    }
  }

  log(message, tone = 'default') {
    const li = document.createElement('li');
    li.className = `log-entry ${tone !== 'default' ? `log-entry--${tone}` : ''}`;
    li.textContent = message;
    this.el.logList.appendChild(li);

    while (this.el.logList.children.length > this.maxLogEntries) {
      this.el.logList.removeChild(this.el.logList.firstChild);
    }
    this.el.logList.parentElement.scrollTop = this.el.logList.parentElement.scrollHeight;
  }

  clearLog() {
    this.el.logList.innerHTML = '';
  }

  toggleMinimap() {
    this.el.minimapPanel.classList.toggle('hidden');
  }

  toggleAssetDrawer(force) {
    if (typeof force === 'boolean') {
      this.el.assetDrawer.classList.toggle('hidden', !force);
    } else {
      this.el.assetDrawer.classList.toggle('hidden');
    }
  }

  toggleHeroModal(force) {
    if (typeof force === 'boolean') {
      this.el.heroModal.classList.toggle('hidden', !force);
    } else {
      this.el.heroModal.classList.toggle('hidden');
    }
  }

  isHeroModalOpen() {
    return !this.el.heroModal.classList.contains('hidden');
  }
}
