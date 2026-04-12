// ─── Rules (pure logic) ──────────────────────────────────────

// Roll two dice; doubles → four moves
function rollDice() {
  const d1 = Math.ceil(Math.random() * 6);
  const d2 = Math.ceil(Math.random() * 6);
  return d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];
}

// Direction each player moves: white goes 23→0 (direction -1), black goes 0→23 (+1)
function direction(player) {
  return player === 'white' ? -1 : 1;
}

// Home board indices: white = 0-5, black = 18-23
function homeIndices(player) {
  return player === 'white'
    ? [0, 1, 2, 3, 4, 5]
    : [18, 19, 20, 21, 22, 23];
}

// Bar entry indices: white enters at 18-23 (points 19-24), black at 0-5 (points 1-6)
function barEntryIndices(player) {
  return player === 'white'
    ? [18, 19, 20, 21, 22, 23]
    : [0, 1, 2, 3, 4, 5];
}

// True if a point is blocked against the given player (opponent has ≥2)
function isBlocked(state, idx, player) {
  const pt = state.points[idx];
  const opp = player === 'white' ? 'black' : 'white';
  return pt.color === opp && pt.count >= 2;
}

// True if all checkers for player are in their home board (or borne off)
function canBearOff(state, player) {
  const home = homeIndices(player);
  const homeSet = new Set(home);
  // Any checker outside home?
  if (state.bar[player] > 0) return false;
  for (let i = 0; i < 24; i++) {
    if (!homeSet.has(i) && state.points[i].color === player && state.points[i].count > 0) {
      return false;
    }
  }
  return true;
}

// Is a point is in the bear-off zone for this player given a die value?
// Returns true if die exactly matches or (no lower home checker) allows using a higher die
function canBearOffFrom(state, player, pointIdx, dieVal) {
  const home = homeIndices(player);
  if (!home.includes(pointIdx)) return false;
  if (state.points[pointIdx].color !== player || state.points[pointIdx].count === 0) return false;

  // Distance from bear-off edge
  const dist = player === 'white' ? pointIdx + 1 : 24 - pointIdx;

  if (dieVal === dist) return true; // exact

  if (dieVal > dist) {
    // Can use higher die only if no checker sits further from the bearing-off edge
    const blockers = home.filter(h => {
      const d = player === 'white' ? h + 1 : 24 - h;
      return d > dist && state.points[h].color === player && state.points[h].count > 0;
    });
    return blockers.length === 0;
  }

  return false; // dieVal < dist: can't bear off
}

// Get all legal destination indices (or 'bearoff') from a given source
// Returns [] if bar has checkers and fromPoint isn't 'bar'
function getValidMoves(state, fromPoint) {
  const player = state.currentPlayer;
  const opp    = player === 'white' ? 'black' : 'white';
  const dir    = direction(player);

  // Bar priority
  if (state.bar[player] > 0 && fromPoint !== 'bar') return [];

  const dests = [];
  const usedDice = new Set(); // track which dice indices we've already consumed for dedup

  if (fromPoint === 'bar') {
    const entryZone = barEntryIndices(player);
    const seen = new Set();
    for (const d of state.dice) {
      if (seen.has(d)) continue;
      seen.add(d);
      // White: enters based on die: die 1 → index 23 (point 24), die 6 → index 18 (point 19)
      // Black: enters based on die: die 1 → index 0 (point 1),  die 6 → index 5  (point 6)
      const entryIdx = player === 'white' ? 24 - d : d - 1;
      if (!entryZone.includes(entryIdx)) continue;
      if (!isBlocked(state, entryIdx, player)) {
        dests.push(entryIdx);
      }
    }
    return [...new Set(dests)];
  }

  // Normal move or bearing off
  const bearOff = canBearOff(state, player);
  const seen = new Set();

  for (const d of state.dice) {
    if (seen.has(d)) continue;
    seen.add(d);

    const dest = fromPoint + dir * d;

    if (dest >= 0 && dest < 24) {
      if (!isBlocked(state, dest, player)) {
        dests.push(dest);
      }
    } else if (bearOff) {
      if (canBearOffFrom(state, player, fromPoint, d)) {
        dests.push('bearoff');
      }
    }
  }

  return [...new Set(dests)];
}

// Find the die value to consume for a move from→to
function consumeDie(state, fromPoint, toPoint) {
  const player = state.currentPlayer;
  const dir    = direction(player);

  if (toPoint === 'bearoff') {
    const dist = player === 'white' ? fromPoint + 1 : 24 - fromPoint;
    // Prefer exact die; else use smallest die that's ≥ dist
    let best = null;
    for (const d of state.dice) {
      if (d === dist) return d;
      if (d > dist && (best === null || d < best)) best = d;
    }
    return best;
  }

  if (fromPoint === 'bar') {
    const dist = player === 'white' ? 24 - toPoint : toPoint + 1;
    return state.dice.find(d => d === dist) ?? null;
  }

  const dist = Math.abs(toPoint - fromPoint);
  return state.dice.find(d => d === dist) ?? null;
}

// Apply a move to the state (mutates state)
function applyMove(state, fromPoint, toPoint) {
  const player = state.currentPlayer;
  const opp    = player === 'white' ? 'black' : 'white';

  // Remove die
  const dieVal = consumeDie(state, fromPoint, toPoint);
  if (dieVal !== null) {
    const idx = state.dice.indexOf(dieVal);
    if (idx !== -1) state.dice.splice(idx, 1);
  }

  // Lift checker from source
  if (fromPoint === 'bar') {
    state.bar[player]--;
  } else {
    state.points[fromPoint].count--;
    if (state.points[fromPoint].count === 0) state.points[fromPoint].color = null;
  }

  if (toPoint === 'bearoff') {
    state.borneOff[player]++;
    return;
  }

  // Hit a blot?
  if (state.points[toPoint].color === opp && state.points[toPoint].count === 1) {
    state.points[toPoint].count = 0;
    state.points[toPoint].color = null;
    state.bar[opp]++;
  }

  // Place checker
  if (state.points[toPoint].count === 0) {
    state.points[toPoint].color = player;
    state.points[toPoint].count = 1;
  } else {
    state.points[toPoint].count++;
  }
}

// Check whether the current player has any legal move at all
function hasAnyLegalMove(state) {
  const player = state.currentPlayer;
  if (state.dice.length === 0) return false;

  if (state.bar[player] > 0) {
    return getValidMoves(state, 'bar').length > 0;
  }

  for (let i = 0; i < 24; i++) {
    if (state.points[i].color === player && state.points[i].count > 0) {
      if (getValidMoves(state, i).length > 0) return true;
    }
  }
  return false;
}

// True if player has borne off all 15
function isWinner(state, player) {
  return state.borneOff[player] >= 15;
}

// End current player's turn; switch players and reset for next turn
function endTurn(state) {
  state.selectedPoint = null;
  state.validMoves    = [];
  state.dice          = [];
  state.currentPlayer = state.currentPlayer === 'white' ? 'black' : 'white';
  state.phase         = 'rolling';
}

// Called after applyMove — check win, check forced pass, trim used dice
function postMoveCheck(state) {
  const player = state.currentPlayer;

  if (isWinner(state, player)) {
    state.wins[player]++;
    state.phase         = 'gameover';
    state.selectedPoint = null;
    state.validMoves    = [];
    state.statusMessage = '';
    return 'gameover';
  }

  state.selectedPoint = null;
  state.validMoves    = [];

  if (state.dice.length === 0 || !hasAnyLegalMove(state)) {
    endTurn(state);
    return 'turn-ended';
  }

  return 'continue';
}

// ─── Win type detection ──────────────────────────────────────
// Call after isWinner() returns true. winner = state.currentPlayer.
function getWinType(state, winner) {
  const loser = winner === 'white' ? 'black' : 'white';
  if (state.borneOff[loser] > 0) return 'win';          // loser borne off at least one
  // Loser has zero borne off → gammon or backgammon
  const winnerHome   = homeIndices(winner);
  const loserStuck   = winnerHome.some(i => state.points[i].color === loser && state.points[i].count > 0);
  const loserOnBar   = state.bar[loser] > 0;
  return (loserStuck || loserOnBar) ? 'backgammon' : 'gammon';
}

// ─── Pip count ───────────────────────────────────────────────
function getPipCount(state, player) {
  let pips = state.bar[player] * 25;
  for (let i = 0; i < 24; i++) {
    if (state.points[i].color === player && state.points[i].count > 0) {
      const dist = player === 'white' ? i + 1 : 24 - i;
      pips += dist * state.points[i].count;
    }
  }
  return pips;
}

// ─── Count direct shots on a target point ───────────────────
function countDirectShots(state, targetIdx, shooter) {
  let count = 0;
  const dir = shooter === 'white' ? -1 : 1; // shooter moves in this direction
  for (let d = 1; d <= 6; d++) {
    const from = targetIdx - dir * d;
    if (from >= 0 && from < 24 && state.points[from].color === shooter && state.points[from].count > 0) count++;
  }
  if (state.bar[shooter] > 0) {
    const barDie = shooter === 'white' ? 24 - targetIdx : targetIdx + 1;
    if (barDie >= 1 && barDie <= 6) count++;
  }
  return count;
}

// ─── Longest consecutive prime for player ───────────────────
function getLongestPrime(state, player) {
  let max = 0, cur = 0;
  for (let i = 0; i < 24; i++) {
    if (state.points[i].color === player && state.points[i].count >= 2) { cur++; max = Math.max(max, cur); }
    else cur = 0;
  }
  return max;
}

// ─── Full position evaluation (used by Hard AI) ───────────────
function evaluatePosition(state, player) {
  const opp = player === 'white' ? 'black' : 'white';
  let score = 0;

  // 1. Pip count lead
  const myPips  = getPipCount(state, player);
  const oppPips = getPipCount(state, opp);
  score += (oppPips - myPips) * 2.5;

  // 2. Blot danger
  for (let i = 0; i < 24; i++) {
    if (state.points[i].color === player && state.points[i].count === 1) {
      score -= countDirectShots(state, i, opp) * 3;
    }
  }
  score -= state.bar[player] * 15;

  // 3. Prime strength (quadratic reward)
  const prime = getLongestPrime(state, player);
  score += prime * prime * 4;

  // 4. Home board efficiency (prefer lower-distance points when bearing off)
  const home = homeIndices(player);
  for (const i of home) {
    if (state.points[i].color === player && state.points[i].count > 0) {
      const dist = player === 'white' ? i + 1 : 24 - i;
      score += (7 - dist) * state.points[i].count * 0.5;
    }
  }

  // 5. Borne off
  score += state.borneOff[player] * 10;

  // 6. Gammon / backgammon danger avoidance
  const myBO  = state.borneOff[player];
  const oppBO = state.borneOff[opp];
  if (oppBO > 0 && myBO === 0) {
    // Gammon danger — urgently penalise stragglers
    for (let i = 0; i < 24; i++) {
      if (state.points[i].color === player && state.points[i].count > 0) {
        const dist = player === 'white' ? i + 1 : 24 - i;
        if (dist > 6) score -= dist * 4 * oppBO;
      }
    }
    score -= state.bar[player] * 30 * oppBO;

    // Backgammon danger: checker still in opponent's home
    const oppHomeIdx = homeIndices(opp);
    for (const i of oppHomeIdx) {
      if (state.points[i].color === player && state.points[i].count > 0) {
        score -= 25 * oppBO;
      }
    }
  }

  // 7. Opponent shots on their blots (small bonus for us)
  for (let i = 0; i < 24; i++) {
    if (state.points[i].color === opp && state.points[i].count === 1) {
      score += countDirectShots(state, i, player) * 1.5;
    }
  }

  // 8. Anchor in opponent's home (good defensive resource)
  const oppHome = homeIndices(opp);
  if (oppHome.some(i => state.points[i].color === player && state.points[i].count >= 2)) {
    score += 18;
  }

  return score;
}
// If only one die can produce a legal move, return that die value (or null if both/neither)
function forcedSingleDie(state) {
  const player = state.currentPlayer;
  if (state.dice.length !== 2) return null;
  const [d1, d2] = state.dice;

  const canUse = (dieVal) => {
    const tempDice = state.dice.filter(d => d !== dieVal).concat(); // remove one occurrence
    const tempState = cloneState(state);
    tempState.dice = [dieVal]; // just this one die

    if (tempState.bar[player] > 0) {
      return getValidMoves(tempState, 'bar').length > 0;
    }
    for (let i = 0; i < 24; i++) {
      if (tempState.points[i].color === player && tempState.points[i].count > 0) {
        if (getValidMoves(tempState, i).length > 0) return true;
      }
    }
    return false;
  };

  const use1 = canUse(d1);
  const use2 = canUse(d2);

  if (use1 && use2) return null;   // both usable — player chooses
  if (!use1 && !use2) return null; // no moves (handled by hasAnyLegalMove)
  if (use1) return d2 > d1 ? d1 : d1; // only d1 works — but must check if larger die applies
  return d2;
}
