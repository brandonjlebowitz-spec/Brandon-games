// ─── Bootstrap ───────────────────────────────────────────────

let state = null;

function onUpdate() {
  renderAll(state);
}

function startGame(mode, difficulty) {
  const humanPlayer = 'white';
  const diff = mode === 'tutorial' ? 'easy' : (difficulty || 'medium');
  state = createInitialState(mode, humanPlayer, diff);

  document.getElementById('mode-select-overlay').style.display = 'none';
  document.getElementById('winner-overlay').classList.add('hidden');
  document.getElementById('btn-new-game').classList.remove('hidden');

  // Show/hide tutorial panel
  const tutPanel = document.getElementById('tutorial-panel');
  if (mode === 'tutorial') {
    tutPanel.classList.remove('hidden');
  } else {
    tutPanel.classList.add('hidden');
  }

  state.statusMessage = mode === 'pvp'
    ? "White's turn — roll the dice!"
    : "Your turn (White) — roll the dice!";

  renderAll(state);

  if (mode === 'tutorial') {
    updateTutorialHint(state, 'start');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initBoard();

  // ── Mode selection ──────────────────────────────────────────
  const modeBox       = document.getElementById('mode-select-box');
  const diffBox       = document.getElementById('difficulty-box');

  document.getElementById('btn-pvp').addEventListener('click', () => startGame('pvp'));

  document.getElementById('btn-tutorial').addEventListener('click', () => startGame('tutorial'));

  document.getElementById('btn-pvc').addEventListener('click', () => {
    modeBox.style.display = 'none';
    diffBox.style.display = 'flex';
  });

  document.getElementById('btn-back-mode').addEventListener('click', () => {
    diffBox.style.display = 'none';
    modeBox.style.display = 'flex';
  });

  document.getElementById('btn-easy').addEventListener('click',   () => startGame('pvc', 'easy'));
  document.getElementById('btn-medium').addEventListener('click', () => startGame('pvc', 'medium'));
  document.getElementById('btn-hard').addEventListener('click',   () => startGame('pvc', 'hard'));

  // ── New Game (same mode + difficulty) ───────────────────────
  document.getElementById('btn-new-game').addEventListener('click', () => {
    if (!state) return;
    if (typeof stopVictoryAnimation === 'function') stopVictoryAnimation();
    resetGame(state);
    document.getElementById('winner-overlay').classList.add('hidden');
    state.statusMessage = state.mode === 'pvp'
      ? "White's turn — roll the dice!"
      : "Your turn (White) — roll the dice!";
    renderAll(state);
    updateTutorialHint(state, 'start');
  });

  // ── Winner overlay ──────────────────────────────────────────
  document.getElementById('btn-play-again').addEventListener('click', () => {
    if (!state) return;
    if (typeof stopVictoryAnimation === 'function') stopVictoryAnimation();
    resetGame(state);
    document.getElementById('winner-overlay').classList.add('hidden');
    state.statusMessage = state.mode === 'pvp'
      ? "White's turn — roll the dice!"
      : "Your turn (White) — roll the dice!";
    renderAll(state);
    updateTutorialHint(state, 'start');
  });

  document.getElementById('btn-change-mode').addEventListener('click', () => {
    document.getElementById('winner-overlay').classList.add('hidden');
    const overlay = document.getElementById('mode-select-overlay');
    overlay.style.display = 'flex';
    modeBox.style.display = 'flex';
    diffBox.style.display = 'none';
  });

  _setupDeferredInput();
});

function _setupDeferredInput() {
  const boardSvg = document.getElementById('board');
  const rollBtn  = document.getElementById('btn-roll');

  boardSvg.addEventListener('click', (e) => {
    if (!state || state.phase !== 'moving') return;
    if ((state.mode === 'pvc' || state.mode === 'tutorial') && state.currentPlayer !== state.humanPlayer) return;

    const target = e.target.closest('[data-point]');
    if (!target) return;

    const raw = target.getAttribute('data-point');

    if (raw === 'bearoff') {
      state.lastMove = null; // clear computer highlight on human move
      handleDestClick(state, 'bearoff', onUpdate);
      return;
    }

    if (raw === 'bar') {
      handleBarClick(state, onUpdate);
      return;
    }

    const pointIdx = parseInt(raw, 10);
    if (!isNaN(pointIdx)) {
      handlePointClick(state, pointIdx, onUpdate);
    }
  });

  rollBtn.addEventListener('click', () => {
    if (!state || state.phase !== 'rolling') return;
    if ((state.mode === 'pvc' || state.mode === 'tutorial') && state.currentPlayer !== state.humanPlayer) return;

    state.lastMove = null; // clear last-move highlight on new roll
    state.dice  = rollDice();
    state.phase = 'moving';

    const player    = state.currentPlayer;
    const isDoubles = state.dice.length === 4;
    state.statusMessage = (isDoubles ? 'Doubles! ' : '') + 'Rolled ' + [...new Set(state.dice)].join(', ');

    updateTutorialHint(state, 'rolled');

    if (!hasAnyLegalMove(state)) {
      state.statusMessage = 'No legal moves — turn passed';
      updateTutorialHint(state, 'noMoves');
      renderAll(state);
      setTimeout(() => {
        endTurn(state);
        renderAll(state);
        maybeDoComputerTurn(state, onUpdate);
      }, 1400);
      return;
    }

    if (state.bar[player] > 0) {
      state.selectedPoint = 'bar';
      state.validMoves    = getValidMoves(state, 'bar');
      state.statusMessage = 'You must re-enter from the bar';
    }

    renderAll(state);
  });
}
