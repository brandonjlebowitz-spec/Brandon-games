// ─── Computer AI ─────────────────────────────────────────────

const AI_DELAY_ROLL = 900;
const AI_DELAY_MOVE = 1300;

// ─── Easy: random valid move ──────────────────────────────────
function pickRandomMove(state) {
  const player = state.currentPlayer;
  const allMoves = [];
  const sources = state.bar[player] > 0
    ? ['bar']
    : Array.from({ length: 24 }, (_, i) => i)
        .filter(i => state.points[i].color === player && state.points[i].count > 0);
  for (const from of sources)
    for (const to of getValidMoves(state, from))
      allMoves.push({ from, to });
  if (!allMoves.length) return null;
  return allMoves[Math.floor(Math.random() * allMoves.length)];
}

// ─── Medium: basic heuristic ──────────────────────────────────
function scoreMedium(state, from, to) {
  let s = 0;
  const player = state.currentPlayer;
  const opp    = player === 'white' ? 'black' : 'white';
  if (to === 'bearoff') return 50 + Math.random();
  const dest = state.points[to];
  if (dest.color === opp && dest.count === 1) s += 30;
  if (dest.color === player && dest.count >= 1) s += 20;
  const srcCount = from === 'bar' ? 2 : state.points[from].count;
  if (srcCount === 1) s -= (to <= 5 ? 15 : to <= 11 ? 8 : 3);
  s += to * 0.8 + Math.random() * 2;
  return s;
}

function pickMediumMove(state) {
  const player = state.currentPlayer;
  let best = -Infinity, bestFrom = null, bestTo = null;
  const sources = state.bar[player] > 0
    ? ['bar']
    : Array.from({ length: 24 }, (_, i) => i)
        .filter(i => state.points[i].color === player && state.points[i].count > 0);
  for (const from of sources)
    for (const to of getValidMoves(state, from)) {
      const s = scoreMedium(state, from, to);
      if (s > best) { best = s; bestFrom = from; bestTo = to; }
    }
  return bestFrom !== null ? { from: bestFrom, to: bestTo } : null;
}

// ─── Hard: position-evaluation (clone → apply → evaluate) ────
function pickHardMove(state) {
  const player = state.currentPlayer;
  let best = -Infinity, bestFrom = null, bestTo = null;
  const sources = state.bar[player] > 0
    ? ['bar']
    : Array.from({ length: 24 }, (_, i) => i)
        .filter(i => state.points[i].color === player && state.points[i].count > 0);

  for (const from of sources) {
    for (const to of getValidMoves(state, from)) {
      const sim = cloneState(state);
      applyMove(sim, from, to);
      const s = evaluatePosition(sim, player) + Math.random() * 0.5;
      if (s > best) { best = s; bestFrom = from; bestTo = to; }
    }
  }
  return bestFrom !== null ? { from: bestFrom, to: bestTo } : null;
}

// ─── Dispatcher ───────────────────────────────────────────────
function pickBestMove(state) {
  switch (state.difficulty) {
    case 'easy':   return pickRandomMove(state);
    case 'hard':   return pickHardMove(state);
    default:       return pickMediumMove(state);
  }
}

// ─── Execute computer's full turn ─────────────────────────────
function doComputerTurn(state, onUpdate) {
  setTimeout(() => {
    state.dice = rollDice();
    state.phase = 'moving';
    state.lastMove = null;
    const label = [...new Set(state.dice)].join(', ');
    state.statusMessage = 'Computer rolled ' + label + (state.dice.length === 4 ? ' (doubles!)' : '');
    onUpdate();

    function executeNext() {
      if (!hasAnyLegalMove(state)) {
        state.statusMessage = state.dice.length > 0 ? 'Computer has no legal moves — turn passed' : '';
        onUpdate();
        setTimeout(() => { endTurn(state); onUpdate(); }, 600);
        return;
      }

      const move = pickBestMove(state);
      if (!move) { endTurn(state); onUpdate(); return; }

      state.lastMove = { from: move.from, to: move.to };
      applyMove(state, move.from, move.to);
      const result = postMoveCheck(state);
      onUpdate();

      if (result === 'gameover') { showWinnerOverlay(state); return; }
      if (result === 'turn-ended') return;
      setTimeout(executeNext, AI_DELAY_MOVE);
    }

    setTimeout(executeNext, AI_DELAY_MOVE);
  }, AI_DELAY_ROLL);
}
