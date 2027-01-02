import { getPortraitSpec, HERO_MANIFEST, ITEM_MANIFEST } from '../assets/tileManifest.js';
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
  'slot9',
  'slot10',
  'slot11',
  'slot12',
];

export const DEFAULT_HOTBAR_BINDS = {
  slot1: 'Digit1',
  slot2: 'Digit2',
  slot3: 'MouseRight',
  slot4: 'MouseMiddle',
  slot5: 'Digit3',
  slot6: 'Digit4',
  slot7: 'Digit5',
  slot8: 'Digit6',
  slot9: 'Digit7',
  slot10: 'Digit8',
  slot11: 'Digit9',
  slot12: 'Digit0',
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
 * Hotbar Keybinds modal, Orrin Glass Resurrection overlay, Portrait Cutscene overlay,
 * and Tactical Pause / Form Picker UI.
 */
export class HUD {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.el = {
      heroBadge: document.getElementById('hud-hero-badge'),
      floorBadge: document.getElementById('hud-floor-badge'),
      spPill: document.getElementById('hud-sp-pill'),
      sp: document.getElementById('hud-sp'),
      wsPill: document.getElementById('hud-ws-pill'),
      wsLabel: document.getElementById('hud-ws-label'),
      ws: document.getElementById('hud-ws'),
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
      tinyWsPanel: document.getElementById('tiny-ws-panel'),
      tinyPickRow: document.getElementById('tiny-ws-pick-row'),
      tinySpiderBtn: document.getElementById('btn-tiny-spider'),
      tinyRatBtn: document.getElementById('btn-tiny-rat'),
      tinyRevertBtn: document.getElementById('btn-tiny-revert'),
      tinyRevertIcon: document.getElementById('tiny-revert-icon'),
      tinyRevertLabel: document.getElementById('tiny-revert-label'),
      tinyRevertSub: document.getElementById('tiny-revert-sub'),
      tinyBarTrack: document.getElementById('tiny-bar-track'),
      tinyBarFill: document.getElementById('tiny-bar-fill'),
      tacticalBanner: document.getElementById('tactical-banner'),
      tacticalBannerTitle: document.getElementById('tactical-banner-title'),
      tacticalBannerSub: document.getElementById('tactical-banner-sub'),
      tacticalCancelBtn: document.getElementById('btn-tactical-cancel'),
      tacticalPicker: document.getElementById('tactical-picker'),
      tacticalPickerKicker: document.getElementById('tactical-picker-kicker'),
      tacticalPickerTitle: document.getElementById('tactical-picker-title'),
      tacticalPickerSub: document.getElementById('tactical-picker-sub'),
      tacticalPickerGrid: document.getElementById('tactical-picker-grid'),
      closePickerBtn: document.getElementById('btn-close-picker'),
      tomeHp: document.getElementById('tome-hp'),
      hpCur: document.getElementById('hud-hp-cur'),
      hpMax: document.getElementById('hud-hp-max'),
      tempHp: document.getElementById('hud-temp-hp'),
      tomeMp: document.getElementById('tome-mp'),
      mpCur: document.getElementById('hud-mp-cur'),
      mpMax: document.getElementById('hud-mp-max'),
      xpFill: document.getElementById('hud-xp-fill'),
      xpText: document.getElementById('hud-xp-text'),
      belt: document.querySelector('.belt'),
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
      key9: document.getElementById('belt-key-9'),
      key10: document.getElementById('belt-key-10'),
      key11: document.getElementById('belt-key-11'),
      key12: document.getElementById('belt-key-12'),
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
      slot9: document.getElementById('belt-slot-9'),
      slot9Icon: document.getElementById('belt-slot9-icon'),
      slot9Tag: document.getElementById('belt-slot9-tag'),
      slot10: document.getElementById('belt-slot-10'),
      slot10Icon: document.getElementById('belt-slot10-icon'),
      slot10Tag: document.getElementById('belt-slot10-tag'),
      slot11: document.getElementById('belt-slot-11'),
      slot11Icon: document.getElementById('belt-slot11-icon'),
      slot11Tag: document.getElementById('belt-slot11-tag'),
      slot12: document.getElementById('belt-slot-12'),
      slot12Icon: document.getElementById('belt-slot12-icon'),
      slot12Tag: document.getElementById('belt-slot12-tag'),
      cd3: document.getElementById('belt-cd-3'),
      cd4: document.getElementById('belt-cd-4'),
      cd5: document.getElementById('belt-cd-5'),
      cd6: document.getElementById('belt-cd-6'),
      cd7: document.getElementById('belt-cd-7'),
      cd8: document.getElementById('belt-cd-8'),
      cd9: document.getElementById('belt-cd-9'),
      cd10: document.getElementById('belt-cd-10'),
      cd11: document.getElementById('belt-cd-11'),
      cd12: document.getElementById('belt-cd-12'),
      lock3: document.getElementById('belt-lock-3'),
      lock4: document.getElementById('belt-lock-4'),
      lock5: document.getElementById('belt-lock-5'),
      lock6: document.getElementById('belt-lock-6'),
      lock7: document.getElementById('belt-lock-7'),
      lock8: document.getElementById('belt-lock-8'),
      lock9: document.getElementById('belt-lock-9'),
      lock10: document.getElementById('belt-lock-10'),
      lock11: document.getElementById('belt-lock-11'),
      lock12: document.getElementById('belt-lock-12'),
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
      riddleCrackBypass: document.getElementById('riddle-crack-bypass'),
      riddleCrackNote: document.getElementById('riddle-crack-note'),
      crackSpiderBtn: document.getElementById('btn-crack-spider'),
      crackRatBtn: document.getElementById('btn-crack-rat'),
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
      restModal: document.getElementById('rest-modal'),
      restQuestion: document.getElementById('rest-modal-question'),
      restDetails: document.getElementById('rest-modal-details'),
      restConfirmBtn: document.getElementById('btn-confirm-rest'),
      devBtn: document.getElementById('btn-dev'),
      devModal: document.getElementById('dev-modal'),
      devLockView: document.getElementById('dev-lock-view'),
      devToolsView: document.getElementById('dev-tools-view'),
      devPasscodeForm: document.getElementById('dev-passcode-form'),
      devPasscodeInput: document.getElementById('dev-passcode-input'),
      devPasscodeError: document.getElementById('dev-passcode-error'),
      devUnlockAllBtn: document.getElementById('btn-dev-unlock-all'),
      devUnlockAllPill: document.getElementById('dev-unlock-all-pill'),
      devRefillBtn: document.getElementById('btn-dev-refill'),
      devLevelUpBtn: document.getElementById('btn-dev-level-up'),
      devSuppliesBtn: document.getElementById('btn-dev-supplies'),
      devStatus: document.getElementById('dev-status'),
      devLockBtn: document.getElementById('btn-dev-lock'),
      devDoneBtn: document.getElementById('btn-dev-done'),
      devCloseBtn: document.getElementById('btn-close-dev'),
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
    this._devAuthenticated = false;
    this._devUnlockAll = false;

    this.el.restBtn.addEventListener('click', () => callbacks.onRest());
    if (this.el.restConfirmBtn) {
      this.el.restConfirmBtn.addEventListener('click', () => {
        if (callbacks.onConfirmRest) callbacks.onConfirmRest();
      });
    }
    const closeRestBtn = document.getElementById('btn-close-rest');
    if (closeRestBtn) closeRestBtn.addEventListener('click', () => this.closeRestModal());
    const cancelRestBtn = document.getElementById('btn-cancel-rest');
    if (cancelRestBtn) cancelRestBtn.addEventListener('click', () => this.closeRestModal());
    if (this.el.restModal) {
      this.el.restModal.addEventListener('click', (e) => {
        if (e.target === this.el.restModal) this.closeRestModal();
      });
    }

    if (this.el.devBtn) {
      this.el.devBtn.addEventListener('click', () => {
        if (callbacks.onOpenDev) callbacks.onOpenDev();
        else this.openDevModal();
      });
    }
    if (this.el.devCloseBtn) this.el.devCloseBtn.addEventListener('click', () => this.closeDevModal());
    if (this.el.devDoneBtn) this.el.devDoneBtn.addEventListener('click', () => this.closeDevModal());
    if (this.el.devModal) {
      this.el.devModal.addEventListener('click', (e) => {
        if (e.target === this.el.devModal) this.closeDevModal();
      });
    }
    if (this.el.devPasscodeForm) {
      this.el.devPasscodeForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const entered = (this.el.devPasscodeInput ? this.el.devPasscodeInput.value : '').trim();
        if (entered === '4348') {
          this._devAuthenticated = true;
          if (this.el.devPasscodeInput) this.el.devPasscodeInput.value = '';
          if (this.el.devPasscodeError) this.el.devPasscodeError.classList.add('hidden');
          this._syncDevModalView();
          this.setDevStatus('Console unlocked. Ready for playtesting.');
        } else {
          if (this.el.devPasscodeError) this.el.devPasscodeError.classList.remove('hidden');
          if (this.el.devPasscodeInput) {
            this.el.devPasscodeInput.select();
            this.el.devPasscodeInput.focus();
          }
        }
      });
    }
    if (this.el.devUnlockAllBtn) {
      this.el.devUnlockAllBtn.addEventListener('click', () => {
        if (callbacks.onDevToggleUnlockAll) callbacks.onDevToggleUnlockAll();
      });
    }
    if (this.el.devRefillBtn) {
      this.el.devRefillBtn.addEventListener('click', () => {
        if (callbacks.onDevRefill) callbacks.onDevRefill();
      });
    }
    if (this.el.devLevelUpBtn) {
      this.el.devLevelUpBtn.addEventListener('click', () => {
        if (callbacks.onDevLevelUp) callbacks.onDevLevelUp();
      });
    }
    if (this.el.devSuppliesBtn) {
      this.el.devSuppliesBtn.addEventListener('click', () => {
        if (callbacks.onDevGrantSupplies) callbacks.onDevGrantSupplies();
      });
    }
    if (this.el.devLockBtn) {
      this.el.devLockBtn.addEventListener('click', () => {
        this._devAuthenticated = false;
        this._syncDevModalView();
        if (this.el.devPasscodeInput) this.el.devPasscodeInput.focus();
      });
    }
    this.el.openBooksBtn.addEventListener('click', () => {
      if (callbacks.onOpenBooks) callbacks.onOpenBooks();
    });
    if (this.el.familiarBtn) {
      this.el.familiarBtn.addEventListener('click', () => {
        if (callbacks.onToggleFamiliar) callbacks.onToggleFamiliar();
      });
    }
    if (this.el.tinySpiderBtn) {
      this.el.tinySpiderBtn.addEventListener('click', () => {
        if (callbacks.onShiftTiny) callbacks.onShiftTiny('spider');
      });
    }
    if (this.el.tinyRatBtn) {
      this.el.tinyRatBtn.addEventListener('click', () => {
        if (callbacks.onShiftTiny) callbacks.onShiftTiny('rat');
      });
    }
    if (this.el.tinyRevertBtn) {
      this.el.tinyRevertBtn.addEventListener('click', () => {
        if (callbacks.onRevertTiny) callbacks.onRevertTiny();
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
    if (this.el.crackSpiderBtn) {
      this.el.crackSpiderBtn.addEventListener('click', () => {
        if (this._riddleState && this._riddleState.onCrackBypass) {
          this._riddleState.onCrackBypass('spider');
        }
      });
    }
    if (this.el.crackRatBtn) {
      this.el.crackRatBtn.addEventListener('click', () => {
        if (this._riddleState && this._riddleState.onCrackBypass) {
          this._riddleState.onCrackBypass('rat');
        }
      });
    }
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
    document.getElementById('belt-slot-9').addEventListener('click', () => callbacks.onCastSlot9 && callbacks.onCastSlot9());
    document.getElementById('belt-slot-10').addEventListener('click', () => callbacks.onCastSlot10 && callbacks.onCastSlot10());
    document.getElementById('belt-slot-11').addEventListener('click', () => callbacks.onCastSlot11 && callbacks.onCastSlot11());
    document.getElementById('belt-slot-12').addEventListener('click', () => callbacks.onCastSlot12 && callbacks.onCastSlot12());
    document.getElementById('belt-slot-e').addEventListener('click', () => callbacks.onInteract());

    if (this.el.tacticalCancelBtn) {
      this.el.tacticalCancelBtn.addEventListener('click', () => {
        if (this.callbacks.onCancelTactical) this.callbacks.onCancelTactical();
      });
    }
    if (this.el.closePickerBtn) {
      this.el.closePickerBtn.addEventListener('click', () => {
        if (this._tacticalPickerCancel) this._tacticalPickerCancel();
      });
    }
    if (this.el.tacticalPicker) {
      this.el.tacticalPicker.addEventListener('click', (e) => {
        if (e.target === this.el.tacticalPicker && this._tacticalPickerCancel) {
          this._tacticalPickerCancel();
        }
      });
      this.el.tacticalPicker.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (this._tacticalPickerCancel) this._tacticalPickerCancel();
      });
    }
  }

  renderHeroOptions(heroes, assets, activeHeroId) {
    this._heroOptions = heroes;
    this._heroAssets = assets;
    this._activeHeroId = activeHeroId;
    if (!this._previewHeroId || !heroes.some((h) => h.id === this._previewHeroId)) {
      this._previewHeroId = activeHeroId || (heroes[0] && heroes[0].id);
    }

    this.el.heroGrid.innerHTML = '';
    this.el.heroGrid.classList.add('hero-selector-layout');

    const rosterPane = document.createElement('div');
    rosterPane.className = 'hero-roster-pane';

    const rosterTitle = document.createElement('div');
    rosterTitle.className = 'hero-roster-title';
    rosterTitle.textContent = `Roster (${heroes.length})`;
    rosterPane.appendChild(rosterTitle);

    const rosterList = document.createElement('div');
    rosterList.className = 'hero-roster-list';
    rosterPane.appendChild(rosterList);

    const previewPane = document.createElement('div');
    previewPane.className = 'hero-preview-pane';

    this.el.heroGrid.appendChild(rosterPane);
    this.el.heroGrid.appendChild(previewPane);

    this._heroRosterList = rosterList;
    this._heroPreviewPane = previewPane;

    for (const hero of heroes) {
      const portraitSpec = getPortraitSpec(hero.id);
      const previewUrl = (portraitSpec && portraitSpec.path) || assets.getHeroPreviewDataUrl(hero.id);

      const item = document.createElement('button');
      item.type = 'button';
      item.className = `hero-roster-item ${hero.id === this._previewHeroId ? 'hero-roster-item--selected' : ''} ${hero.id === activeHeroId ? 'hero-roster-item--active' : ''}`;
      item.dataset.heroId = hero.id;
      item.innerHTML = `
        <div class="hero-roster-avatar">
          <img src="${previewUrl}" alt="${hero.fullName} portrait" class="hero-roster-avatar-img" />
        </div>
        <div class="hero-roster-meta">
          <div class="hero-roster-name">${hero.name}</div>
          <div class="hero-roster-role">${hero.roleTag || hero.classTitle}</div>
        </div>
      `;

      item.addEventListener('click', () => {
        this._previewHeroId = hero.id;
        this._renderHeroPreview();
      });
      item.addEventListener('dblclick', () => {
        this.callbacks.onSelectHero(hero.id);
      });

      rosterList.appendChild(item);
    }

    this._renderHeroPreview();
  }

  _renderHeroPreview() {
    if (!this._heroPreviewPane || !this._heroOptions) return;
    const hero =
      this._heroOptions.find((h) => h.id === this._previewHeroId) || this._heroOptions[0];
    if (!hero) return;

    const portraitSpec = getPortraitSpec(hero.id);
    const previewUrl =
      (portraitSpec && portraitSpec.path) ||
      (this._heroAssets ? this._heroAssets.getHeroPreviewDataUrl(hero.id) : '');

    if (this._heroRosterList) {
      this._heroRosterList.querySelectorAll('.hero-roster-item').forEach((btn) => {
        btn.classList.toggle('hero-roster-item--selected', btn.dataset.heroId === hero.id);
        btn.classList.toggle('hero-roster-item--active', btn.dataset.heroId === this._activeHeroId);
      });
    }

    const kitChips = (hero.hotbarSlots || [])
      .map(
        (slot) => `
        <span class="hero-kit-chip" title="${slot.title}">
          <span class="${slot.iconClass} hero-kit-icon" aria-hidden="true"></span>
          <span class="hero-kit-label">${slot.label}</span>
        </span>`
      )
      .join('');

    const familiarChip = hero.familiar
      ? `<span class="hero-stat hero-stat--familiar">Familiar: ${hero.familiar.name}</span>`
      : hero.utility
        ? `<span class="hero-stat hero-stat--utility">${hero.utility.chipLabel || hero.utility.name}</span>`
        : '';

    this._heroPreviewPane.innerHTML = `
      <div class="hero-preview-top">
        <div class="hero-preview-portrait-stage">
          <img src="${previewUrl}" alt="${hero.fullName} portrait" class="hero-preview-portrait" />
          <img src="./assets/ui/rpg_kit/hp-bar-1.png" alt="" aria-hidden="true" class="hero-preview-pedestal" />
        </div>
        <div class="hero-preview-heading">
          <div class="hero-preview-name">${hero.fullName}</div>
          <div class="hero-preview-class">${hero.classTitle}</div>
          <div class="hero-stats-row hero-stats-row--left">
            <span class="hero-stat hero-stat--hp">HP ${hero.stats.maxHp}</span>
            <span class="hero-stat hero-stat--mp">MP ${hero.stats.maxMp}</span>
            <span class="hero-stat">${hero.attack.name}</span>
            ${familiarChip}
          </div>
          <p class="hero-preview-bio">${hero.bio}</p>
        </div>
      </div>
      <div class="hero-preview-kit">
        <div class="hero-preview-kit-title">Abilities &amp; Kit</div>
        <div class="hero-kit-grid">${kitChips}</div>
      </div>
      <div class="hero-preview-actions">
        <button type="button" class="hero-choose-cta hero-preview-play-btn" data-hero-id="${hero.id}">
          Play as ${hero.name}
        </button>
      </div>
    `;

    const playBtn = this._heroPreviewPane.querySelector('.hero-preview-play-btn');
    if (playBtn) {
      playBtn.addEventListener('click', () => {
        this.callbacks.onSelectHero(hero.id);
      });
    }
  }

  setActiveHero(hero) {
    this._prev = {};
    this._activeHero = hero;
    this._activeHeroId = hero.id;
    this._previewHeroId = hero.id;

    this.el.heroBadge.textContent = hero.badgeTitle || `${hero.name} — ${hero.classTitle}`;
    this.el.spPill.classList.toggle('hidden', !(hero.stats && hero.stats.maxSp > 0));
    if (this.el.wsPill) {
      this.el.wsPill.classList.toggle('hidden', !(hero.stats && hero.stats.maxWildShapes > 0));
      this.el.wsPill.classList.toggle('stat-pill--ws-sparky', hero.id === 'crimson');
      if (this.el.wsLabel) {
        this.el.wsLabel.textContent = hero.wildShapeLabel || 'WS';
      }
      this.el.wsPill.title =
        hero.wildShapeTooltip ||
        'Wild Shape Charges — Recharges on Short Rest (1 use: Giant Constrictor Snake or Spider/Rat Crack Bypass; 2 uses: Fire, Earth, Water, or Air Elemental)';
    }

    const slotDomMap = {
      '3': { slot: this.el.slot3, icon: this.el.slot3Icon, tag: this.el.slot3Tag },
      '4': { slot: this.el.slot4, icon: this.el.slot4Icon, tag: this.el.slot4Tag },
      '5': { slot: this.el.slot5, icon: this.el.slot5Icon, tag: this.el.slot5Tag },
      '6': { slot: this.el.slot6, icon: this.el.slot6Icon, tag: this.el.slot6Tag },
      '7': { slot: this.el.slot7, icon: this.el.slot7Icon, tag: this.el.slot7Tag },
      '8': { slot: this.el.slot8, icon: this.el.slot8Icon, tag: this.el.slot8Tag },
      '9': { slot: this.el.slot9, icon: this.el.slot9Icon, tag: this.el.slot9Tag },
      '10': { slot: this.el.slot10, icon: this.el.slot10Icon, tag: this.el.slot10Tag },
      '11': { slot: this.el.slot11, icon: this.el.slot11Icon, tag: this.el.slot11Tag },
      '12': { slot: this.el.slot12, icon: this.el.slot12Icon, tag: this.el.slot12Tag },
    };

    const configuredNums = new Set();
    for (const cfg of hero.hotbarSlots || []) {
      const dom = slotDomMap[cfg.slotNum];
      if (!dom || !dom.slot) continue;
      configuredNums.add(cfg.slotNum);
      dom.slot.classList.remove('hidden');
      dom.slot.dataset.baseTitle = cfg.title.replace(/\s*\(\d+\)\s*$/, '');
      dom.icon.className = cfg.iconClass;
      dom.tag.textContent = cfg.label;
    }
    for (const [num, dom] of Object.entries(slotDomMap)) {
      if (!configuredNums.has(num) && dom.slot) {
        dom.slot.classList.add('hidden');
      }
    }
    if (this.el.belt) {
      this.el.belt.classList.toggle('belt--expanded', configuredNums.size > 6);
    }

    this.el.hpSlot.dataset.baseTitle = 'Drink Health Potion';
    this.el.mpSlot.dataset.baseTitle =
      hero.mpPotionTooltip || 'Drink Mana Potion — Restores 55% MP';
    this.updateHotbarBindings(this._hotbarBinds);

    this.el.controlsStrip.innerHTML =
      '<span><kbd>LMB</kbd> Fire</span><span><kbd>W</kbd> Move</span><span><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Disengage</span><span><kbd>E</kbd> Use</span><span><kbd>Shift</kbd> Pan</span><span><kbd>R</kbd> Rest</span>';

    if (this.el.familiarPanel) {
      const famSpec = hero.familiar || null;
      const utilSpec = !famSpec && hero.utility ? hero.utility : null;
      const qSpec = famSpec || utilSpec;
      this.el.familiarPanel.classList.toggle('hidden', !qSpec);
      this.el.familiarBtn.classList.toggle('familiar-btn--utility', Boolean(utilSpec));
      this.el.familiarBtn.classList.remove('familiar-btn--active', 'familiar-btn--utility-active', 'familiar-btn--cooling');
      if (famSpec) {
        this.el.familiarIcon.style.backgroundImage = famSpec.iconPath
          ? `url("${famSpec.iconPath}")`
          : '';
        this.el.familiarLabel.textContent = `Summon ${famSpec.name}`;
        this.el.familiarSub.textContent = `${famSpec.spellName || 'Familiar'} · 2m`;
        const desc = famSpec.description || famSpec.desc || 'Non-combat familiar companion.';
        this.el.familiarBtn.title = `${famSpec.spellName || 'Familiar'}: ${famSpec.name} — ${desc} (Q)`;
      } else if (utilSpec) {
        this.el.familiarIcon.style.backgroundImage = utilSpec.iconPath
          ? `url("${utilSpec.iconPath}")`
          : '';
        this.el.familiarLabel.textContent = utilSpec.buttonLabel || utilSpec.name;
        this.el.familiarSub.textContent = `${utilSpec.spellName || 'Utility'} · Safe`;
        const desc = utilSpec.description || utilSpec.desc || 'Non-combat hero utility.';
        this.el.familiarBtn.title = `${utilSpec.spellName || 'Utility'}: ${utilSpec.name} — ${desc} (Q)`;
      }
      if (this._prev) {
        this._prev.famKey = '';
      }
    }

    if (this.el.tinyWsPanel) {
      this.el.tinyWsPanel.classList.toggle('hidden', !hero.canCrackBypass);
      if (this._prev) {
        this._prev.tinyKey = '';
      }
    }

    // Sync active highlight & preview in Hero Selector modal
    this._renderHeroPreview();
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
    familiarCooldown = 0,
    summons = null,
    aberration = null,
    craftChannel = null
  ) {
    this._lastAberration = aberration;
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

    if (player.maxWildShapes > 0 && this.el.ws) {
      const wsStr = `${Math.floor(player.wildShapes)}/${player.maxWildShapes}`;
      if (prev.wsStr !== wsStr) {
        prev.wsStr = wsStr;
        this.el.ws.textContent = wsStr;
        if (this.el.wsPill) {
          this.el.wsPill.classList.toggle('stat-pill--ws-empty', player.wildShapes <= 0);
        }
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

    // Non-combat Familiar OR Hero Utility (Q) countdown / active buff state
    if (this.el.familiarPanel && player.hero && player.hero.familiar) {
      const famSpec = player.hero.familiar;
      const active = Boolean(familiar && !familiar.dead);
      const secLeft = active ? Math.ceil(familiar.life) : 0;
      const cdSec = !active && familiarCooldown > 0.05 ? Math.ceil(familiarCooldown) : 0;
      const famKey = `${famSpec.kind}|${active ? secLeft : -cdSec}`;
      if (prev.famKey !== famKey) {
        prev.famKey = famKey;
        this.el.familiarBtn.classList.toggle('familiar-btn--active', active);
        this.el.familiarBtn.classList.remove('familiar-btn--utility-active');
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
    } else if (this.el.familiarPanel && player.hero && player.hero.utility) {
      const utilSpec = player.hero.utility;
      const isCraft =
        utilSpec.kind === 'camp_cook' ||
        utilSpec.kind === 'field_alchemy' ||
        utilSpec.kind === 'goodberry_forage';
      const crafting = Boolean(isCraft && craftChannel);
      const remSec = crafting ? Math.max(0, Math.ceil(craftChannel.duration - craftChannel.elapsed)) : 0;
      const cdSec = !crafting && familiarCooldown > 0.05 ? Math.ceil(familiarCooldown) : 0;
      const famKey = `util:${utilSpec.kind}|${crafting ? `${craftChannel.recipe}:${remSec}` : -cdSec}`;
      if (prev.famKey !== famKey) {
        prev.famKey = famKey;
        this.el.familiarBtn.classList.remove('familiar-btn--active');
        this.el.familiarBtn.classList.toggle('familiar-btn--utility-active', crafting);
        this.el.familiarBtn.classList.toggle('familiar-btn--cooling', !crafting && cdSec > 0);
        if (crafting) {
          const shortTitle =
            craftChannel.recipe === 'hp_potion'
              ? 'Brewing HP'
              : craftChannel.recipe === 'mp_potion'
                ? 'Brewing MP'
                : craftChannel.recipe === 'goodberry'
                  ? 'Foraging'
                  : 'Cooking';
          this.el.familiarLabel.textContent = `${shortTitle} · ${remSec}s`;
          this.el.familiarSub.textContent = 'Q or Move to cancel';
          this.el.familiarBarTrack.classList.remove('hidden');
          const pct = Math.max(0, Math.min(100, (craftChannel.elapsed / Math.max(1, craftChannel.duration)) * 100));
          this.el.familiarBarFill.style.width = `${pct.toFixed(1)}%`;
        } else if (cdSec > 0) {
          const cdFmt =
            cdSec >= 60 ? `${Math.floor(cdSec / 60)}:${String(cdSec % 60).padStart(2, '0')}` : `${cdSec}s`;
          this.el.familiarLabel.textContent = `${utilSpec.buttonLabel || utilSpec.name} (${cdFmt})`;
          this.el.familiarSub.textContent =
            utilSpec.kind === 'field_alchemy'
              ? 'Cooling alembics…'
              : utilSpec.kind === 'goodberry_forage'
                ? 'Re-sprouting herbs…'
                : 'Resting hearth…';
          this.el.familiarBarTrack.classList.add('hidden');
        } else {
          this.el.familiarLabel.textContent = utilSpec.buttonLabel || utilSpec.name;
          this.el.familiarSub.textContent =
            utilSpec.kind === 'field_alchemy'
              ? '20s · HP or MP Vial'
              : utilSpec.kind === 'goodberry_forage'
                ? '15s · Heal 40% HP'
                : '20s · +1 Ration';
          this.el.familiarBarTrack.classList.add('hidden');
        }
      }
    }

    // Persistent Tiny Beast Wild Shape (Spider / Rat) panel & Form HP bar
    if (this.el.tinyWsPanel && player.hero && player.hero.canCrackBypass) {
      const isTiny = player.isTinyWildShaped;
      const formHp = Math.ceil(player.wildShapeHp || 0);
      const formMax = Math.max(1, Math.ceil(player.wildShapeMaxHp || 1));
      const hasWs = !(player.maxWildShapes > 0) || player.wildShapes >= 1;
      const tinyKey = `${isTiny ? player.wildShapeForm : 'off'}|${formHp}/${formMax}|${hasWs ? 1 : 0}`;
      if (prev.tinyKey !== tinyKey) {
        prev.tinyKey = tinyKey;
        if (this.el.tinyPickRow) this.el.tinyPickRow.classList.toggle('hidden', isTiny);
        if (this.el.tinyRevertBtn) this.el.tinyRevertBtn.classList.toggle('hidden', !isTiny);
        if (this.el.tinyBarTrack) this.el.tinyBarTrack.classList.toggle('hidden', !isTiny);
        if (isTiny) {
          const isRat = player.isTinyRat;
          if (this.el.tinyRevertIcon) {
            this.el.tinyRevertIcon.style.backgroundImage = isRat
              ? 'url("./assets/sprites/Rat-Token.png")'
              : 'url("./assets/sprites/Spider-Token.png")';
          }
          if (this.el.tinyRevertLabel) {
            this.el.tinyRevertLabel.textContent = `${isRat ? 'Tiny Rat' : 'Tiny Spider'} · ${formHp}/${formMax}`;
          }
          if (this.el.tinyRevertSub) {
            this.el.tinyRevertSub.textContent = '68% Evade · Revert';
          }
          if (this.el.tinyBarFill) {
            const pct = Math.max(0, Math.min(100, (formHp / formMax) * 100));
            this.el.tinyBarFill.style.width = `${pct.toFixed(1)}%`;
          }
        } else {
          if (this.el.tinySpiderBtn) this.el.tinySpiderBtn.disabled = !hasWs;
          if (this.el.tinyRatBtn) this.el.tinyRatBtn.disabled = !hasWs;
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
    if (this.el.tempHp) {
      const tempHpVal = Math.ceil(player.tempHp || 0);
      if (prev.tempHpVal !== tempHpVal) {
        prev.tempHpVal = tempHpVal;
        this.el.tempHp.textContent = `+${tempHpVal}`;
        this.el.tempHp.classList.toggle('hidden', tempHpVal <= 0);
      }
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

    // Live ability cooldowns, active buff glows, and level-lock overlays (data-driven per hero)
    const hotbarSlots = (player.hero && player.hero.hotbarSlots) || [];
    for (const cfg of hotbarSlots) {
      const key = String(cfg.slotNum);
      const slotEl = this.el[`slot${key}`];
      const cdEl = this.el[`cd${key}`];
      const lockEl = this.el[`lock${key}`];
      if (!slotEl || !cdEl) continue;
      const cdVal = cfg.cooldownKey ? player.getCooldown(cfg.cooldownKey) : 0;
      const active = cfg.activeKey
        ? player.isStateActive(cfg.activeKey, companion, summons, this._lastAberration || null)
        : false;
      this._syncCooldown(key, slotEl, cdEl, cdVal, active);
      const unlocked = cfg.abilityId ? player.isAbilityUnlocked(cfg.abilityId) : true;
      const reqLvl = cfg.abilityId ? player.getAbilityUnlockLevel(cfg.abilityId) : 1;
      this._syncLock(key, slotEl, lockEl, unlocked, reqLvl);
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
    if (player.maxWildShapes > 0) {
      const wsTitle = hero.wildShapeLabel ? `${hero.wildShapeLabel} Charges` : 'Wild Shapes';
      const wsClass = hero.id === 'crimson' ? 'sheet-stat-chip--sparky' : 'sheet-stat-chip--ws';
      statChips.push(
        `<span class="sheet-stat-chip ${wsClass}">${wsTitle} <strong>${player.wildShapes} / ${player.maxWildShapes}</strong></span>`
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
        const unlocked = Boolean(player.devUnlockAll) || player.level >= reqLvl;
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
    const canBypass = Boolean(player && player.hero && player.hero.canCrackBypass);
    const isIlliterate = Boolean(player && player.hero && player.hero.illiterate);

    this.el.riddleKicker.textContent = isSecret
      ? 'Ancient Avowed Secret Passage · Candlekeep'
      : 'Ancient Avowed Ward · Candlekeep Archive';
    this.el.riddleTitle.textContent = isSecret
      ? `Secret Passage — ${lock.roomName}`
      : `Warded Chamber — ${lock.roomName}`;

    if (isIlliterate) {
      this.el.riddleInscription.textContent =
        'Carved Avowed script spans the stone archway. Solana has no use for the written tongue of cities—yet her sharp hermit’s eyes catch a narrow mortar seam beside the frame.';
      this.el.riddlePrompt.textContent =
        '“~~~ ⟁ 𐌀 ⧖ ⟐ ~~~”  (Unreadable Avowed script — slip through the mortar crack in beast form, or choose blindly below.)';
    } else {
      this.el.riddleInscription.textContent = lock.riddle.inscription;
      this.el.riddlePrompt.textContent = lock.riddle.prompt;
    }

    if (this.el.riddleCrackBypass) {
      this.el.riddleCrackBypass.classList.toggle('hidden', !canBypass);
      const usesWs = Boolean(player && player.maxWildShapes > 0);
      const hasWs = !usesWs || player.wildShapes >= 1;
      if (this.el.riddleCrackNote && canBypass) {
        if (player.isTinyWildShaped) {
          this.el.riddleCrackNote.textContent = `${player.hero.name} is already in Tiny Beast form! Close this prompt and walk straight through the highlighted Wall Crack beside the door.`;
        } else if (usesWs && !hasWs) {
          this.el.riddleCrackNote.textContent = `${player.hero.name} has 0 Wild Shape charges left (${player.wildShapes}/${player.maxWildShapes}). Take a Short Rest (R) to recharge, or guess the ward below.`;
        } else if (usesWs) {
          this.el.riddleCrackNote.textContent = `${player.hero.name} can spend 1 Wild Shape (${player.wildShapes}/${player.maxWildShapes} left) to stay in Tiny Spider or Rat form — walk straight through the highlighted Wall Crack beside this door or scuttle under furniture (T to revert).`;
        } else {
          this.el.riddleCrackNote.textContent = `${player.hero.name} can Wild Shape into a tiny Spider or Rat and walk through the highlighted Wall Crack beside this door.`;
        }
      }
      if (this.el.crackSpiderBtn) {
        this.el.crackSpiderBtn.disabled = !hasWs;
        this.el.crackSpiderBtn.textContent = usesWs
          ? hasWs
            ? 'Wild Shape: Spider (1 WS)'
            : 'Spider (0 WS Left)'
          : 'Wild Shape: Spider';
      }
      if (this.el.crackRatBtn) {
        this.el.crackRatBtn.disabled = !hasWs;
        this.el.crackRatBtn.textContent = usesWs
          ? hasWs
            ? 'Wild Shape: Rat (1 WS)'
            : 'Rat (0 WS Left)'
          : 'Wild Shape: Rat';
      }
    }

    this.el.riddleFeedback.classList.add('hidden');
    this.el.riddleFeedback.textContent = '';

    this.el.riddleChoices.innerHTML = '';
    lock.riddle.choices.forEach((choiceText, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `riddle-choice-btn ${isIlliterate ? 'riddle-choice-btn--dim' : ''}`;
      btn.textContent = isIlliterate ? `Guess Blindly: ${choiceText}` : choiceText;
      btn.addEventListener('click', () => {
        if (this._riddleState && this._riddleState.onAnswer) {
          this._riddleState.onAnswer(idx);
        }
      });
      this.el.riddleChoices.appendChild(btn);
    });

    const tomeCount = (player.recoveredTomes || []).length;
    this.el.riddleBooksBtn.textContent = isIlliterate
      ? `Pack Volumes (${tomeCount})`
      : `Consult Recovered Books (${tomeCount})`;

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
    const isIlliterate = Boolean(player && player.hero && player.hero.illiterate);
    this._bookIlliterate = isIlliterate;
    this._bookPeekOoc = false;
    this.el.bookEmptyState.classList.toggle('hidden', hasTomes);
    this.el.bookReaderLayout.classList.toggle('hidden', !hasTomes);

    if (hasTomes) {
      const initial =
        tomes.find((t) => t.id === selectedTomeId) || tomes[tomes.length - 1];
      this._renderBookSidebar(tomes, initial.id, isIlliterate);
      this._renderBookPage(initial, isIlliterate, false);
    }

    // Do NOT close an active riddle modal so players can read clues right over it!
    this.toggleHeroModal(false);
    this.toggleSheetModal(false);
    this.el.bookModal.classList.remove('hidden');
  }

  _getIlliterateBookLabel(tome, index) {
    const colorNames = {
      book_black: 'Dark-Bound Volume',
      book_blue: 'Indigo-Bound Volume',
      book_brown: 'Weathered Leather Volume',
      book_green: 'Moss-Bound Volume',
      book_purple: 'Violet-Bound Volume',
      book_red: 'Crimson-Bound Volume',
      book_yellow: 'Ochre-Marked Volume',
    };
    return `${colorNames[tome.color] || 'Unreadable Volume'} (#${index + 1})`;
  }

  _renderBookSidebar(tomes, activeId, isIlliterate = false) {
    this.el.bookList.innerHTML = '';
    tomes.forEach((tome, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `book-list-item ${tome.id === activeId ? 'book-list-item--active' : ''}`;
      const coverUrl = getBookCoverUrl(tome.color);
      const displayTitle = isIlliterate ? this._getIlliterateBookLabel(tome, idx) : tome.title;
      btn.innerHTML = `
        <span class="book-cover-icon" style="background-image:url('${coverUrl}')" aria-hidden="true"></span>
        <span class="book-list-title">${displayTitle}</span>
      `;
      btn.addEventListener('click', () => {
        this._bookPeekOoc = false;
        this._renderBookSidebar(tomes, tome.id, isIlliterate);
        this._renderBookPage(tome, isIlliterate, false);
      });
      this.el.bookList.appendChild(btn);
    });
  }

  _renderBookPage(tome, isIlliterate = false, peekOoc = false) {
    const coverUrl = getBookCoverUrl(tome.color);
    this.el.bookPageCover.style.backgroundImage = `url('${coverUrl}')`;

    if (isIlliterate && !peekOoc) {
      this.el.bookPageTitle.textContent = 'Unreadable Script (Gathered for Aivenmore)';
      this.el.bookPageNote.textContent =
        'Three centuries in Cloakwood Forest taught Solana every language of root and beast, yet she never cared for written words.';
      this.el.bookPageBody.innerHTML = `
        <p class="book-illiterate-scribble">⟁ ~~~ 𐌀 ⧖ ⟐ ~~~~ ✧ ⟁ 𐌔 ~~~ ⧖ ⟐</p>
        <p class="book-illiterate-scribble">~~~~ ⟐ 𐌂 ~~~ ⟁ ⧖ ~~~~ 𐌕 ⟐ ~~~ ⟁</p>
        <p class="book-illiterate-quip"><em>Solana turns a fragile page, studying the rows of dark ink as one might trace wind-carved bark, then closes the cover with a quiet sigh. True memory lives in roots and stone—not pressed parchment.</em></p>
      `;
      const peekBtn = document.createElement('button');
      peekBtn.type = 'button';
      peekBtn.className = 'stone-btn book-ooc-peek-btn';
      peekBtn.textContent = 'Peek at Candlekeep Lore (Out of Character)';
      peekBtn.addEventListener('click', () => {
        this._bookPeekOoc = true;
        this._renderBookPage(tome, isIlliterate, true);
      });
      this.el.bookPageBody.appendChild(peekBtn);
      const pane = this.el.bookPageBody.parentElement;
      if (pane) pane.scrollTop = 0;
      return;
    }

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
    if (isIlliterate && peekOoc) {
      const hideBtn = document.createElement('button');
      hideBtn.type = 'button';
      hideBtn.className = 'stone-btn book-ooc-peek-btn';
      hideBtn.textContent = 'Return to Solana’s View';
      hideBtn.addEventListener('click', () => {
        this._bookPeekOoc = false;
        this._renderBookPage(tome, isIlliterate, false);
      });
      this.el.bookPageBody.appendChild(hideBtn);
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
      { id: 'slot9', slot: this.el.slot9, keyEl: this.el.key9 },
      { id: 'slot10', slot: this.el.slot10, keyEl: this.el.key10 },
      { id: 'slot11', slot: this.el.slot11, keyEl: this.el.key11 },
      { id: 'slot12', slot: this.el.slot12, keyEl: this.el.key12 },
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
    const activeHero = hero || HERO_MANIFEST.corval;
    const baseSlots = [
      {
        id: 'slot1',
        name: 'Health Potion',
        sub: 'Restores 55% Max HP',
        iconClass: 'potion-icon potion-icon--hp',
      },
      {
        id: 'slot2',
        name: activeHero.mpPotionName || 'Mana Potion',
        sub: activeHero.mpPotionSub || 'Restores 55% MP',
        iconClass: 'potion-icon potion-icon--mp',
      },
    ];
    const abilitySlots = (activeHero.hotbarSlots || []).map((cfg) => ({
      id: `slot${cfg.slotNum}`,
      name: cfg.keybindName || cfg.label || `Ability ${cfg.slotNum}`,
      sub: cfg.keybindSub || cfg.title || '',
      iconClass: cfg.iconClass || 'skill-icon',
    }));
    return [...baseSlots, ...abilitySlots];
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

  openRestModal(roomName, player) {
    if (!this.el.restModal) return;
    const place = roomName || 'this chamber';
    if (this.el.restQuestion) {
      this.el.restQuestion.textContent = `Would you like to rest in “${place}”?`;
    }
    if (this.el.restDetails && player) {
      const util = player.hero && player.hero.utility;
      const isChef = Boolean(util && util.kind === 'chef_treat');
      const spText =
        player.maxSp > 0
          ? ', Sorcery Points,'
          : player.maxWildShapes > 0
            ? `, ${(player.hero && player.hero.wildShapeLabel) || 'Wild Shape'} charges,`
            : '';
      const chefText = isChef
        ? ` Also cooks a Replenishing Meal for +${(util.restTempHpBase || 24) + (player.level - 1) * (util.restTempHpPerLevel || 5)} Temp HP & Well-Fed (60s).`
        : '';
      this.el.restDetails.textContent =
        `Consumes 1 Travel Ration (${player.rations} remaining) to restore full Health, Mana${spText} and ability cooldowns.${chefText}`;
    }
    this.toggleHeroModal(false);
    this.toggleSheetModal(false);
    this.closeBookModal();
    this.closeShopModal();
    this.closeKeybindsModal();
    this.el.restModal.classList.remove('hidden');
  }

  closeRestModal() {
    if (this.el.restModal) {
      this.el.restModal.classList.add('hidden');
    }
  }

  isRestModalOpen() {
    return Boolean(this.el.restModal && !this.el.restModal.classList.contains('hidden'));
  }

  showTacticalBanner(title, subtitle = 'Left-Click to Cast · Right-Click / Esc to Cancel') {
    if (!this.el.tacticalBanner) return;
    if (this.el.tacticalBannerTitle) this.el.tacticalBannerTitle.textContent = title || 'Tactical Cast';
    if (this.el.tacticalBannerSub) this.el.tacticalBannerSub.textContent = subtitle;
    this.el.tacticalBanner.classList.remove('hidden');
  }

  hideTacticalBanner() {
    if (this.el.tacticalBanner) {
      this.el.tacticalBanner.classList.add('hidden');
    }
  }

  openTacticalPicker({ kicker, title, subtitle, options = [], onSelect, onCancel }) {
    if (!this.el.tacticalPicker || !this.el.tacticalPickerGrid) return;
    this._tacticalPickerOptions = options;
    this._tacticalPickerSelect = onSelect || null;
    this._tacticalPickerCancel = onCancel || null;

    if (this.el.tacticalPickerKicker) {
      this.el.tacticalPickerKicker.textContent = kicker || 'TACTICAL PAUSE · CHOOSE FORM';
    }
    if (this.el.tacticalPickerTitle) {
      this.el.tacticalPickerTitle.textContent = title || 'Choose Form';
    }
    if (this.el.tacticalPickerSub) {
      this.el.tacticalPickerSub.textContent =
        subtitle || 'Click a card or press its number key · Right-Click or Esc to cancel.';
    }

    this.el.tacticalPickerGrid.innerHTML = '';
    options.forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const toneClass =
        opt.kind === 'revert'
          ? 'tactical-option-card--revert'
          : opt.tone === 'nature'
            ? 'tactical-option-card--nature'
            : '';
      btn.className = `tactical-option-card ${toneClass}`.trim();
      btn.disabled = Boolean(opt.disabled);

      const keyNum = opt.hotkey || String(idx + 1);
      if (opt.kind === 'revert') {
        btn.innerHTML = `
          <div>
            <div class="tactical-option-title">${opt.title}</div>
            <div class="tactical-option-desc">${opt.desc || ''}</div>
          </div>
          <span class="tactical-option-cost">${opt.cost || 'Free'} · [${keyNum}]</span>
        `;
      } else {
        const npcAsset =
          opt.spriteKey && this._heroAssets && this._heroAssets.getNpc
            ? this._heroAssets.getNpc(opt.spriteKey)
            : null;
        const imgHtml =
          !npcAsset && opt.iconPath
            ? `<img class="tactical-option-token" src="${opt.iconPath}" alt="${opt.title}" />`
            : '';
        btn.innerHTML = `
          <span class="tactical-option-key">${keyNum}</span>
          <div class="tactical-option-top">
            ${imgHtml}
            <div>
              <div class="tactical-option-title">${opt.title}</div>
              ${opt.tag ? `<div class="tactical-option-tag">${opt.tag}</div>` : ''}
              ${opt.cost ? `<span class="tactical-option-cost">${opt.cost}</span>` : ''}
            </div>
          </div>
          <p class="tactical-option-desc">${opt.desc || ''}</p>
        `;
        if (npcAsset && npcAsset.img) {
          const topEl = btn.querySelector('.tactical-option-top');
          const c = document.createElement('canvas');
          c.width = 100;
          c.height = 100;
          c.className = 'tactical-option-token';
          c.setAttribute('aria-hidden', 'true');
          const cctx = c.getContext('2d');
          const crop = npcAsset.crop;
          const sx = crop ? crop.x : 0;
          const sy = crop ? crop.y : 0;
          const sw = crop ? crop.w : npcAsset.img.naturalWidth || npcAsset.img.width;
          const sh = crop ? crop.h : npcAsset.img.naturalHeight || npcAsset.img.height;
          cctx.drawImage(npcAsset.img, sx, sy, sw, sh, 4, 4, 92, 92);
          if (topEl) topEl.insertBefore(c, topEl.firstChild);
        }
      }

      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        const cb = this._tacticalPickerSelect;
        this.closeTacticalPicker();
        if (cb) cb(opt.id);
      });
      this.el.tacticalPickerGrid.appendChild(btn);
    });

    this.toggleHeroModal(false);
    this.toggleSheetModal(false);
    this.closeBookModal();
    this.closeShopModal();
    this.closeKeybindsModal();
    this.closeRestModal();
    this.closeDevModal();
    this.el.tacticalPicker.classList.remove('hidden');
  }

  selectTacticalPickerIndex(index) {
    if (!this.isTacticalPickerOpen() || !this._tacticalPickerOptions) return false;
    const opt = this._tacticalPickerOptions[index];
    if (!opt || opt.disabled) return false;
    const cb = this._tacticalPickerSelect;
    this.closeTacticalPicker();
    if (cb) cb(opt.id);
    return true;
  }

  closeTacticalPicker() {
    if (this.el.tacticalPicker) {
      this.el.tacticalPicker.classList.add('hidden');
    }
    this._tacticalPickerOptions = null;
    this._tacticalPickerSelect = null;
    this._tacticalPickerCancel = null;
  }

  isTacticalPickerOpen() {
    return Boolean(this.el.tacticalPicker && !this.el.tacticalPicker.classList.contains('hidden'));
  }

  _syncDevModalView() {
    if (this.el.devLockView) {
      this.el.devLockView.classList.toggle('hidden', this._devAuthenticated);
    }
    if (this.el.devToolsView) {
      this.el.devToolsView.classList.toggle('hidden', !this._devAuthenticated);
    }
    if (this.el.devUnlockAllBtn) {
      this.el.devUnlockAllBtn.classList.toggle('dev-tool-btn--active', this._devUnlockAll);
    }
    if (this.el.devUnlockAllPill) {
      this.el.devUnlockAllPill.textContent = this._devUnlockAll ? 'ON' : 'OFF';
      this.el.devUnlockAllPill.classList.toggle('dev-pill--on', this._devUnlockAll);
    }
    if (this.el.devBtn) {
      this.el.devBtn.classList.toggle('stone-btn--dev-active', this._devUnlockAll);
    }
  }

  syncDevState(devUnlockAll) {
    this._devUnlockAll = Boolean(devUnlockAll);
    this._syncDevModalView();
  }

  setDevStatus(msg) {
    if (!this.el.devStatus) return;
    if (!msg) {
      this.el.devStatus.classList.add('hidden');
      this.el.devStatus.textContent = '';
    } else {
      this.el.devStatus.textContent = msg;
      this.el.devStatus.classList.remove('hidden');
    }
  }

  openDevModal() {
    if (!this.el.devModal) return;
    this.toggleHeroModal(false);
    this.toggleSheetModal(false);
    this.closeBookModal();
    this.closeShopModal();
    this.closeKeybindsModal();
    this.closeRestModal();
    if (this.el.devPasscodeError) this.el.devPasscodeError.classList.add('hidden');
    if (this.el.devPasscodeInput) this.el.devPasscodeInput.value = '';
    this._syncDevModalView();
    this.el.devModal.classList.remove('hidden');
    if (!this._devAuthenticated && this.el.devPasscodeInput) {
      setTimeout(() => {
        if (this.el.devPasscodeInput) this.el.devPasscodeInput.focus();
      }, 20);
    }
  }

  closeDevModal() {
    if (this.el.devModal) {
      this.el.devModal.classList.add('hidden');
    }
    if (this.el.devPasscodeError) this.el.devPasscodeError.classList.add('hidden');
  }

  isDevModalOpen() {
    return Boolean(this.el.devModal && !this.el.devModal.classList.contains('hidden'));
  }

  isAnyModalOpen() {
    return (
      this.isHeroModalOpen() ||
      this.isSheetModalOpen() ||
      this.isBookModalOpen() ||
      this.isRiddleModalOpen() ||
      this.isShopModalOpen() ||
      this.isKeybindsModalOpen() ||
      this.isRestModalOpen() ||
      this.isDevModalOpen() ||
      this.isCutsceneOpen() ||
      this.isTacticalPickerOpen()
    );
  }
}
