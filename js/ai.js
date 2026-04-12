// ─── Computer AI ─────────────────────────────────────────────
// Heuristic-based AI for single-player mode.
// Computer always plays Black (moves 0→23).

const AI_DELAY_ROLL = 700;   // ms before computer "rolls"
const AI_DELAY_MOVE = 800;   // ms between each computer move

// Score a proposed move for the AI
function scoreMove(state, fromPoint, toPoint) {
  let score = 0;
  const player = state.currentPlayer;  // 'black' for AI
  const opp    = 'white';

  if (toPoint === 'bearoff') {
    score += 50; // bearing off is very good
    return score;
  }

  const destPt = state.points[toPoint];

  // Hit a blot
  if (destPt.color === opp && destPt.count === 1) {
    score += 30;
  }

  // Make a point (land on own checker → block)
  if (destPt.color === player && destPt.count >= 1) {
    score += 20;
  }

  // Penalise leaving a blot in opponent's home board (indices 0-5)
  // If move doesn't hit and the source becomes empty (blot), penalise
  const srcPt  = fromPoint === 'bar' ? null : state.points[fromPoint];
  const leavesBlot = srcPt && srcPt.count === 1; // will be empty after move
  if (leavesBlot) {
    // More penalty if we'd be in opponent's home area
    if (toPoint <= 5) score -= 15;
    else if (toPoint <= 11) score -= 8;
    else score -= 3;
  }

  // Prefer advancing (higher index = further toward home for black)
  if (toPoint !== 'bearoff') {
    score += toPoint; // simple distance heuristic
  }

  // Small random noise to avoid repetitive play
  score += Math.random() * 2;

  return score;
}

// Enumerate all possible moves and pick the best one
function pickBestMove(state) {
  const player = state.currentPlayer;
  let bestScore = -Infinity;
  let bestFrom  = null;
  let bestTo    = null;

  const sources = [];

  if (state.bar[player] > 0) {
    sources.push('bar');
  } else {
    for (let i = 0; i < 24; i++) {
      if (state.points[i].color === player && state.points[i].count > 0) {
        sources.push(i);
      }
    }
  }

  for (const from of sources) {
    const dests = getValidMoves(state, from);
    for (const to of dests) {
      const s = scoreMove(state, from, to);
      if (s > bestScore) {
        bestScore = s;
        bestFrom  = from;
        bestTo    = to;
      }
    }
  }

  return bestFrom !== null ? { from: bestFrom, to: bestTo } : null;
}

// Execute the computer's full turn with delays for visual feedback
function doComputerTurn(state, onUpdate) {
  // Phase is 'rolling' when called — auto-roll
  setTimeout(() => {
    state.dice = rollDice();
    state.phase = 'moving';
    state.statusMessage = 'Computer rolled ' + state.dice.join(', ');
    onUpdate();

    // Now execute moves one at a time
    function executeNext() {
      if (!hasAnyLegalMove(state)) {
        if (state.dice.length > 0) {
          state.statusMessage = 'Computer has no legal moves — turn passed';
          onUpdate();
        }
        endTurn(state);
        onUpdate();
        return;
      }

      const move = pickBestMove(state);
      if (!move) {
        endTurn(state);
        onUpdate();
        return;
      }

      applyMove(state, move.from, move.to);
      const result = postMoveCheck(state);
      onUpdate();

      if (result === 'gameover') {
        showWinnerOverlay(state);
        return;
      }

      if (result === 'turn-ended') {
        // Turn ended naturally (dice exhausted or no moves left)
        return;
      }

      // More moves to make
      setTimeout(executeNext, AI_DELAY_MOVE);
    }

    setTimeout(executeNext, AI_DELAY_MOVE);
  }, AI_DELAY_ROLL);
}
