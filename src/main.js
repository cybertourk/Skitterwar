import { Game } from './game/Game.js';

const barFill = document.getElementById('loading-bar-fill');
const statusEl = document.getElementById('loading-status');
const errorEl = document.getElementById('loading-error');
const retryBtn = document.getElementById('btn-loading-retry');

if (retryBtn) {
  retryBtn.addEventListener('click', () => window.location.reload());
}

function showBootError(message) {
  if (statusEl) statusEl.textContent = 'Unable to start Skitterwar.';
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.classList.remove('hidden');
  }
  if (retryBtn) retryBtn.classList.remove('hidden');
}

const game = new Game();
game
  .init((loaded, total) => {
    const pct = total > 0 ? Math.round((loaded / total) * 100) : 0;
    if (barFill) barFill.style.width = `${pct}%`;
    if (statusEl) {
      statusEl.textContent =
        loaded >= total
          ? 'Generating Candlekeep lower levels…'
          : `Loading dungeon assets (${loaded} / ${total})…`;
    }
  })
  .catch((err) => {
    console.error('Failed to initialize Skitterwar:', err);
    showBootError(err && err.message ? err.message : String(err));
  });
