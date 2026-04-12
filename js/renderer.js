// ─── Renderer ────────────────────────────────────────────────

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

// ─── Static board (called once) ──────────────────────────────
function initBoard() {
  const svg = document.getElementById('board');
  svg.innerHTML = '';

  const { SVG_W, SVG_H, BOARD_X, BOARD_Y, BOARD_W, BOARD_H,
          BAR_X, BAR_W, POINT_W, POINT_H, BOARD_FRAME, BOARD_FELT, BAR_COLOR } = C;

  // Outer frame
  svg.appendChild(svgEl('rect', {
    x: 0, y: 0, width: SVG_W, height: SVG_H,
    fill: BOARD_FRAME, rx: 12,
  }));

  // Left felt half
  svg.appendChild(svgEl('rect', {
    x: BOARD_X, y: BOARD_Y,
    width: BAR_X - BOARD_X, height: BOARD_H,
    fill: BOARD_FELT,
  }));

  // Right felt half
  svg.appendChild(svgEl('rect', {
    x: BAR_X + BAR_W, y: BOARD_Y,
    width: BOARD_X + BOARD_W - (BAR_X + BAR_W), height: BOARD_H,
    fill: BOARD_FELT,
  }));

  // Bar
  svg.appendChild(svgEl('rect', {
    x: BAR_X, y: BOARD_Y, width: BAR_W, height: BOARD_H,
    fill: BAR_COLOR,
  }));

  // Center divider line (mid-board horizontal)
  const midY = BOARD_Y + BOARD_H / 2;
  svg.appendChild(svgEl('line', {
    x1: BOARD_X, y1: midY, x2: BAR_X, y2: midY,
    stroke: BOARD_FRAME, 'stroke-width': 2,
  }));
  svg.appendChild(svgEl('line', {
    x1: BAR_X + BAR_W, y1: midY, x2: BOARD_X + BOARD_W, y2: midY,
    stroke: BOARD_FRAME, 'stroke-width': 2,
  }));

  // Draw point triangles and point-number labels
  for (let i = 0; i < 24; i++) {
    const pt  = C.POINTS[i];
    const num = i + 1; // point number (1-indexed)
    const color = (i % 2 === 0) ? C.POINT_DARK : C.POINT_LIGHT;

    const x1 = pt.x - POINT_W / 2;
    const x2 = pt.x + POINT_W / 2;
    const x3 = pt.x;
    const y1 = pt.baseY;
    const y2 = pt.baseY;
    const y3 = pt.tipY;

    svg.appendChild(svgEl('polygon', {
      points: `${x1},${y1} ${x2},${y2} ${x3},${y3}`,
      fill: color, opacity: 0.85,
    }));

    // Point number label
    const labelY = pt.dir === 'down'
      ? BOARD_Y + 6
      : BOARD_Y + BOARD_H - 4;
    const anchor = 'middle';
    const label = svgEl('text', {
      x: pt.x, y: labelY,
      'text-anchor': anchor,
      'dominant-baseline': pt.dir === 'down' ? 'hanging' : 'auto',
      fill: '#ddd', 'font-size': 11, 'font-family': 'Georgia, serif',
    });
    label.textContent = num;
    svg.appendChild(label);
  }

  // Bear-off trays labels
  svg.appendChild(_makeBearOffTray('white'));
  svg.appendChild(_makeBearOffTray('black'));

  // ── Directional arrows ─────────────────────────────────────
  // White travels: TOP ←←← then BOTTOM →→→ (home = bottom-right)
  // Black travels: BOTTOM ←←← then TOP →→→ (home = top-right)
  // Indicators sit in the clear middle zone between the two rows of triangles.
  _drawDirectionIndicators(svg);

  // Create groups for dynamic content (order matters: highlights under checkers)
  svg.appendChild(Object.assign(document.createElementNS(SVG_NS, 'g'), { id: 'g-highlights' }));
  svg.appendChild(Object.assign(document.createElementNS(SVG_NS, 'g'), { id: 'g-checkers' }));
  svg.appendChild(Object.assign(document.createElementNS(SVG_NS, 'g'), { id: 'g-bar-checkers' }));
  svg.appendChild(Object.assign(document.createElementNS(SVG_NS, 'g'), { id: 'g-ui-overlay' }));
}

function _drawDirectionIndicators(svg) {
  // Middle zone: top triangles tip at y≈270, bottom triangles tip at y≈350
  // We use y=284 (top half indicator) and y=336 (bottom half indicator)
  const { BOARD_X, BOARD_Y, BOARD_H, BAR_X, BAR_W, BOARD_W } = C;
  const midY    = BOARD_Y + BOARD_H / 2;
  const topRow  = midY - 26;
  const botRow  = midY + 26;
  const leftCX  = BOARD_X + (BAR_X - BOARD_X) / 2;      // ≈230, left-half center
  const rightCX = BAR_X + BAR_W + (BOARD_X + BOARD_W - BAR_X - BAR_W) / 2; // ≈710, right-half center

  // Helper: draw one indicator row
  function ind(x, y, color, arrow, label) {
    const g = document.createElementNS(SVG_NS, 'g');
    // Checker dot
    g.appendChild(svgEl('circle', { cx: x - 52, cy: y, r: 7, fill: color, stroke: C.CHECKER_RING, 'stroke-width': 1.5, opacity: 0.75 }));
    // Arrow + label text
    const t = svgEl('text', { x: x - 40, y, 'dominant-baseline': 'central', fill: color, 'font-size': 12, 'font-family': 'Georgia,serif', opacity: 0.75 });
    t.textContent = arrow + ' ' + label;
    g.appendChild(t);
    svg.appendChild(g);
  }

  // Left half: both players moving LEFT through here
  ind(leftCX + 30, topRow, C.CHECKER_WHITE, '←', 'White');
  ind(leftCX + 30, botRow, C.CHECKER_BLACK, '←', 'Black');

  // Right half: both players moving RIGHT toward home/bear-off
  ind(rightCX + 30, topRow, C.CHECKER_BLACK, '→', 'Black home');
  ind(rightCX + 30, botRow, C.CHECKER_WHITE, '→', 'White home');
}

function _makeBearOffTray(player) {
  const g = document.createElementNS(SVG_NS, 'g');
  const isWhite = player === 'white';
  const x = C.BOARD_X + C.BOARD_W + 4;
  // white tray at bottom, black at top
  const y = isWhite ? C.BOARD_Y + C.BOARD_H / 2 + 4 : C.BOARD_Y + 4;
  const h = C.BOARD_H / 2 - 8;

  const rect = svgEl('rect', {
    x, y, width: 0, height: h,
    fill: 'none',
  });
  g.appendChild(rect);
  return g;
}

// ─── Main render ─────────────────────────────────────────────
function renderAll(state) {
  renderCheckers(state);
  renderBarCheckers(state);
  renderHighlights(state);
  renderDice(state);
  renderUI(state);
  renderBorneOffCounters(state);
}

// ─── Checker stacking position ───────────────────────────────
function checkerPos(pointIdx, stackIdx) {
  const pt  = C.POINTS[pointIdx];
  const CR  = C.CR;
  const gap = stackIdx < 5 ? C.CD : Math.floor(C.CD * 0.72); // compress if >5
  const offset = (stackIdx < 5 ? stackIdx : stackIdx) * (stackIdx < 5 ? C.CD : Math.floor(C.CD * 0.72));

  const cy = pt.dir === 'down'
    ? pt.baseY + CR + offset
    : pt.baseY - CR - offset;

  return { cx: pt.x, cy };
}

// ─── Draw all on-board checkers ───────────────────────────────
function renderCheckers(state) {
  const g = document.getElementById('g-checkers');
  g.innerHTML = '';

  for (let i = 0; i < 24; i++) {
    const pt = state.points[i];
    if (!pt.color || pt.count === 0) continue;

    for (let s = 0; s < pt.count; s++) {
      const { cx, cy } = checkerPos(i, s);
      g.appendChild(_makeChecker(cx, cy, pt.color, i, s === pt.count - 1 ? i : -1));
    }

    // Count label if > 5
    if (pt.count > 5) {
      const { cx, cy } = checkerPos(i, Math.min(pt.count - 1, 4));
      const lbl = svgEl('text', {
        x: cx, y: cy,
        'text-anchor': 'middle', 'dominant-baseline': 'central',
        fill: pt.color === 'white' ? '#222' : '#eee',
        'font-size': 13, 'font-weight': 'bold',
        'pointer-events': 'none',
      });
      lbl.textContent = pt.count;
      g.appendChild(lbl);
    }
  }
}

function _makeChecker(cx, cy, color, pointIdx, topStackIdx) {
  const g = document.createElementNS(SVG_NS, 'g');
  g.setAttribute('class', 'checker');
  g.setAttribute('data-point', pointIdx);

  const fill   = color === 'white' ? C.CHECKER_WHITE : C.CHECKER_BLACK;
  const stroke = C.CHECKER_RING;

  const circle = svgEl('circle', {
    class: 'checker-body',
    cx, cy, r: C.CR,
    fill, stroke, 'stroke-width': 2.5,
  });
  g.appendChild(circle);

  // Inner ring detail
  g.appendChild(svgEl('circle', {
    cx, cy, r: C.CR - 6,
    fill: 'none', stroke: color === 'white' ? '#c8b89a' : '#444',
    'stroke-width': 1.5, 'pointer-events': 'none',
  }));

  return g;
}

// ─── Bar checkers ─────────────────────────────────────────────
function renderBarCheckers(state) {
  const g = document.getElementById('g-bar-checkers');
  g.innerHTML = '';

  const barCX = C.BAR_X + C.BAR_W / 2;

  for (const player of ['white', 'black']) {
    const count = state.bar[player];
    if (count === 0) continue;

    const isWhite = player === 'white';
    // White bar checkers in bottom half, black in top half
    const startY = isWhite
      ? C.BOARD_Y + C.BOARD_H / 2 + C.CR + 4
      : C.BOARD_Y + C.CR + 4;
    const stepY  = isWhite ? C.CD : -C.CD;
    // Flip step for black (stack upward)
    const actualStep = isWhite ? C.CD : C.CD;

    for (let s = 0; s < count; s++) {
      const cy = isWhite
        ? startY + s * actualStep
        : C.BOARD_Y + C.BOARD_H / 2 - C.CR - 4 - s * actualStep;

      const grp = document.createElementNS(SVG_NS, 'g');
      grp.setAttribute('class', 'checker bar-checker');
      grp.setAttribute('data-point', 'bar');

      const fill = player === 'white' ? C.CHECKER_WHITE : C.CHECKER_BLACK;
      grp.appendChild(svgEl('circle', {
        cx: barCX, cy, r: C.CR,
        fill, stroke: C.CHECKER_RING, 'stroke-width': 2.5,
      }));
      grp.appendChild(svgEl('circle', {
        cx: barCX, cy, r: C.CR - 6,
        fill: 'none', stroke: player === 'white' ? '#c8b89a' : '#444',
        'stroke-width': 1.5, 'pointer-events': 'none',
      }));

      g.appendChild(grp);
    }

    // Count label if > 1
    if (count > 1) {
      const cy = isWhite
        ? startY + Math.min(count - 1, 4) * actualStep
        : C.BOARD_Y + C.BOARD_H / 2 - C.CR - 4 - Math.min(count - 1, 4) * actualStep;
      const lbl = svgEl('text', {
        x: barCX, y: cy,
        'text-anchor': 'middle', 'dominant-baseline': 'central',
        fill: player === 'white' ? '#222' : '#eee',
        'font-size': 13, 'font-weight': 'bold', 'pointer-events': 'none',
      });
      lbl.textContent = count;
      g.appendChild(lbl);
    }
  }
}

// ─── Highlights: selection ring + valid-move dots ─────────────
function renderHighlights(state) {
  const g = document.getElementById('g-highlights');
  g.innerHTML = '';

  if (state.phase !== 'moving') return;

  const player = state.currentPlayer;

  // Selection ring
  if (state.selectedPoint !== null) {
    if (state.selectedPoint === 'bar') {
      const barCX = C.BAR_X + C.BAR_W / 2;
      const isWhite = player === 'white';
      const cy = isWhite
        ? C.BOARD_Y + C.BOARD_H / 2 + C.CR + 4
        : C.BOARD_Y + C.CR + 4;
      g.appendChild(svgEl('circle', {
        class: 'selection-ring',
        cx: barCX, cy, r: C.CR + 4,
      }));
    } else {
      const idx = state.selectedPoint;
      const pt  = state.points[idx];
      if (pt.count > 0) {
        const { cx, cy } = checkerPos(idx, pt.count - 1);
        g.appendChild(svgEl('circle', {
          class: 'selection-ring',
          cx, cy, r: C.CR + 4,
        }));
      }
    }
  }

  // Last-move highlight (from/to trail for computer moves)
  if (state.lastMove) {
    const { from, to } = state.lastMove;
    // "from" ghost — reddish where checker left
    if (from !== 'bar' && from !== null && typeof from === 'number') {
      const pt = C.POINTS[from];
      g.appendChild(svgEl('rect', {
        x: pt.x - C.POINT_W / 2,
        y: Math.min(pt.baseY, pt.tipY),
        width: C.POINT_W, height: C.POINT_H,
        fill: '#FF5252', opacity: 0.22, rx: 4,
        'pointer-events': 'none',
      }));
    }
    // "to" glow — teal where checker landed
    if (to !== 'bearoff' && to !== null && typeof to === 'number') {
      const pt = C.POINTS[to];
      g.appendChild(svgEl('rect', {
        x: pt.x - C.POINT_W / 2,
        y: Math.min(pt.baseY, pt.tipY),
        width: C.POINT_W, height: C.POINT_H,
        fill: '#00E5FF', opacity: 0.28, rx: 4,
        'pointer-events': 'none',
      }));
    }
  }

  // Valid move dots
  for (const dest of state.validMoves) {
    if (dest === 'bearoff') {
      _drawBearOffIndicator(g, player);
      continue;
    }

    const pt  = C.POINTS[dest];
    const dotY = pt.dir === 'down' ? pt.tipY - 14 : pt.tipY + 14;
    g.appendChild(svgEl('circle', {
      class: 'valid-move-dot',
      cx: pt.x, cy: dotY, r: 9,
      fill: C.ACCENT_VALID, opacity: 0.75,
    }));

    // Invisible hit area for this point
    g.appendChild(_makePointHitArea(dest));
  }

  // Also make all selectable checkers' points clickable
  if (state.selectedPoint === null) {
    _addSelectableAreas(g, state);
  }
}

function _drawBearOffIndicator(g, player) {
  const isWhite = player === 'white';
  const w = 36;
  const x = isWhite ? C.BOARD_X + C.BOARD_W - w : C.BOARD_X;
  const y = C.BOARD_Y;
  const h = C.BOARD_H;
  const cx = x + w / 2;

  // Bright orange fill — vivid against green felt
  g.appendChild(svgEl('rect', {
    x, y, width: w, height: h,
    fill: '#FF6D00', opacity: 0.92, rx: 4,
    'data-point': 'bearoff',
    class: 'point-hit-area',
    style: 'cursor:pointer;',
  }));

  // White border for extra contrast
  g.appendChild(svgEl('rect', {
    x: x + 1, y: y + 1, width: w - 2, height: h - 2,
    fill: 'none', stroke: '#fff', 'stroke-width': 2, rx: 3, opacity: 0.7,
    'pointer-events': 'none',
  }));

  // Rotated "BEAR OFF" label
  const mid = y + h / 2;
  const lbl = svgEl('text', {
    x: cx, y: mid,
    'text-anchor': 'middle', 'dominant-baseline': 'central',
    fill: '#fff', 'font-size': 11, 'font-weight': 'bold',
    'font-family': 'Georgia, serif', 'letter-spacing': 1,
    transform: `rotate(-90, ${cx}, ${mid})`,
    'pointer-events': 'none',
  });
  lbl.textContent = 'BEAR OFF';
  g.appendChild(lbl);
}

function _makePointHitArea(idx) {
  const pt = C.POINTS[idx];
  const rect = svgEl('rect', {
    x: pt.x - C.POINT_W / 2,
    y: Math.min(pt.baseY, pt.tipY),
    width: C.POINT_W,
    height: C.POINT_H,
    fill: 'transparent',
    'data-point': idx,
    class: 'point-hit-area',
  });
  return rect;
}

function _addSelectableAreas(g, state) {
  const player = state.currentPlayer;

  // Bar
  if (state.bar[player] > 0) {
    const barRect = svgEl('rect', {
      x: C.BAR_X, y: C.BOARD_Y,
      width: C.BAR_W, height: C.BOARD_H,
      fill: 'transparent',
      'data-point': 'bar',
      class: 'point-hit-area',
    });
    g.appendChild(barRect);
    return; // bar priority - only bar is selectable
  }

  for (let i = 0; i < 24; i++) {
    if (state.points[i].color === player && state.points[i].count > 0) {
      g.appendChild(_makePointHitArea(i));
    }
  }
}

// ─── Dice ─────────────────────────────────────────────────────
function renderDice(state) {
  const svg = document.getElementById('dice-svg');
  svg.innerHTML = '';

  const allDice = state.dice;
  if (allDice.length === 0) return;

  const SIZE = 56;
  const PAD  = 8;
  const R    = 8;

  allDice.forEach((val, i) => {
    const x = i * (SIZE + PAD) + PAD;
    const y = 4;

    const g = document.createElementNS(SVG_NS, 'g');

    g.appendChild(svgEl('rect', {
      x, y, width: SIZE, height: SIZE,
      rx: R, ry: R,
      fill: C.die_face || '#FAFAFA',
      stroke: '#999', 'stroke-width': 1.5,
    }));

    // Pips
    const pips = C.DIE_PIPS[val] || [];
    for (const [px, py] of pips) {
      g.appendChild(svgEl('circle', {
        cx: x + px * SIZE,
        cy: y + py * SIZE,
        r: 4,
        fill: C.DIE_PIP || '#1A1A1A',
      }));
    }

    svg.appendChild(g);
  });
}

// ─── UI / Status ──────────────────────────────────────────────
function renderUI(state) {
  const dot   = document.getElementById('player-color-dot');
  const label = document.getElementById('player-label');
  const msg   = document.getElementById('status-message');
  const roll  = document.getElementById('btn-roll');

  if (state.phase === 'gameover') {
    const winner = state.currentPlayer;
    dot.className   = winner;
    label.textContent = (winner === 'white' ? 'White' : 'Black') + ' Wins!';
    msg.textContent   = state.statusMessage || '';
    roll.disabled = true;
    return;
  }

  const player = state.currentPlayer;
  dot.className = player;

  let playerName = player === 'white' ? 'White' : 'Black';
  if (state.mode === 'pvc') {
    playerName = player === state.humanPlayer
      ? 'You (' + (player === 'white' ? 'White' : 'Black') + ')'
      : 'Computer';
  }

  label.textContent = playerName + "'s Turn";
  msg.textContent   = state.statusMessage || '';

  const isHumanTurn = state.mode === 'pvp' || player === state.humanPlayer;
  roll.disabled = state.phase !== 'rolling' || !isHumanTurn;
}

// ─── Borne-off counters (fixed layout — label|count LEFT of slots for white, RIGHT for black)
function renderBorneOffCounters(state) {
  const panel = document.getElementById('borne-off-panel');
  const svg   = document.getElementById('borne-off-svg');
  if (!svg) return;
  panel.classList.remove('hidden');

  svg.innerHTML = '';
  const W = 940, H = 78;
  const CR = 10, SPACING = 20, TOTAL = 15;
  const CY = H / 2;

  svg.appendChild(svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: '#0d1b2a', rx: 8 }));

  // ── White (left half: 0–470) ──────────────────────────────
  const wc = state.borneOff.white;
  // Player dot + label + count — all LEFT of the checker track
  svg.appendChild(svgEl('circle', { cx: 16, cy: CY, r: 10, fill: C.CHECKER_WHITE, stroke: C.CHECKER_RING, 'stroke-width': 2 }));
  const wlbl = svgEl('text', { x: 32, y: CY, 'dominant-baseline': 'central', fill: '#ddd', 'font-size': 13, 'font-family': 'Georgia,serif', 'font-weight': 'bold' });
  wlbl.textContent = 'White';
  svg.appendChild(wlbl);
  const wcnt = svgEl('text', { x: 88, y: CY, 'dominant-baseline': 'central', 'text-anchor': 'middle', fill: wc > 0 ? '#C9A84C' : '#555', 'font-size': 14, 'font-weight': 'bold', 'font-family': 'Georgia,serif' });
  wcnt.textContent = `${wc}/15`;
  svg.appendChild(wcnt);

  // Checker track
  for (let i = 0; i < TOTAL; i++) {
    const cx = 116 + i * SPACING, filled = i < wc;
    svg.appendChild(svgEl('circle', { cx, cy: CY, r: CR, fill: filled ? C.CHECKER_WHITE : 'none', stroke: filled ? C.CHECKER_RING : '#3a3a5a', 'stroke-width': filled ? 2 : 1.5, opacity: filled ? 1 : 0.35 }));
    if (filled) svg.appendChild(svgEl('circle', { cx, cy: CY, r: CR - 4, fill: 'none', stroke: '#c8b89a', 'stroke-width': 1, opacity: 0.6 }));
  }

  // Divider
  svg.appendChild(svgEl('line', { x1: W/2, y1: 8, x2: W/2, y2: H - 8, stroke: '#2a2a4a', 'stroke-width': 2 }));

  // ── Black (right half: 470–940) ────────────────────────────
  const bc = state.borneOff.black;
  // Checker track first, then label+count on RIGHT
  for (let i = 0; i < TOTAL; i++) {
    const cx = 480 + i * SPACING, filled = i < bc;
    svg.appendChild(svgEl('circle', { cx, cy: CY, r: CR, fill: filled ? C.CHECKER_BLACK : 'none', stroke: filled ? C.CHECKER_RING : '#3a3a5a', 'stroke-width': filled ? 2 : 1.5, opacity: filled ? 1 : 0.35 }));
    if (filled) svg.appendChild(svgEl('circle', { cx, cy: CY, r: CR - 4, fill: 'none', stroke: '#444', 'stroke-width': 1, opacity: 0.6 }));
  }
  const bcnt = svgEl('text', { x: 790, y: CY, 'dominant-baseline': 'central', 'text-anchor': 'middle', fill: bc > 0 ? '#C9A84C' : '#555', 'font-size': 14, 'font-weight': 'bold', 'font-family': 'Georgia,serif' });
  bcnt.textContent = `${bc}/15`;
  svg.appendChild(bcnt);
  const blbl = svgEl('text', { x: 832, y: CY, 'dominant-baseline': 'central', fill: '#ddd', 'font-size': 13, 'font-family': 'Georgia,serif', 'font-weight': 'bold' });
  blbl.textContent = 'Black';
  svg.appendChild(blbl);
  svg.appendChild(svgEl('circle', { cx: 878, cy: CY, r: 10, fill: C.CHECKER_BLACK, stroke: C.CHECKER_RING, 'stroke-width': 2 }));
}

// ─── Winner overlay ───────────────────────────────────────────
function showWinnerOverlay(state) {
  const overlay = document.getElementById('winner-overlay');
  const box     = document.getElementById('winner-box');
  const badge   = document.getElementById('win-type-badge');
  const txt     = document.getElementById('winner-text');
  const score   = document.getElementById('score-display');

  const winner   = state.currentPlayer;
  const winType  = getWinType(state, winner); // 'win' | 'gammon' | 'backgammon'

  // Winner name
  let winnerName;
  if (state.mode === 'pvc') {
    winnerName = winner === state.humanPlayer ? 'You Win!' : 'Computer Wins';
  } else {
    winnerName = (winner === 'white' ? 'White' : 'Black') + ' Wins!';
  }

  // Win-type badge
  box.className = 'winner-box-' + winType;
  if (winType === 'win') {
    badge.classList.add('hidden');
  } else {
    badge.className = 'win-badge ' + winType;
    badge.textContent = winType === 'backgammon' ? '🏆 BACKGAMMON!' : '⭐ GAMMON!';
    badge.classList.remove('hidden');
  }

  txt.textContent   = winnerName;
  score.textContent = `Score — White: ${state.wins.white}  ·  Black: ${state.wins.black}`;
  overlay.classList.remove('hidden');

  // Trigger particle animation
  if (typeof startVictoryAnimation === 'function') {
    startVictoryAnimation(winType);
  }
}
