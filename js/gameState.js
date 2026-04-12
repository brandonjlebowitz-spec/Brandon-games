// ─── Game State ──────────────────────────────────────────────

function createInitialState(mode, humanPlayer, difficulty) {
  const pts = C.STARTING_POSITION.map(p => ({ color: p.color, count: p.count }));
  return {
    points:        pts,
    bar:           { white: 0, black: 0 },
    borneOff:      { white: 0, black: 0 },
    currentPlayer: 'white',
    phase:         'rolling',   // 'rolling' | 'moving' | 'gameover'
    dice:          [],
    selectedPoint: null,        // 0-23, 'bar', or null
    validMoves:    [],          // destination indices or 'bearoff'
    wins:          { white: 0, black: 0 },
    mode:          mode || 'pvp',        // 'pvp' | 'pvc' | 'tutorial'
    humanPlayer:   humanPlayer || 'white',
    difficulty:    difficulty || 'medium', // 'easy' | 'medium' | 'hard'
    lastMove:      null,        // { from, to } — last move made (for highlight)
    statusMessage: '',
    tutorialSeen:  new Set(),   // tracks which tips have been shown
  };
}

function resetGame(state) {
  const pts = C.STARTING_POSITION.map(p => ({ color: p.color, count: p.count }));
  state.points        = pts;
  state.bar           = { white: 0, black: 0 };
  state.borneOff      = { white: 0, black: 0 };
  state.currentPlayer = 'white';
  state.phase         = 'rolling';
  state.dice          = [];
  state.selectedPoint = null;
  state.validMoves    = [];
  state.lastMove      = null;
  state.statusMessage = '';
  state.tutorialSeen  = new Set();
  // wins, mode, humanPlayer, difficulty are preserved
}

function cloneState(state) {
  return {
    points:        state.points.map(p => ({ ...p })),
    bar:           { ...state.bar },
    borneOff:      { ...state.borneOff },
    currentPlayer: state.currentPlayer,
    phase:         state.phase,
    dice:          [...state.dice],
    selectedPoint: state.selectedPoint,
    validMoves:    [...state.validMoves],
    wins:          { ...state.wins },
    mode:          state.mode,
    humanPlayer:   state.humanPlayer,
    statusMessage: state.statusMessage,
  };
}
