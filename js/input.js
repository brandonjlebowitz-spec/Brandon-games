// ─── Input Helpers ────────────────────────────────────────────
// Event listeners are wired up in main.js (_setupDeferredInput).
// This file provides the shared handler functions.

// ─── Point click logic ────────────────────────────────────────
function handlePointClick(state, idx, onUpdate) {
  const player = state.currentPlayer;
  const pt     = state.points[idx];

  // If this is a valid destination, move there
  if (state.selectedPoint !== null && state.validMoves.includes(idx)) {
    handleDestClick(state, idx, onUpdate);
    return;
  }

  // Select this point if it has current player's checkers
  if (pt.color === player && pt.count > 0) {
    // Bar priority — can't select other checkers when on bar
    if (state.bar[player] > 0) {
      state.statusMessage = 'You must move your checker off the bar first';
      onUpdate();
      return;
    }
    state.selectedPoint = idx;
    state.validMoves    = getValidMoves(state, idx);
    if (state.validMoves.length === 0) {
      state.statusMessage = 'No legal moves from that point';
    } else {
      state.statusMessage = '';
    }
    onUpdate();
    return;
  }

  // Deselect if clicking empty or opponent point
  state.selectedPoint = null;
  state.validMoves    = [];
  onUpdate();
}

// ─── Bar click ────────────────────────────────────────────────
function handleBarClick(state, onUpdate) {
  const player = state.currentPlayer;
  if (state.bar[player] === 0) return;

  state.selectedPoint = 'bar';
  state.validMoves    = getValidMoves(state, 'bar');

  if (state.validMoves.length === 0) {
    state.statusMessage = 'All entry points are blocked';
  } else {
    state.statusMessage = 'Select where to re-enter';
  }
  onUpdate();
}

// ─── Destination click (after selection) ──────────────────────
function handleDestClick(state, dest, onUpdate) {
  if (state.selectedPoint === null) return;
  if (!state.validMoves.includes(dest)) return;

  // Detect blot hit before applying move
  const wasBlot = dest !== 'bearoff'
    && state.points[dest]
    && state.points[dest].color !== null
    && state.points[dest].color !== state.currentPlayer
    && state.points[dest].count === 1;

  const movingPlayer = state.currentPlayer;
  applyMove(state, state.selectedPoint, dest);

  // Tutorial hints after move
  if (wasBlot) {
    updateTutorialHint(state, 'hitBlot');
  } else {
    updateTutorialHint(state, 'moved');
  }

  // Check if human checker was hit (bar count increased for human)
  if (state.bar[state.humanPlayer] > 0) {
    updateTutorialHint(state, 'youGotHit');
  }

  const result = postMoveCheck(state);
  onUpdate();

  if (result === 'gameover') {
    showWinnerOverlay(state);
    return;
  }

  if (result === 'turn-ended') {
    // Small delay then trigger computer if needed
    setTimeout(() => {
      maybeDoComputerTurn(state, onUpdate);
    }, 300);
    return;
  }

  // Continue — auto-select bar if now required
  if (state.bar[state.currentPlayer] > 0) {
    state.selectedPoint = 'bar';
    state.validMoves    = getValidMoves(state, 'bar');
    state.statusMessage = 'Re-enter your checker from the bar';
    onUpdate();
  }
}

// ─── Trigger computer turn if applicable ──────────────────────
function maybeDoComputerTurn(state, onUpdate) {
  if (state.mode !== 'pvc' && state.mode !== 'tutorial') return;
  if (state.phase === 'gameover') return;
  if (state.currentPlayer === state.humanPlayer) return;

  updateTutorialHint(state, 'computerTurn');
  state.statusMessage = 'Computer is thinking…';
  onUpdate();
  doComputerTurn(state, () => {
    onUpdate();
    // After computer's turn, might need to prompt human
    if (state.phase === 'rolling' && state.currentPlayer === state.humanPlayer) {
      state.statusMessage = 'Your turn — roll the dice!';
      updateTutorialHint(state, 'phase:rolling');
      onUpdate();
    }
    // Or computer might win
    if (state.phase === 'gameover') {
      showWinnerOverlay(state);
    }
  });
}
