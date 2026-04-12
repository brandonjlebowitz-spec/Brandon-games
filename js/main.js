// ─── Bootstrap ───────────────────────────────────────────────

let state = null;

function onUpdate() {
  renderAll(state);
}

function startGame(mode) {
  const humanPlayer = 'white'; // human always plays white in PvC
  state = createInitialState(mode, humanPlayer);

  document.getElementById('mode-select-overlay').style.display = 'none';
  document.getElementById('winner-overlay').classList.add('hidden');
  document.getElementById('btn-new-game').classList.remove('hidden');

  if (mode === 'pvp') {
    state.statusMessage = "White's turn — roll the dice!";
  } else {
    state.statusMessage = "Your turn (White) — roll the dice!";
  }

  renderAll(state);
}

document.addEventListener('DOMContentLoaded', () => {
  // Draw static board first
  initBoard();

  // Mode selection
  document.getElementById('btn-pvp').addEventListener('click', () => startGame('pvp'));
  document.getElementById('btn-pvc').addEventListener('click', () => startGame('pvc'));

  // New Game button — same mode
  document.getElementById('btn-new-game').addEventListener('click', () => {
    if (!state) return;
    resetGame(state);
    document.getElementById('winner-overlay').classList.add('hidden');
    state.statusMessage = state.mode === 'pvp'
      ? "White's turn — roll the dice!"
      : "Your turn (White) — roll the dice!";
    renderAll(state);
  });

  // Winner overlay buttons
  document.getElementById('btn-play-again').addEventListener('click', () => {
    if (!state) return;
    resetGame(state);
    document.getElementById('winner-overlay').classList.add('hidden');
    state.statusMessage = state.mode === 'pvp'
      ? "White's turn — roll the dice!"
      : "Your turn (White) — roll the dice!";
    renderAll(state);
  });

  document.getElementById('btn-change-mode').addEventListener('click', () => {
    document.getElementById('winner-overlay').classList.add('hidden');
    document.getElementById('mode-select-overlay').style.display = 'flex';
  });

  // Wire up input after board is ready
  // Input setup is deferred until a game starts via startGame()
  // We set up the listeners once but they check state internally
  _setupDeferredInput();
});

function _setupDeferredInput() {
  const boardSvg = document.getElementById('board');
  const rollBtn  = document.getElementById('btn-roll');

  boardSvg.addEventListener('click', (e) => {
    if (!state || state.phase !== 'moving') return;
    if (state.mode === 'pvc' && state.currentPlayer !== state.humanPlayer) return;

    const target = e.target.closest('[data-point]');
    if (!target) return;

    const raw = target.getAttribute('data-point');

    if (raw === 'bearoff') {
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
    if (state.mode === 'pvc' && state.currentPlayer !== state.humanPlayer) return;

    state.dice  = rollDice();
    state.phase = 'moving';

    const player = state.currentPlayer;
    const isDoubles = state.dice.length === 4;
    state.statusMessage = (isDoubles ? 'Doubles! ' : '') + 'Rolled ' + [...new Set(state.dice)].join(', ');

    if (!hasAnyLegalMove(state)) {
      state.statusMessage = 'No legal moves — turn passed';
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
