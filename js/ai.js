// ─── Computer AI ─────────────────────────────────────────────
// Heuristic-based AI for single-player mode.
// Computer always plays Black (moves 0→23).

const AI_DELAY_ROLL = 900;    // ms before computer "rolls"
const AI_DELAY_MOVE = 1300;   // ms between each computer move (slower for visibility)

// ─── Easy: pick a random valid move ───────────────────────────
function pickRandomMove(state) {
  const player = state.currentPlayer;
  const allMoves = [];

  const sources = state.bar[player] > 0
    ? ['bar']
    : Array.from({ length: 24 }, (_, i) => i)
        .filter(i => state.points[i].color === player && state.points[i].count > 0);

  for (const from of sources) {
    for (const to of getValidMoves(state, from)) {
      allMoves.push({ from, to });
    }
  }

  if (allMoves.length === 0) return null;
  return allMoves[Math.floor(Math.random() * allMoves.length)];
}

// ─── Medium: basic heuristic ──────────────────────────────────
function scoreMedium(state, fromPoint, toPoint) {
  let score = 0;
  const player = state.currentPlayer;
  const opp    = 'white';

  if (toPoint === 'bearoff') return 50 + Math.random();

  const destPt = state.points[toPoint];

  // Hit a blot
  if (destPt.color === opp && destPt.count === 1) score += 30;

  // Make a point (build a block)
  if (destPt.color === player && destPt.count >= 1) score += 20;

  // Penalise leaving a blot
  const srcCount = fromPoint === 'bar' ? 2 : state.points[fromPoint].count;
  if (srcCount === 1) {
    if (toPoint <= 5)       score -= 15;
    else if (toPoint <= 11) score -= 8;
    else                    score -= 3;
  }

  // Prefer advancing toward home
  score += toPoint * 0.8;
  score += Math.random() * 2;

  return score;
}

// ─── Hard: stronger heuristic ────────────────────────────────
function scoreHard(state, fromPoint, toPoint) {
  let score = 0;
  const player = state.currentPlayer;
  const opp    = 'white';

  if (toPoint === 'bearoff') return 80 + Math.random();

  const destPt = state.points[toPoint];

  // Aggressively hit blots, especially in opponent's home board
  if (destPt.color === opp && destPt.count === 1) {
    score += toPoint <= 5 ? 55 : 35; // hitting in opponent home = very good
  }

  // Building a prime (check if making/extending consecutive blocks)
  if (destPt.color === player && destPt.count === 1) {
    // Making a new point — check how many adjacent points we own
    let primeLen = 1;
    for (let d = 1; d <= 3; d++) {
      if (toPoint + d < 24 && state.points[toPoint + d].color === player && state.points[toPoint + d].count >= 2) primeLen++;
      else break;
    }
    for (let d = 1; d <= 3; d++) {
      if (toPoint - d >= 0 && state.points[toPoint - d].color === player && state.points[toPoint - d].count >= 2) primeLen++;
      else break;
    }
    score += primeLen * 14; // reward prime building strongly
  }

  // Anchor in opponent's home board (indices 0-5) — very valuable
  if (toPoint <= 5 && destPt.color === player && destPt.count >= 1) {
    score += 25;
  }

  // Avoid leaving blots — stricter penalty
  const srcCount = fromPoint === 'bar' ? 2 : state.points[fromPoint].count;
  if (srcCount === 1) {
    // How many opponent checkers can hit this blot? (rough count)
    let danger = 0;
    for (let d = 1; d <= 6; d++) {
      const attackFrom = toPoint + d; // opponent comes from higher index
      if (attackFrom < 24 && state.points[attackFrom].color === opp && state.points[attackFrom].count > 0) {
        danger++;
      }
    }
    score -= danger * 8;
    if (toPoint <= 5)       score -= 20;
    else if (toPoint <= 11) score -= 10;
    else                    score -= 4;
  }

  // Prefer advancing, with diminishing returns (home board = high value)
  score += toPoint * 1.2;

  // Prefer keeping checkers stacked safely
  if (destPt.color === player && destPt.count >= 2) score += 5;

  score += Math.random() * 1.5;
  return score;
}

// ─── Pick best move based on difficulty ───────────────────────
function pickBestMove(state) {
  if (state.difficulty === 'easy') return pickRandomMove(state);

  const scoreFn = state.difficulty === 'hard' ? scoreHard : scoreMedium;
  const player  = state.currentPlayer;

  let bestScore = -Infinity;
  let bestFrom  = null;
  let bestTo    = null;

  const sources = state.bar[player] > 0
    ? ['bar']
    : Array.from({ length: 24 }, (_, i) => i)
        .filter(i => state.points[i].color === player && state.points[i].count > 0);

  for (const from of sources) {
    for (const to of getValidMoves(state, from)) {
      const s = scoreFn(state, from, to);
      if (s > bestScore) { bestScore = s; bestFrom = from; bestTo = to; }
    }
  }

  return bestFrom !== null ? { from: bestFrom, to: bestTo } : null;
}

// ─── Execute computer's full turn ─────────────────────────────
function doComputerTurn(state, onUpdate) {
  setTimeout(() => {
    state.dice = rollDice();
    state.phase = 'moving';
    state.lastMove = null;
    const uniqueDice = [...new Set(state.dice)];
    state.statusMessage = 'Computer rolled ' + uniqueDice.join(', ')
      + (state.dice.length === 4 ? ' (doubles!)' : '');
    onUpdate();

    function executeNext() {
      if (!hasAnyLegalMove(state)) {
        if (state.dice.length > 0) {
          state.statusMessage = 'Computer has no legal moves — turn passed';
          onUpdate();
        }
        setTimeout(() => { endTurn(state); onUpdate(); }, 600);
        return;
      }

      const move = pickBestMove(state);
      if (!move) {
        endTurn(state);
        onUpdate();
        return;
      }

      // Record last move for highlight BEFORE applying
      state.lastMove = { from: move.from, to: move.to };

      applyMove(state, move.from, move.to);
      const result = postMoveCheck(state);
      onUpdate();

      if (result === 'gameover') {
        showWinnerOverlay(state);
        return;
      }

      if (result === 'turn-ended') return;

      setTimeout(executeNext, AI_DELAY_MOVE);
    }

    setTimeout(executeNext, AI_DELAY_MOVE);
  }, AI_DELAY_ROLL);
}
