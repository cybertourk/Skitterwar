import { getPortraitSpec, ITEM_MANIFEST } from '../assets/tileManifest.js';
import {
  getResurrectionCost,
  getShopItemPrice,
  MODRON_SHOP_ITEMS,
  ORRIN_DEATH_QUOTES,
} from '../data/LoreData.js';

function getBookCoverUrl(colorKey) {
  const entry = ITEM_MANIFEST.find((i) => i.key === colorKey);
  return entry ? entry.path : './assets/items/Book_A_Yellow_1x1.png';
}

function formatDialogueHtml(raw) {
  const escaped = String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return escaped.replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

const SHOP_GLYPHS = {
  key: '⚷',
  vitality: '♥',
  aether: '✦',
  focus: '◈',
};

export const HARD_MAPPED_CODES = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyE',
  'MouseLeft',
  'Escape',
]);

export const HOTBAR_SLOT_IDS = [
  'slot1',
  'slot2',
  'slot3',
  'slot4',
  'slot5',
  'slot6',
  'slot7',
  'slot8',
];

export const DEFAULT_HOTBAR_BINDS = {
  slot1: 'Digit1',
  slot2: 'Digit2',
  slot3: 'Digit3',
  slot4: 'Digit4',
  slot5: 'Digit5',
  slot6: 'Digit6',
  slot7: 'Digit7',
  slot8: 'Digit8',
};

export function formatBindingShort(code) {
  if (!code) return '—';
  if (code === 'MouseRight') return 'RMB';
  if (code === 'MouseMiddle') return 'MMB';
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `N${code.slice(6)}`;
  if (code.startsWith('Key')) return code.slice(3);
  if (code === 'Space') return 'SPC';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'SHF';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'CTL';
  if (code === 'AltLeft' || code === 'AltRight') return 'ALT';
  if (code === 'Tab') return 'TAB';
  if (code === 'Backquote') return '`';
  if (code === 'Minus') return '-';
  if (code === 'Equal') return '=';
  return code.slice(0, 3).toUpperCase();
}

export function formatBindingFull(code) {
  if (!code) return 'Unbound';
  if (code === 'MouseRight') return 'Right-Click';
  if (code === 'MouseMiddle') return 'Wheel-Click';
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  if (code.startsWith('Key')) return code.slice(3);
  if (code === 'Space') return 'Space';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'Ctrl';
  if (code === 'AltLeft' || code === 'AltRight') return 'Alt';
  if (code === 'Backquote') return '~ / `';
  return code;
}

/**
 * Synchronizes the Diablo-inspired gothic DOM HUD, automap toggle,
 * combat log, Loaded Art Assets drawer, Hero Selection modal,
 * Avowed Riddle modal, Viewable Book Reader, Modron Shop modal,
 * Hotbar Keybinds modal, Orrin Glass Resurrection overlay, and Portrait Cutscene overlay.
 */
export class HUD {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.el = {
      heroBadge: document.getElementById('hud-hero-badge'),
      floorBadge: document.getElementById('hud-floor-badge'),
      spPill: document.getElementById('hud-sp-pill'),
      sp: document.getElementById('hud-sp'),
      gold: document.getElementById('hud-gold'),
      level: document.getElementById('hud-level'),
      restBtn: document.getElementById('btn-rest'),
      rations: document.getElementById('hud-rations'),
      avowedTracker: document.getElementById('avowed-tracker'),
      tomesFloor: document.getElementById('hud-tomes-floor'),
      renown: document.getElementById('hud-renown'),
      renownRank: document.getElementById('hud-renown-rank'),
      keysRow: document.getElementById('hud-keys-row'),
      keys: document.getElementById('hud-keys'),
      openBooksBtn: document.getElementById('btn-open-books'),
      familiarPanel: document.getElementById('familiar-panel'),
      familiarBtn: document.getElementById('btn-summon-familiar'),
      familiarIcon: document.getElementById('familiar-icon'),
      familiarLabel: document.getElementById('familiar-label'),
      familiarSub: document.getElementById('familiar-sub'),
      familiarBarTrack: document.getElementById('familiar-bar-track'),
      familiarBarFill: document.getElementById('familiar-bar-fill'),
      tomeHp: document.getElementById('tome-hp'),
      hpCur: document.getElementById('hud-hp-cur'),
      hpMax: document.getElementById('hud-hp-max'),
      tomeMp: document.getElementById('tome-mp'),
      mpCur: document.getElementById('hud-mp-cur'),
      mpMax: document.getElementById('hud-mp-max'),
      xpFill: document.getElementById('hud-xp-fill'),
      xpText: document.getElementById('hud-xp-text'),
      hpCount: document.getElementById('belt-hp-count'),
      mpCount: document.getElementById('belt-mp-count'),
      hpSlot: document.getElementById('belt-slot-1'),
      mpSlot: document.getElementById('belt-slot-2'),
      key1: document.getElementById('belt-key-1'),
      key2: document.getElementById('belt-key-2'),
      key3: document.getElementById('belt-key-3'),
      key4: document.getElementById('belt-key-4'),
      key5: document.getElementById('belt-key-5'),
      key6: document.getElementById('belt-key-6'),
      key7: document.getElementById('belt-key-7'),
      key8: document.getElementById('belt-key-8'),
      slot3: document.getElementById('belt-slot-3'),
      slot3Icon: document.getElementById('belt-slot3-icon'),
      slot3Tag: document.getElementById('belt-slot3-tag'),
      slot4: document.getElementById('belt-slot-4'),
      slot4Icon: document.getElementById('belt-slot4-icon'),
      slot4Tag: document.getElementById('belt-slot4-tag'),
      slot5: document.getElementById('belt-slot-5'),
      slot5Icon: document.getElementById('belt-slot5-icon'),
      slot5Tag: document.getElementById('belt-slot5-tag'),
      slot6: document.getElementById('belt-slot-6'),
      slot6Icon: document.getElementById('belt-slot6-icon'),
      slot6Tag: document.getElementById('belt-slot6-tag'),
      slot7: document.getElementById('belt-slot-7'),
      slot7Icon: document.getElementById('belt-slot7-icon'),
      slot7Tag: document.getElementById('belt-slot7-tag'),
      slot8: document.getElementById('belt-slot-8'),
      slot8Icon: document.getElementById('belt-slot8-icon'),
      slot8Tag: document.getElementById('belt-slot8-tag'),
      cd3: document.getElementById('belt-cd-3'),
      cd4: document.getElementById('belt-cd-4'),
      cd5: document.getElementById('belt-cd-5'),
      cd6: document.getElementById('belt-cd-6'),
      cd7: document.getElementById('belt-cd-7'),
      cd8: document.getElementById('belt-cd-8'),
      lock3: document.getElementById('belt-lock-3'),
      lock4: document.getElementById('belt-lock-4'),
      lock5: document.getElementById('belt-lock-5'),
      lock6: document.getElementById('belt-lock-6'),
      lock7: document.getElementById('belt-lock-7'),
      lock8: document.getElementById('belt-lock-8'),
      controlsStrip: document.getElementById('controls-strip'),
      logList: document.getElementById('combat-log'),
      roomPlaque: document.getElementById('room-plaque'),
      roomName: document.getElementById('hud-room-name'),
      roomNote: document.getElementById('hud-room-note'),
      interactHint: document.getElementById('interact-hint'),
      minimapPanel: document.getElementById('minimap-panel'),
      minimapLevelLabel: document.getElementById('minimap-level-label'),
      assetDrawer: document.getElementById('asset-drawer'),
      assetSlotList: document.getElementById('asset-slot-list'),
      heroModal: document.getElementById('hero-modal'),
      heroGrid: document.getElementById('hero-grid'),
      sheetModal: document.getElementById('sheet-modal'),
      sheetPortrait: document.getElementById('sheet-portrait'),
      sheetHeroName: document.getElementById('sheet-hero-name'),
      sheetHeroClass: document.getElementById('sheet-hero-class'),
      sheetHeroOrigin: document.getElementById('sheet-hero-origin'),
      sheetStatsBar: document.getElementById('sheet-stats-bar'),
      sheetScoresRow: document.getElementById('sheet-scores-row'),
      sheetAbilitiesGrid: document.getElementById('sheet-abilities-grid'),
      sheetTomesWrap: document.getElementById('sheet-tomes-wrap'),
      sheetTomesList: document.getElementById('sheet-tomes-list'),
      sheetPassivesWrap: document.getElementById('sheet-passives-wrap'),
      sheetPassivesList: document.getElementById('sheet-passives-list'),
      riddleModal: document.getElementById('riddle-modal'),
      riddleKicker: document.getElementById('riddle-kicker'),
      riddleTitle: document.getElementById('riddle-title'),
      riddleInscription: document.getElementById('riddle-inscription'),
      riddlePrompt: document.getElementById('riddle-prompt'),
      riddleChoices: document.getElementById('riddle-choices'),
      riddleFeedback: document.getElementById('riddle-feedback'),
      riddleBooksBtn: document.getElementById('btn-riddle-books'),
      bookModal: document.getElementById('book-modal'),
      bookEmptyState: document.getElementById('book-empty-state'),
      bookReaderLayout: document.getElementById('book-reader-layout'),
      bookList: document.getElementById('book-list'),
      bookPageCover: document.getElementById('book-page-cover'),
      bookPageTitle: document.getElementById('book-page-title'),
      bookPageNote: document.getElementById('book-page-note'),
      bookPageBody: document.getElementById('book-page-body'),
      shopModal: document.getElementById('shop-modal'),
      shopGoldVal: document.getElementById('shop-gold-val'),
      shopGreeting: document.getElementById('shop-greeting'),
      shopItemsGrid: document.getElementById('shop-items-grid'),
      keybindsModal: document.getElementById('keybinds-modal'),
      keybindsList: document.getElementById('keybinds-list'),
      keybindsStatus: document.getElementById('keybinds-status'),
      cutsceneOverlay: document.getElementById('cutscene-overlay'),
      cutsceneNpcWrap: document.getElementById('cutscene-npc-wrap'),
      cutsceneNpcImg: document.getElementById('cutscene-npc-img'),
      cutscenePlayerWrap: document.getElementById('cutscene-player-wrap'),
      cutscenePlayerImg: document.getElementById('cutscene-player-img'),
      cutsceneSpeaker: document.getElementById('cutscene-speaker'),
      cutsceneRole: document.getElementById('cutscene-speaker-role'),
      cutsceneProgress: document.getElementById('cutscene-progress'),
      cutsceneText: document.getElementById('cutscene-text'),
      cutsceneNextBtn: document.getElementById('btn-cutscene-next'),
      gameoverOverlay: document.getElementById('gameover-overlay'),
      gameoverSummary: document.getElementById('gameover-summary'),
      orrinQuote: document.getElementById('orrin-death-quote'),
      resurrectBtn: document.getElementById('btn-resurrect'),
    };

    this.maxLogEntries = 26;
    this._cutscene = null;
    this._riddleState = null;
    this._keybindState = null;
    this._activeHero = null;
    this._hotbarBinds = { ...DEFAULT_HOTBAR_BINDS };

    this.el.restBtn.addEventListener('click', () => callbacks.onRest());
    this.el.openBooksBtn.addEventListener('click', () => {
      if (callbacks.onOpenBooks) callbacks.onOpenBooks();
    });
    if (this.el.familiarBtn) {
      this.el.familiarBtn.addEventListener('click', () => {
        if (callbacks.onToggleFamiliar) callbacks.onToggleFamiliar();
      });
    }
    document.getElementById('btn-keybinds').addEventListener('click', () => {
      if (callbacks.onOpenKeybinds) callbacks.onOpenKeybinds();
    });
    document.getElementById('btn-close-keybinds').addEventListener('click', () => this.closeKeybindsModal());
    document.getElementById('btn-done-keybinds').addEventListener('click', () => this.closeKeybindsModal());
    document.getElementById('btn-reset-keybinds').addEventListener('click', () => {
      if (this._keybindState && this._keybindState.onReset) {
        this._keybindState.onReset();
      }
    });
    this.el.keybindsModal.addEventListener('click', (e) => {
      if (e.target === this.el.keybindsModal) this.closeKeybindsModal();
    });
    document.getElementById('btn-sheet').addEventListener('click', () => callbacks.onToggleSheet());
    document.getElementById('btn-close-sheet').addEventListener('click', () => this.toggleSheetModal(false));
    document.getElementById('btn-hero').addEventListener('click', () => this.toggleHeroModal());
    document.getElementById('btn-close-hero').addEventListener('click', () => this.toggleHeroModal(false));
    document.getElementById('btn-minimap').addEventListener('click', () => this.toggleMinimap());
    document.getElementById('btn-assets').addEventListener('click', () => this.toggleAssetDrawer());
    document.getElementById('btn-close-assets').addEventListener('click', () => this.toggleAssetDrawer(false));
    document.getElementById('btn-new-run').addEventListener('click', () => callbacks.onNewRun());
    document.getElementById('btn-respawn').addEventListener('click', () => callbacks.onNewRun());
    this.el.resurrectBtn.addEventListener('click', () => {
      if (callbacks.onResurrect) callbacks.onResurrect();
    });
    document.getElementById('btn-switch-hero-dead').addEventListener('click', () => {
      this.el.gameoverOverlay.classList.add('hidden');
      this.toggleHeroModal(true);
    });

    document.getElementById('btn-close-shop').addEventListener('click', () => this.closeShopModal());
    document.getElementById('btn-shop-done').addEventListener('click', () => this.closeShopModal());
    this.el.shopModal.addEventListener('click', (e) => {
      if (e.target === this.el.shopModal) this.closeShopModal();
    });

    document.getElementById('btn-close-riddle').addEventListener('click', () => this.closeRiddleModal());
    document.getElementById('btn-riddle-leave').addEventListener('click', () => this.closeRiddleModal());
    this.el.riddleBooksBtn.addEventListener('click', () => {
      if (this._riddleState && this._riddleState.onConsultBooks) {
        this._riddleState.onConsultBooks();
      } else if (callbacks.onOpenBooks) {
        callbacks.onOpenBooks();
      }
    });

    document.getElementById('btn-close-books').addEventListener('click', () => this.closeBookModal());
    document.getElementById('btn-books-done').addEventListener('click', () => this.closeBookModal());
    this.el.bookModal.addEventListener('click', (e) => {
      if (e.target === this.el.bookModal) this.closeBookModal();
    });

    this.el.cutsceneNextBtn.addEventListener('click', () => this.advanceCutscene());
    document.getElementById('btn-cutscene-skip').addEventListener('click', () => this.skipCutscene());
    this.el.cutsceneOverlay.addEventListener('click', (e) => {
      if (e.target === this.el.cutsceneOverlay || e.target.closest('.cutscene-dialogue-box')) {
        if (!e.target.closest('button')) this.advanceCutscene();
      }
    });

    // Click outside sheet card to dismiss cleanly
    this.el.sheetModal.addEventListener('click', (e) => {
      if (e.target === this.el.sheetModal) this.toggleSheetModal(false);
    });

    document.getElementById('belt-slot-1').addEventListener('click', () => callbacks.onUseHpPotion());
    document.getElementById('belt-slot-2').addEventListener('click', () => callbacks.onUseMpPotion());
    document.getElementById('belt-slot-3').addEventListener('click', () => callbacks.onCastSlot3());
    document.getElementById('belt-slot-4').addEventListener('click', () => callbacks.onCastSlot4());
    document.getElementById('belt-slot-5').addEventListener('click', () => callbacks.onCastSlot5());
    document.getElementById('belt-slot-6').addEventListener('click', () => callbacks.onCastSlot6());
    document.getElementById('belt-slot-7').addEventListener('click', () => callbacks.onCastSlot7());
    document.getElementById('belt-slot-8').addEventListener('click', () => callbacks.onCastSlot8());
    document.getElementById('belt-slot-e').addEventListener('click', () => callbacks.onInteract());
  }

  renderHeroOptions(heroes, assets, activeHeroId) {
    this.el.heroGrid.innerHTML = '';
    for (const hero of heroes) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `hero-card ${hero.id === activeHeroId ? 'hero-card--active' : ''}`;
      card.dataset.heroId = hero.id;

      const portraitSpec = getPortraitSpec(hero.id);
      const previewUrl = (portraitSpec && portraitSpec.path) || assets.getHeroPreviewDataUrl(hero.id);

      card.innerHTML = `
        <div class="hero-token-frame">
          <img src="${previewUrl}" alt="${hero.fullName} portrait" class="hero-token-img" />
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
    const isCorval = hero.id === 'corval';
    this._prev = {};
    this.el.heroBadge.textContent = isCorval
      ? 'Corval — Aberrant Mind'
      : 'Wizbang — Battle Smith';
    this.el.spPill.classList.toggle('hidden', !isCorval);

    this.el.mpSlot.title = isCorval
      ? 'Drink Mana Potion — Restores MP & +2 Sorcery Points via Bloodwell Vial +2 (2)'
      : 'Drink Sapphire Power Vial — Restores 55% MP (2)';

    const slotConfigs = isCorval
      ? [
          {
            slot: this.el.slot3,
            icon: this.el.slot3Icon,
            tag: this.el.slot3Tag,
            iconClass: 'skill-icon skill-icon--shove',
            label: 'Shove',
            title: 'Telekinetic Shove — 10 MP · 4.5s CD: Push constructs back & break Grapple (3)',
          },
          {
            slot: this.el.slot4,
            icon: this.el.slot4Icon,
            tag: this.el.slot4Tag,
            iconClass: 'skill-icon skill-icon--shield',
            label: 'Shield',
            title: 'Shield — 20 MP · 12s CD: Dark purple arcane barrier absorbs 2 strikes & blocks stun/grapple (4)',
          },
          {
            slot: this.el.slot5,
            icon: this.el.slot5Icon,
            tag: this.el.slot5Tag,
            iconClass: 'skill-icon skill-icon--wither',
            label: 'Wither',
            title: 'Wither and Bloom — Unlocks at Level 2 · 28 MP · 9s CD: Smoky necrotic AoE that siphons HP from withered foes (5)',
          },
          {
            slot: this.el.slot6,
            icon: this.el.slot6Icon,
            tag: this.el.slot6Tag,
            iconClass: 'skill-icon skill-icon--misty',
            label: 'Blink',
            title: 'Misty Step — Unlocks at Level 3 · 18 MP · 6s CD: Dissolve into dark purple smoke & blink toward cursor (6)',
          },
          {
            slot: this.el.slot7,
            icon: this.el.slot7Icon,
            tag: this.el.slot7Tag,
            iconClass: 'skill-icon skill-icon--meta',
            label: 'Meta',
            title: 'Metamagic Surge — Unlocks at Level 4 · 2 SP · 14s CD: 6s of Twinned Mind Sliver/Enervation & Quickened cooldowns (7)',
          },
          {
            slot: this.el.slot8,
            icon: this.el.slot8Icon,
            tag: this.el.slot8Tag,
            iconClass: 'skill-icon skill-icon--drain',
            label: 'Drain',
            title: 'Enervation — Unlocks at Level 5 · 34 MP · 11s CD: Smoky purple necrotic tether that drains 35% damage as HP (8)',
          },
        ]
      : [
          {
            slot: this.el.slot3,
            icon: this.el.slot3Icon,
            tag: this.el.slot3Tag,
            iconClass: 'skill-icon skill-icon--k9-deploy',
            label: 'K-9',
            title: 'Deploy K-9 (Attack Whistle) — 16 MP · 14s CD: Summons Steel Defender K-9 to fight for 28s (3)',
          },
          {
            slot: this.el.slot4,
            icon: this.el.slot4Icon,
            tag: this.el.slot4Tag,
            iconClass: 'skill-icon skill-icon--k9-ride',
            label: 'Ride',
            title: 'Mount K-9 (Ride & Fire) — 14 MP · 16s CD: +48% Speed, +20% Fire Rate & Deflect Attack for 13s (4)',
          },
          {
            slot: this.el.slot5,
            icon: this.el.slot5Icon,
            tag: this.el.slot5Tag,
            iconClass: 'skill-icon skill-icon--double-tap',
            label: 'Burst',
            title: 'Double Tap — Unlocks at Level 2 · 16 MP · 5s CD: Fan the Revolver for a 3-round high-crit burst (5)',
          },
          {
            slot: this.el.slot6,
            icon: this.el.slot6Icon,
            tag: this.el.slot6Tag,
            iconClass: 'skill-icon skill-icon--branding-shot',
            label: 'Brand',
            title: 'Branding Shot — Unlocks at Level 3 · 20 MP · 7.5s CD: Incendiary splash round; Branded foes take +25% damage (6)',
          },
          {
            slot: this.el.slot7,
            icon: this.el.slot7Icon,
            tag: this.el.slot7Tag,
            iconClass: 'skill-icon skill-icon--field-repair',
            label: 'Repair',
            title: 'K-9 Repair & Arcane Jolt — Unlocks at Level 4 · 22 MP · 13s CD: Restores 28% HP & blasts nearby foes back (7)',
          },
          {
            slot: this.el.slot8,
            icon: this.el.slot8Icon,
            tag: this.el.slot8Tag,
            iconClass: 'skill-icon skill-icon--barrage',
            label: 'Volley',
            title: 'Conjure Barrage — Unlocks at Level 5 · 30 MP · 10.5s CD: Thunderous 7-slug scattergun cone (8)',
          },
        ];

    this._activeHero = hero;
    for (const cfg of slotConfigs) {
      cfg.slot.classList.remove('hidden');
      cfg.slot.dataset.baseTitle = cfg.title.replace(/\s*\(\d+\)\s*$/, '');
      cfg.icon.className = cfg.iconClass;
      cfg.tag.textContent = cfg.label;
    }
    this.el.hpSlot.dataset.baseTitle = 'Drink Health Potion';
    this.el.mpSlot.dataset.baseTitle = isCorval
      ? 'Drink Mana Potion — Restores MP & +2 Sorcery Points via Bloodwell Vial +2'
      : 'Drink Sapphire Power Vial — Restores 55% MP';
    this.updateHotbarBindings(this._hotbarBinds);

    this.el.controlsStrip.innerHTML =
      '<span><kbd>LMB</kbd> Fire</span><span><kbd>W</kbd> Move</span><span><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Disengage</span><span><kbd>E</kbd> Use</span><span><kbd>Shift</kbd> Pan</span><span><kbd>R</kbd> Rest</span>';

    if (this.el.familiarPanel) {
      const famSpec = hero.familiar || null;
      this.el.familiarPanel.classList.toggle('hidden', !famSpec);
      if (famSpec) {
        this.el.familiarIcon.style.backgroundImage = `url('${famSpec.iconPath}')`;
        this.el.familiarLabel.textContent = `Summon ${famSpec.name}`;
        this.el.familiarSub.textContent = `${famSpec.spellName} · 2m`;
        this.el.familiarBtn.title = `${famSpec.spellName}: ${famSpec.name} — ${famSpec.description} (Q)`;
      }
      if (this._prev) {
        this._prev.famKey = '';
      }
    }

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

  _syncCooldown(key, slotEl, cdEl, value, active = false) {
    const prev = this._prev;
    const text = value > 0.05 ? `${value.toFixed(1)}` : '';
    if (prev[`cd_${key}`] !== text) {
      prev[`cd_${key}`] = text;
      cdEl.textContent = text;
      cdEl.classList.toggle('hidden', !text);
      slotEl.classList.toggle('belt-slot--cooling', Boolean(text));
    }
    if (prev[`act_${key}`] !== active) {
      prev[`act_${key}`] = active;
      slotEl.classList.toggle('belt-slot--active', active);
    }
  }

  _syncLock(key, slotEl, lockEl, unlocked, reqLvl) {
    const prev = this._prev;
    const locked = !unlocked;
    if (prev[`lock_${key}`] !== locked) {
      prev[`lock_${key}`] = locked;
      slotEl.classList.toggle('belt-slot--locked', locked);
      if (lockEl) {
        lockEl.textContent = locked ? `Lvl ${reqLvl}` : '';
        lockEl.classList.toggle('hidden', !locked);
      }
    }
  }

  update(
    player,
    floorName,
    depth,
    interactPrompt,
    currentZone,
    map = null,
    lastKiller = '',
    companion = null,
    familiar = null,
    familiarCooldown = 0
  ) {
    if (!this._prev) this._prev = {};
    const prev = this._prev;

    const xpPct = `${Math.max(0, Math.min(100, (player.xp / player.xpToNext) * 100)).toFixed(1)}%`;

    const floorLabel = floorName || `Candlekeep Underlevel — Depth ${depth}`;
    if (prev.floorLabel !== floorLabel) {
      prev.floorLabel = floorLabel;
      this.el.floorBadge.textContent = floorLabel;
    }

    if (player.maxSp > 0) {
      const spStr = `${Math.floor(player.sp)}/${player.maxSp}`;
      if (prev.spStr !== spStr) {
        prev.spStr = spStr;
        this.el.sp.textContent = spStr;
      }
    }

    const rationsStr = String(player.rations);
    if (prev.rations !== rationsStr) {
      prev.rations = rationsStr;
      this.el.rations.textContent = rationsStr;
      this.el.restBtn.classList.toggle('stone-btn--rest-empty', player.rations <= 0);
    }

    const modalOpen = this.isAnyModalOpen();

    if (map) {
      const tomesStr = `${map.tomesFound || 0} / ${map.tomesTotal || 3}`;
      if (prev.tomesStr !== tomesStr) {
        prev.tomesStr = tomesStr;
        this.el.tomesFloor.textContent = tomesStr;
      }
    }
    const renownStr = String(player.renown || 0);
    if (prev.renownStr !== renownStr) {
      prev.renownStr = renownStr;
      this.el.renown.textContent = renownStr;
    }
    const rankStr = player.renownRank;
    if (prev.rankStr !== rankStr) {
      prev.rankStr = rankStr;
      this.el.renownRank.textContent = rankStr;
    }
    const keyCount = player.keys || 0;
    if (prev.keyCount !== keyCount) {
      prev.keyCount = keyCount;
      this.el.keys.textContent = String(keyCount);
      this.el.keysRow.classList.toggle('hidden', keyCount <= 0);
    }
    const showTracker = !modalOpen;
    if (prev.showTracker !== showTracker) {
      prev.showTracker = showTracker;
      this.el.avowedTracker.classList.toggle('hidden', !showTracker);
    }

    // Non-combat Familiar countdown / summon button state
    if (this.el.familiarPanel && player.hero && player.hero.familiar) {
      const famSpec = player.hero.familiar;
      const active = Boolean(familiar && !familiar.dead);
      const secLeft = active ? Math.ceil(familiar.life) : 0;
      const cdSec = !active && familiarCooldown > 0.05 ? Math.ceil(familiarCooldown) : 0;
      const famKey = `${famSpec.kind}|${active ? secLeft : -cdSec}`;
      if (prev.famKey !== famKey) {
        prev.famKey = famKey;
        this.el.familiarBtn.classList.toggle('familiar-btn--active', active);
        this.el.familiarBtn.classList.toggle('familiar-btn--cooling', cdSec > 0);
        if (active) {
          const mins = Math.floor(secLeft / 60);
          const secs = String(secLeft % 60).padStart(2, '0');
          this.el.familiarLabel.textContent = `${famSpec.name} · ${mins}:${secs}`;
          this.el.familiarSub.textContent = 'Active (Q Dismiss)';
          this.el.familiarBarTrack.classList.remove('hidden');
          const pct = Math.max(0, Math.min(100, (familiar.life / familiar.maxLife) * 100));
          this.el.familiarBarFill.style.width = `${pct.toFixed(1)}%`;
        } else if (cdSec > 0) {
          this.el.familiarLabel.textContent = `${famSpec.name} (${cdSec}s)`;
          this.el.familiarSub.textContent = 'Resting…';
          this.el.familiarBarTrack.classList.add('hidden');
        } else {
          this.el.familiarLabel.textContent = `Summon ${famSpec.name}`;
          this.el.familiarSub.textContent = `${famSpec.spellName} · 2m`;
          this.el.familiarBarTrack.classList.add('hidden');
        }
      }
    }

    if (currentZone) {
      const rName = currentZone.name;
      const rNote = currentZone.damaged
        ? `${currentZone.note} · Damaged`
        : currentZone.note;
      if (prev.roomName !== rName) {
        prev.roomName = rName;
        this.el.roomName.textContent = rName;
      }
      if (prev.roomNote !== rNote) {
        prev.roomNote = rNote;
        this.el.roomNote.textContent = rNote;
      }
      const rDamaged = Boolean(currentZone.damaged);
      if (prev.roomDamaged !== rDamaged) {
        prev.roomDamaged = rDamaged;
        this.el.roomPlaque.classList.toggle('room-plaque--damaged', rDamaged);
      }
    }
    const showPlaque = Boolean(currentZone && !modalOpen);
    if (prev.showPlaque !== showPlaque) {
      prev.showPlaque = showPlaque;
      this.el.roomPlaque.classList.toggle('hidden', !showPlaque);
    }

    const goldStr = String(player.gold);
    if (prev.gold !== goldStr) {
      prev.gold = goldStr;
      this.el.gold.textContent = goldStr;
    }

    const levelStr = String(player.level);
    if (prev.level !== levelStr) {
      prev.level = levelStr;
      this.el.level.textContent = levelStr;
    }

    const hpCur = String(Math.ceil(player.hp));
    if (prev.hpCur !== hpCur) {
      prev.hpCur = hpCur;
      this.el.hpCur.textContent = hpCur;
    }
    const hpMax = String(player.maxHp);
    if (prev.hpMax !== hpMax) {
      prev.hpMax = hpMax;
      this.el.hpMax.textContent = hpMax;
    }
    const lowHp = player.hp / player.maxHp <= 0.3 && !player.isIncapacitated;
    if (prev.lowHp !== lowHp) {
      prev.lowHp = lowHp;
      this.el.tomeHp.classList.toggle('tome-meter--low', lowHp);
    }

    const mpCur = String(Math.floor(player.mp));
    if (prev.mpCur !== mpCur) {
      prev.mpCur = mpCur;
      this.el.mpCur.textContent = mpCur;
    }
    const mpMax = String(player.maxMp);
    if (prev.mpMax !== mpMax) {
      prev.mpMax = mpMax;
      this.el.mpMax.textContent = mpMax;
    }

    if (prev.xpPct !== xpPct) {
      prev.xpPct = xpPct;
      this.el.xpFill.style.width = xpPct;
    }
    const xpText = `${player.xp} / ${player.xpToNext}`;
    if (prev.xpText !== xpText) {
      prev.xpText = xpText;
      this.el.xpText.textContent = xpText;
    }

    const hpCount = String(player.hpPotions);
    if (prev.hpCount !== hpCount) {
      prev.hpCount = hpCount;
      this.el.hpCount.textContent = hpCount;
    }
    const mpCount = String(player.mpPotions);
    if (prev.mpCount !== mpCount) {
      prev.mpCount = mpCount;
      this.el.mpCount.textContent = mpCount;
    }

    // Live ability cooldowns, active buff glows, and level-lock overlays
    if (player.heroId === 'corval') {
      this._syncCooldown('3', this.el.slot3, this.el.cd3, player.shoveCooldown, false);
      this._syncCooldown('4', this.el.slot4, this.el.cd4, player.shieldCooldown, player.hasShieldWard);
      this._syncCooldown('5', this.el.slot5, this.el.cd5, player.novaCooldown, false);
      this._syncCooldown('6', this.el.slot6, this.el.cd6, player.mistyStepCooldown, false);
      this._syncCooldown('7', this.el.slot7, this.el.cd7, player.metamagicCooldown, player.hasMetamagic);
      this._syncCooldown('8', this.el.slot8, this.el.cd8, player.enervationCooldown, false);

      this._syncLock('3', this.el.slot3, this.el.lock3, true, 1);
      this._syncLock('4', this.el.slot4, this.el.lock4, player.isAbilityUnlocked('protectiveWings'), player.getAbilityUnlockLevel('protectiveWings'));
      this._syncLock('5', this.el.slot5, this.el.lock5, player.isAbilityUnlocked('witherBloom'), player.getAbilityUnlockLevel('witherBloom'));
      this._syncLock('6', this.el.slot6, this.el.lock6, player.isAbilityUnlocked('mistyStep'), player.getAbilityUnlockLevel('mistyStep'));
      this._syncLock('7', this.el.slot7, this.el.lock7, player.isAbilityUnlocked('metamagic'), player.getAbilityUnlockLevel('metamagic'));
      this._syncLock('8', this.el.slot8, this.el.lock8, player.isAbilityUnlocked('enervation'), player.getAbilityUnlockLevel('enervation'));
    } else {
      const k9Active = Boolean(companion && !companion.dead);
      this._syncCooldown('3', this.el.slot3, this.el.cd3, player.k9DeployCooldown, k9Active);
      this._syncCooldown('4', this.el.slot4, this.el.cd4, player.k9MountCooldown, player.isMounted);
      this._syncCooldown('5', this.el.slot5, this.el.cd5, player.doubleTapCooldown, false);
      this._syncCooldown('6', this.el.slot6, this.el.cd6, player.brandingShotCooldown, false);
      this._syncCooldown('7', this.el.slot7, this.el.cd7, player.fieldRepairCooldown, false);
      this._syncCooldown('8', this.el.slot8, this.el.cd8, player.barrageCooldown, false);

      this._syncLock('3', this.el.slot3, this.el.lock3, player.isAbilityUnlocked('deployK9'), player.getAbilityUnlockLevel('deployK9'));
      this._syncLock('4', this.el.slot4, this.el.lock4, player.isAbilityUnlocked('mountK9'), player.getAbilityUnlockLevel('mountK9'));
      this._syncLock('5', this.el.slot5, this.el.lock5, player.isAbilityUnlocked('doubleTap'), player.getAbilityUnlockLevel('doubleTap'));
      this._syncLock('6', this.el.slot6, this.el.lock6, player.isAbilityUnlocked('brandingShot'), player.getAbilityUnlockLevel('brandingShot'));
      this._syncLock('7', this.el.slot7, this.el.lock7, player.isAbilityUnlocked('fieldRepair'), player.getAbilityUnlockLevel('fieldRepair'));
      this._syncLock('8', this.el.slot8, this.el.lock8, player.isAbilityUnlocked('conjureBarrage'), player.getAbilityUnlockLevel('conjureBarrage'));
    }

    const minimapTitle =
      (map && map.theme && map.theme.minimapLabel) || `Level -${depth}`;
    if (prev.minimapTitle !== minimapTitle) {
      prev.minimapTitle = minimapTitle;
      if (this.el.minimapLevelLabel) {
        this.el.minimapLevelLabel.textContent = minimapTitle;
        this.el.minimapLevelLabel.title = floorLabel;
      }
    }

    const showHint = Boolean(interactPrompt && !player.isIncapacitated && !modalOpen);
    const hintKey = showHint ? interactPrompt : '';
    if (prev.hintKey !== hintKey) {
      prev.hintKey = hintKey;
      if (showHint) {
        this.el.interactHint.textContent = interactPrompt;
        this.el.interactHint.classList.remove('hidden');
      } else {
        this.el.interactHint.classList.add('hidden');
      }
    }

    const showDead = Boolean(player.dead && !modalOpen);
    const rezCost = getResurrectionCost(depth, player.resurrections || 0);
    const deadKey = showDead ? `${depth}|${player.gold}|${rezCost}|${lastKiller}` : '';
    if (prev.deadKey !== deadKey) {
      prev.deadKey = deadKey;
      if (showDead) {
        const killerPhrase = lastKiller ? ` to a ${lastKiller}` : '';
        this.el.gameoverSummary.textContent = `${player.hero.fullName} fell${killerPhrase} in ${floorName} (Level ${player.level} · ${player.gold}g carried).`;

        const quoteIdx = (player.resurrections + depth) % ORRIN_DEATH_QUOTES.length;
        this.el.orrinQuote.innerHTML = formatDialogueHtml(ORRIN_DEATH_QUOTES[quoteIdx]);

        const canAfford = player.gold >= rezCost;
        this.el.resurrectBtn.disabled = !canAfford;
        this.el.resurrectBtn.textContent = canAfford
          ? `Pay Orrin Glass (${rezCost}g) — Resurrect Here`
          : `Need ${rezCost}g to Resurrect (Have ${player.gold}g)`;

        this.el.gameoverOverlay.classList.remove('hidden');
      } else {
        this.el.gameoverOverlay.classList.add('hidden');
      }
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

  renderCharacterSheet(player, assets) {
    const hero = player.hero;
    const sheet = hero.sheet || { origin: hero.classTitle, scores: null, abilitiesList: [], passives: [] };

    const portraitSpec = getPortraitSpec(hero.id);
    this.el.sheetPortrait.src = (portraitSpec && portraitSpec.path) || assets.getHeroPreviewDataUrl(hero.id);
    this.el.sheetPortrait.alt = `${hero.fullName} portrait`;
    this.el.sheetHeroName.textContent = hero.fullName;
    this.el.sheetHeroClass.textContent = `${hero.classTitle} · Level ${player.level}`;
    this.el.sheetHeroOrigin.textContent = sheet.origin || hero.bio;

    const statChips = [
      `<span class="sheet-stat-chip sheet-stat-chip--hp">HP <strong>${Math.ceil(player.hp)} / ${player.maxHp}</strong></span>`,
      `<span class="sheet-stat-chip sheet-stat-chip--mp">MP <strong>${Math.floor(player.mp)} / ${player.maxMp}</strong></span>`,
    ];
    if (player.maxSp > 0) {
      statChips.push(
        `<span class="sheet-stat-chip sheet-stat-chip--sp">Sorcery Points <strong>${Math.floor(player.sp)} / ${player.maxSp}</strong></span>`
      );
    }
    statChips.push(
      `<span class="sheet-stat-chip sheet-stat-chip--rations">Rations <strong>${player.rations}</strong></span>`,
      `<span class="sheet-stat-chip sheet-stat-chip--rations">Renown <strong>${player.renown} · ${player.renownRank}</strong></span>`,
      `<span class="sheet-stat-chip">Attack <strong>${player.minDamage}–${player.maxDamage}</strong></span>`,
      `<span class="sheet-stat-chip">XP <strong>${player.xp} / ${player.xpToNext}</strong></span>`
    );
    this.el.sheetStatsBar.innerHTML = statChips.join('');

    if (sheet.scores) {
      this.el.sheetScoresRow.classList.remove('hidden');
      this.el.sheetScoresRow.innerHTML = Object.entries(sheet.scores)
        .map(([abbr, val]) => {
          const mod = Math.floor((val - 10) / 2);
          const modStr = mod >= 0 ? `+${mod}` : String(mod);
          return `<div class="sheet-score-box"><span class="sheet-score-label">${abbr}</span><span class="sheet-score-val">${val}</span><span class="sheet-score-mod">${modStr}</span></div>`;
        })
        .join('');
    } else {
      this.el.sheetScoresRow.classList.add('hidden');
      this.el.sheetScoresRow.innerHTML = '';
    }

    this.el.sheetAbilitiesGrid.innerHTML = (sheet.abilitiesList || [])
      .map((ab) => {
        const reqLvl = ab.unlockLevel || 1;
        const unlocked = player.level >= reqLvl;
        const statusBadge = unlocked
          ? '<span class="sheet-ability-badge sheet-ability-badge--unlocked">Unlocked</span>'
          : `<span class="sheet-ability-badge sheet-ability-badge--locked">Lvl ${reqLvl}</span>`;
        return `
          <div class="sheet-ability-card ${unlocked ? '' : 'sheet-ability-card--locked'}">
            <div class="sheet-ability-top">
              <div class="sheet-ability-title-wrap">
                <span class="skill-icon ${ab.iconClass} sheet-ability-icon" aria-hidden="true"></span>
                <span class="sheet-ability-name">${ab.name}</span>
              </div>
              <div class="sheet-ability-badges">
                ${statusBadge}
                <span class="sheet-ability-key ${unlocked ? '' : 'sheet-ability-key--locked'}">${ab.key}</span>
              </div>
            </div>
            <div class="sheet-ability-sub">
              <span>${ab.source}</span>
              <span>${ab.meta}</span>
            </div>
            <p class="sheet-ability-desc">${ab.desc}</p>
          </div>
        `;
      })
      .join('');

    const tomes = player.recoveredTomes || [];
    this.el.sheetTomesWrap.classList.toggle('hidden', tomes.length === 0);
    this.el.sheetTomesList.innerHTML = '';
    for (const t of tomes) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sheet-tome-item';
      const coverUrl = getBookCoverUrl(t.color);
      btn.innerHTML = `
        <span class="book-cover-icon" style="background-image:url('${coverUrl}')" aria-hidden="true"></span>
        <div>
          <div class="sheet-tome-title">${t.title}</div>
          <div class="sheet-tome-note">${t.note}</div>
        </div>
      `;
      btn.addEventListener('click', () => {
        this.toggleSheetModal(false);
        this.openBookModal(player, t.id);
      });
      this.el.sheetTomesList.appendChild(btn);
    }

    const passives = sheet.passives || [];
    this.el.sheetPassivesWrap.classList.toggle('hidden', passives.length === 0);
    this.el.sheetPassivesList.innerHTML = passives
      .map(
        (p) => `
          <div class="sheet-passive-card">
            <div class="sheet-passive-name">${p.name}</div>
            <div class="sheet-passive-desc">${p.desc}</div>
          </div>
        `
      )
      .join('');
  }

  openRiddleModal(lock, player, handlers) {
    this._riddleState = { lock, ...handlers };
    const isSecret = Boolean(lock.secret);
    this.el.riddleKicker.textContent = isSecret
      ? 'Ancient Avowed Secret Passage · Candlekeep'
      : 'Ancient Avowed Ward · Candlekeep Archive';
    this.el.riddleTitle.textContent = isSecret
      ? `Secret Passage — ${lock.roomName}`
      : `Warded Chamber — ${lock.roomName}`;
    this.el.riddleInscription.textContent = lock.riddle.inscription;
    this.el.riddlePrompt.textContent = lock.riddle.prompt;
    this.el.riddleFeedback.classList.add('hidden');
    this.el.riddleFeedback.textContent = '';

    this.el.riddleChoices.innerHTML = '';
    lock.riddle.choices.forEach((choiceText, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'riddle-choice-btn';
      btn.textContent = choiceText;
      btn.addEventListener('click', () => {
        if (this._riddleState && this._riddleState.onAnswer) {
          this._riddleState.onAnswer(idx);
        }
      });
      this.el.riddleChoices.appendChild(btn);
    });

    const tomeCount = (player.recoveredTomes || []).length;
    this.el.riddleBooksBtn.textContent = `Consult Recovered Books (${tomeCount})`;

    this.toggleHeroModal(false);
    this.toggleSheetModal(false);
    this.el.riddleModal.classList.remove('hidden');
  }

  showRiddleFeedback(message) {
    this.el.riddleFeedback.textContent = message;
    this.el.riddleFeedback.className = 'riddle-feedback riddle-feedback--wrong';
    this.el.riddleFeedback.classList.remove('hidden');
  }

  closeRiddleModal() {
    this._riddleState = null;
    this.el.riddleModal.classList.add('hidden');
  }

  isRiddleModalOpen() {
    return !this.el.riddleModal.classList.contains('hidden');
  }

  openBookModal(player, selectedTomeId = null) {
    const tomes = player.recoveredTomes || [];
    const hasTomes = tomes.length > 0;
    this.el.bookEmptyState.classList.toggle('hidden', hasTomes);
    this.el.bookReaderLayout.classList.toggle('hidden', !hasTomes);

    if (hasTomes) {
      const initial =
        tomes.find((t) => t.id === selectedTomeId) || tomes[tomes.length - 1];
      this._renderBookSidebar(tomes, initial.id);
      this._renderBookPage(initial);
    }

    // Do NOT close an active riddle modal so players can read clues right over it!
    this.toggleHeroModal(false);
    this.toggleSheetModal(false);
    this.el.bookModal.classList.remove('hidden');
  }

  _renderBookSidebar(tomes, activeId) {
    this.el.bookList.innerHTML = '';
    for (const tome of tomes) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `book-list-item ${tome.id === activeId ? 'book-list-item--active' : ''}`;
      const coverUrl = getBookCoverUrl(tome.color);
      btn.innerHTML = `
        <span class="book-cover-icon" style="background-image:url('${coverUrl}')" aria-hidden="true"></span>
        <span class="book-list-title">${tome.title}</span>
      `;
      btn.addEventListener('click', () => {
        this._renderBookSidebar(tomes, tome.id);
        this._renderBookPage(tome);
      });
      this.el.bookList.appendChild(btn);
    }
  }

  _renderBookPage(tome) {
    const coverUrl = getBookCoverUrl(tome.color);
    this.el.bookPageCover.style.backgroundImage = `url('${coverUrl}')`;
    this.el.bookPageTitle.textContent = tome.title;
    this.el.bookPageNote.textContent = tome.note || '';

    const paragraphs =
      Array.isArray(tome.excerpt) && tome.excerpt.length > 0
        ? tome.excerpt
        : [tome.note || 'The ink on these fragile pages has faded with age.'];

    this.el.bookPageBody.innerHTML = '';
    for (const para of paragraphs) {
      const p = document.createElement('p');
      p.textContent = para;
      this.el.bookPageBody.appendChild(p);
    }
    const pane = this.el.bookPageBody.parentElement;
    if (pane) pane.scrollTop = 0;
  }

  closeBookModal() {
    this.el.bookModal.classList.add('hidden');
  }

  isBookModalOpen() {
    return !this.el.bookModal.classList.contains('hidden');
  }

  openShopModal(player, merchant, onBuy, feedbackLine = '') {
    if (!merchant || !player) return;
    this.toggleHeroModal(false);
    this.toggleSheetModal(false);
    this.closeBookModal();
    this.closeRiddleModal();
    this.renderShopItems(player, merchant, onBuy, feedbackLine);
    this.el.shopModal.classList.remove('hidden');
  }

  renderShopItems(player, merchant, onBuy, feedbackLine = '') {
    if (!merchant || !player) return;
    this.el.shopGoldVal.textContent = `${player.gold}g`;
    if (feedbackLine) {
      this.el.shopGreeting.textContent = feedbackLine;
    } else {
      this.el.shopGreeting.textContent =
        '“UNIT 417 STANDS READY. EXCHANGE AUTHORIZED GOLD COINAGE FOR FIELD SUPPLIES OR CALIBRATIONS.”';
    }

    this.el.shopItemsGrid.innerHTML = '';
    for (const item of MODRON_SHOP_ITEMS) {
      const price = getShopItemPrice(item, player.shopUpgrades);
      const isUpgrade = item.kind === 'upgrade';
      let stockLabel = '';
      let exhausted = false;

      if (isUpgrade) {
        const tier = (player.shopUpgrades && player.shopUpgrades[item.upgradeKey]) || 0;
        exhausted = tier >= item.maxLevel;
        stockLabel = exhausted
          ? `Calibration Maxed (${item.maxLevel}/${item.maxLevel})`
          : `Tier ${tier} / ${item.maxLevel}`;
      } else {
        const remaining = (merchant.stock && merchant.stock[item.id]) ?? 0;
        exhausted = remaining <= 0;
        stockLabel = exhausted ? 'Out of Stock on This Tier' : `In Stock: ${remaining}`;
      }

      const canAfford = !exhausted && player.gold >= price;
      const card = document.createElement('div');
      card.className = `shop-item-card ${isUpgrade ? 'shop-item-card--upgrade' : ''} ${exhausted ? 'shop-item-card--exhausted' : ''}`;

      const iconHtml = item.iconPath
        ? `<div class="shop-item-icon" style="background-image:url('${item.iconPath}')" aria-hidden="true"></div>`
        : `<div class="shop-item-icon" aria-hidden="true">${SHOP_GLYPHS[item.iconGlyph] || '✦'}</div>`;

      const btnLabel = exhausted ? (isUpgrade ? 'Maxed' : 'Sold Out') : `Buy · ${price}g`;

      card.innerHTML = `
        <div class="shop-item-top">
          ${iconHtml}
          <div class="shop-item-meta">
            <div class="shop-item-title-row">
              <span class="shop-item-name">${item.name}</span>
              <span class="shop-item-tag">${item.tag}</span>
            </div>
            <p class="shop-item-desc">${item.desc}</p>
          </div>
        </div>
        <div class="shop-item-bottom">
          <span class="shop-item-stock">${stockLabel}</span>
          <button type="button" class="shop-buy-btn" ${canAfford ? '' : 'disabled'}>${btnLabel}</button>
        </div>
      `;

      const buyBtn = card.querySelector('.shop-buy-btn');
      buyBtn.addEventListener('click', () => {
        if (onBuy) onBuy(item.id);
      });
      this.el.shopItemsGrid.appendChild(card);
    }
  }

  closeShopModal() {
    this.el.shopModal.classList.add('hidden');
  }

  isShopModalOpen() {
    return !this.el.shopModal.classList.contains('hidden');
  }

  playCutscene(script, hero, assets, onComplete = null) {
    if (!script || !script.lines || script.lines.length === 0) {
      if (onComplete) onComplete();
      return;
    }

    const npcId = script.npcId || 'aivenmore';
    const npcSpec = getPortraitSpec(npcId);
    const playerSpec = getPortraitSpec(hero.id);

    this.el.cutsceneNpcImg.src = assets.getPortraitUrl(npcId);
    this.el.cutsceneNpcImg.alt = script.npcName;
    this.el.cutsceneNpcImg.classList.toggle('cutscene-portrait--flip', Boolean(npcSpec.flipForLeft));

    this.el.cutscenePlayerImg.src = assets.getPortraitUrl(hero.id);
    this.el.cutscenePlayerImg.alt = hero.fullName;
    this.el.cutscenePlayerImg.classList.toggle('cutscene-portrait--flip', Boolean(playerSpec.flipForRight));

    this._cutscene = {
      script,
      hero,
      index: 0,
      onComplete,
    };

    this.toggleHeroModal(false);
    this.toggleSheetModal(false);
    this.closeBookModal();
    this.closeRiddleModal();
    this.closeShopModal();
    this.el.cutsceneOverlay.classList.remove('hidden');
    this._renderCutsceneLine();
  }

  _renderCutsceneLine() {
    if (!this._cutscene) return;
    const { script, hero, index } = this._cutscene;
    const line = script.lines[index];
    if (!line) {
      this.skipCutscene();
      return;
    }

    const isPlayer = line.speaker === 'player';
    this.el.cutsceneSpeaker.textContent = isPlayer ? hero.fullName : script.npcName;
    this.el.cutsceneSpeaker.classList.toggle('cutscene-speaker--player', isPlayer);
    this.el.cutsceneRole.textContent = isPlayer ? hero.classTitle : script.npcTitle;
    this.el.cutsceneProgress.textContent = `${index + 1} / ${script.lines.length}`;
    this.el.cutsceneText.innerHTML = formatDialogueHtml(line.text);

    this.el.cutsceneNpcWrap.classList.toggle('cutscene-portrait-wrap--speaking', !isPlayer);
    this.el.cutsceneNpcWrap.classList.toggle('cutscene-portrait-wrap--listening', isPlayer);
    this.el.cutscenePlayerWrap.classList.toggle('cutscene-portrait-wrap--speaking', isPlayer);
    this.el.cutscenePlayerWrap.classList.toggle('cutscene-portrait-wrap--listening', !isPlayer);

    const isLast = index >= script.lines.length - 1;
    this.el.cutsceneNextBtn.innerHTML = isLast
      ? 'Continue <kbd>Space</kbd>'
      : 'Next <kbd>Space</kbd>';
  }

  advanceCutscene() {
    if (!this._cutscene) return;
    this._cutscene.index += 1;
    if (this._cutscene.index >= this._cutscene.script.lines.length) {
      this.skipCutscene();
    } else {
      this._renderCutsceneLine();
    }
  }

  skipCutscene() {
    if (!this._cutscene) return;
    const cb = this._cutscene.onComplete;
    this._cutscene = null;
    this.el.cutsceneOverlay.classList.add('hidden');
    if (cb) cb();
  }

  isCutsceneOpen() {
    return !this.el.cutsceneOverlay.classList.contains('hidden');
  }

  updateHotbarBindings(bindings) {
    this._hotbarBinds = { ...DEFAULT_HOTBAR_BINDS, ...(bindings || {}) };
    const slotEls = [
      { id: 'slot1', slot: this.el.hpSlot, keyEl: this.el.key1 },
      { id: 'slot2', slot: this.el.mpSlot, keyEl: this.el.key2 },
      { id: 'slot3', slot: this.el.slot3, keyEl: this.el.key3 },
      { id: 'slot4', slot: this.el.slot4, keyEl: this.el.key4 },
      { id: 'slot5', slot: this.el.slot5, keyEl: this.el.key5 },
      { id: 'slot6', slot: this.el.slot6, keyEl: this.el.key6 },
      { id: 'slot7', slot: this.el.slot7, keyEl: this.el.key7 },
      { id: 'slot8', slot: this.el.slot8, keyEl: this.el.key8 },
    ];
    for (const item of slotEls) {
      const code = this._hotbarBinds[item.id];
      const shortLabel = formatBindingShort(code);
      const fullLabel = formatBindingFull(code);
      if (item.keyEl) {
        item.keyEl.textContent = shortLabel;
        item.keyEl.classList.toggle('slot-key--wide', shortLabel.length > 1);
      }
      if (item.slot && item.slot.dataset.baseTitle) {
        item.slot.title = `${item.slot.dataset.baseTitle} (${fullLabel})`;
      }
    }
  }

  _getKeybindSlotMeta(hero) {
    const isCorval = !hero || hero.id === 'corval';
    return [
      {
        id: 'slot1',
        name: 'Health Potion',
        sub: 'Restores 55% Max HP',
        iconClass: 'potion-icon potion-icon--hp',
      },
      {
        id: 'slot2',
        name: isCorval ? 'Mana Potion' : 'Sapphire Power Vial',
        sub: isCorval ? 'Restores MP & +2 SP' : 'Restores 55% MP',
        iconClass: 'potion-icon potion-icon--mp',
      },
      {
        id: 'slot3',
        name: isCorval ? 'Telekinetic Shove' : 'Deploy K-9',
        sub: isCorval ? 'Lvl 1 · Knockback & Break Grapple' : 'Lvl 1 · Steel Defender (28s)',
        iconClass: isCorval ? 'skill-icon skill-icon--shove' : 'skill-icon skill-icon--k9-deploy',
      },
      {
        id: 'slot4',
        name: isCorval ? 'Shield' : 'Ride & Fire',
        sub: isCorval ? 'Lvl 1 · 2-Hit Arcane Barrier' : 'Lvl 1 · Mount K-9 (13s)',
        iconClass: isCorval ? 'skill-icon skill-icon--shield' : 'skill-icon skill-icon--k9-ride',
      },
      {
        id: 'slot5',
        name: isCorval ? 'Wither and Bloom' : 'Double Tap',
        sub: isCorval ? 'Lvl 2 · Necrotic AoE + Heal' : 'Lvl 2 · 3-Round Burst',
        iconClass: isCorval ? 'skill-icon skill-icon--wither' : 'skill-icon skill-icon--double-tap',
      },
      {
        id: 'slot6',
        name: isCorval ? 'Misty Step' : 'Branding Shot',
        sub: isCorval ? 'Lvl 3 · Smoky Blink to Cursor' : 'Lvl 3 · Incendiary Brand Blast',
        iconClass: isCorval ? 'skill-icon skill-icon--misty' : 'skill-icon skill-icon--branding-shot',
      },
      {
        id: 'slot7',
        name: isCorval ? 'Metamagic Surge' : 'K-9 Repair & Jolt',
        sub: isCorval ? 'Lvl 4 · Twinned & Quickened' : 'Lvl 4 · Heal + Force Jolt',
        iconClass: isCorval ? 'skill-icon skill-icon--meta' : 'skill-icon skill-icon--field-repair',
      },
      {
        id: 'slot8',
        name: isCorval ? 'Enervation' : 'Conjure Barrage',
        sub: isCorval ? 'Lvl 5 · Necrotic Life-Drain' : 'Lvl 5 · 7-Slug Scattergun Cone',
        iconClass: isCorval ? 'skill-icon skill-icon--drain' : 'skill-icon skill-icon--barrage',
      },
    ];
  }

  _stopKeybindCapture() {
    if (!this._keybindState || !this._keybindState.cleanup) return;
    this._keybindState.cleanup();
    this._keybindState.cleanup = null;
    this._keybindState.listeningSlot = null;
  }

  _showKeybindStatus(message, isError = false) {
    if (!this.el.keybindsStatus) return;
    if (!message) {
      this.el.keybindsStatus.classList.add('hidden');
      this.el.keybindsStatus.classList.remove('keybinds-status--error');
      this.el.keybindsStatus.textContent = '';
      return;
    }
    this.el.keybindsStatus.textContent = message;
    this.el.keybindsStatus.classList.toggle('keybinds-status--error', isError);
    this.el.keybindsStatus.classList.remove('hidden');
  }

  _startKeybindCapture(slotId, slotName) {
    if (!this._keybindState) return;
    this._stopKeybindCapture();
    this._keybindState.listeningSlot = slotId;
    this._showKeybindStatus(
      `Press a key (1–0, etc.), Right-Click, or Wheel-Click to bind "${slotName}" — press Esc to cancel.`,
      false
    );
    this._renderKeybindsList();

    const applyBind = (code) => {
      if (code === 'Escape') {
        this._stopKeybindCapture();
        this._showKeybindStatus('', false);
        this._renderKeybindsList();
        return;
      }
      if (HARD_MAPPED_CODES.has(code)) {
        this._showKeybindStatus(
          'W, A, S, D, E, and Left-Click are hard-mapped and cannot be reassigned.',
          true
        );
        return;
      }
      this._stopKeybindCapture();
      if (this._keybindState && this._keybindState.onBind) {
        this._keybindState.bindings = this._keybindState.onBind(slotId, code);
      }
      this._showKeybindStatus(`Bound "${slotName}" to ${formatBindingFull(code)}.`, false);
      this._renderKeybindsList();
    };

    const onKeyDown = (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      applyBind(e.code);
    };

    const onMouseDown = (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.button === 0) {
        applyBind('MouseLeft');
      } else if (e.button === 1) {
        applyBind('MouseMiddle');
      } else if (e.button === 2) {
        applyBind('MouseRight');
      }
    };

    const onContextMenu = (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };

    const onAuxClick = (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('mousedown', onMouseDown, true);
    window.addEventListener('contextmenu', onContextMenu, true);
    window.addEventListener('auxclick', onAuxClick, true);

    this._keybindState.cleanup = () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('mousedown', onMouseDown, true);
      window.removeEventListener('contextmenu', onContextMenu, true);
      window.removeEventListener('auxclick', onAuxClick, true);
    };
  }

  _renderKeybindsList() {
    if (!this._keybindState || !this.el.keybindsList) return;
    const { bindings, hero, listeningSlot } = this._keybindState;
    const slots = this._getKeybindSlotMeta(hero);
    this.el.keybindsList.innerHTML = '';

    for (const meta of slots) {
      const isListening = listeningSlot === meta.id;
      const row = document.createElement('div');
      row.className = `keybind-row ${isListening ? 'keybind-row--listening' : ''}`;

      const info = document.createElement('div');
      info.className = 'keybind-info';

      const iconWrap = document.createElement('div');
      iconWrap.className = 'keybind-icon-wrap';
      const icon = document.createElement('span');
      icon.className = meta.iconClass;
      iconWrap.appendChild(icon);

      const text = document.createElement('div');
      text.className = 'keybind-text';
      const nameEl = document.createElement('span');
      nameEl.className = 'keybind-name';
      nameEl.textContent = meta.name;
      const subEl = document.createElement('span');
      subEl.className = 'keybind-sub';
      subEl.textContent = meta.sub;
      text.appendChild(nameEl);
      text.appendChild(subEl);

      info.appendChild(iconWrap);
      info.appendChild(text);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `keybind-btn ${isListening ? 'keybind-btn--listening' : ''}`;
      btn.dataset.slotId = meta.id;
      btn.textContent = isListening ? 'Press…' : formatBindingFull(bindings[meta.id]);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this._startKeybindCapture(meta.id, meta.name);
      });

      row.appendChild(info);
      row.appendChild(btn);
      this.el.keybindsList.appendChild(row);
    }
  }

  openKeybindsModal(bindings, hero, callbacks = {}) {
    this.toggleHeroModal(false);
    this.toggleSheetModal(false);
    this.closeBookModal();
    this.closeShopModal();
    this._stopKeybindCapture();

    this._keybindState = {
      bindings: { ...bindings },
      hero: hero || this._activeHero,
      listeningSlot: null,
      cleanup: null,
      onBind: callbacks.onBind,
      onReset: () => {
        this._stopKeybindCapture();
        if (callbacks.onReset) {
          this._keybindState.bindings = callbacks.onReset();
        }
        this._showKeybindStatus('Restored default hotbar keybinds (1–8).', false);
        this._renderKeybindsList();
      },
    };
    this._showKeybindStatus('', false);
    this._renderKeybindsList();
    this.el.keybindsModal.classList.remove('hidden');
  }

  closeKeybindsModal() {
    this._stopKeybindCapture();
    this._keybindState = null;
    if (this.el.keybindsModal) {
      this.el.keybindsModal.classList.add('hidden');
    }
  }

  isKeybindsModalOpen() {
    return Boolean(this.el.keybindsModal && !this.el.keybindsModal.classList.contains('hidden'));
  }

  isListeningForBind() {
    return Boolean(this._keybindState && this._keybindState.listeningSlot);
  }

  toggleSheetModal(force) {
    if (typeof force === 'boolean') {
      this.el.sheetModal.classList.toggle('hidden', !force);
    } else {
      this.el.sheetModal.classList.toggle('hidden');
    }
    if (this.isSheetModalOpen()) {
      this.toggleHeroModal(false);
      this.closeBookModal();
      this.closeShopModal();
      this.closeKeybindsModal();
      const card = this.el.sheetModal.querySelector('.sheet-card');
      if (card) card.scrollTop = 0;
    }
  }

  isSheetModalOpen() {
    return !this.el.sheetModal.classList.contains('hidden');
  }

  toggleHeroModal(force) {
    if (typeof force === 'boolean') {
      this.el.heroModal.classList.toggle('hidden', !force);
    } else {
      this.el.heroModal.classList.toggle('hidden');
    }
    if (this.isHeroModalOpen()) {
      this.toggleSheetModal(false);
      this.closeBookModal();
      this.closeShopModal();
      this.closeKeybindsModal();
    }
  }

  isHeroModalOpen() {
    return !this.el.heroModal.classList.contains('hidden');
  }

  isAnyModalOpen() {
    return (
      this.isHeroModalOpen() ||
      this.isSheetModalOpen() ||
      this.isBookModalOpen() ||
      this.isRiddleModalOpen() ||
      this.isShopModalOpen() ||
      this.isKeybindsModalOpen() ||
      this.isCutsceneOpen()
    );
  }
}
