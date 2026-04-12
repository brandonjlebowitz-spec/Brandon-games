// ─── Tutorial System ──────────────────────────────────────────
// Provides contextual hints for Learn-to-Play mode.

const TIPS = {
  welcome: `
    <strong>Welcome to Backgammon!</strong> You play as <em>White</em>, moving your checkers
    from the top-right, around the board, to your home (bottom-right), then off the board.<br>
    The <em>directional arrows</em> on the board show which way each color travels.
    <strong>Goal:</strong> be the first to bear off all 15 checkers. Roll the dice to begin!
  `,
  roll: `
    <strong>Roll the dice!</strong> Each die shows how many points you can move a checker.
    You must use both dice values if legally possible. Click <em>Roll Dice</em>.
  `,
  selectChecker: `
    <strong>Select a checker</strong> by clicking on it — a gold ring appears.
    Then click a <em>green dot</em> to move there. You can only move <em>forward</em> (toward lower point numbers for White).
  `,
  doubles: `
    <strong>Doubles!</strong> When both dice show the same number, you get <em>four moves</em>
    instead of two — use the value shown four times.
  `,
  blocking: `
    <strong>Tip:</strong> If a point has <em>two or more</em> of your checkers, no one can land there —
    it's a <em>block</em>. Building consecutive blocks (a <em>prime</em>) traps your opponent's checkers!
  `,
  hitBlot: `
    <strong>You hit a blot!</strong> Landing on a single opponent checker sends it to the <em>Bar</em>
    (the center divider). The opponent must re-enter from the bar before making any other moves.
  `,
  youGotHit: `
    <strong>Your checker was hit!</strong> It's on the Bar. You <em>must</em> re-enter it before
    moving any other checkers. Click the bar to select it, then look for a green dot in the opponent's
    home board (points 19–24) to re-enter.
  `,
  barEntry: `
    <strong>Re-entering from the bar:</strong> The die value tells you which point to enter on.
    Die 1 → point 19, Die 2 → point 20, ... Die 6 → point 24. A point is open unless the
    opponent has 2 or more checkers there.
  `,
  canBearOff: `
    <strong>All your checkers are home!</strong> You can now start <em>bearing off</em> —
    removing checkers from the board. Roll the dice, select a checker, then click the
    <em>orange "BEAR OFF" strip</em> on the right edge.
  `,
  bearOffHighDie: `
    <strong>Higher die tip:</strong> If no checker sits on the exact point matching your die,
    you may bear off from the <em>highest occupied point</em> instead.
  `,
  noMoves: `
    <strong>No legal moves</strong> this turn — the dice don't match any available move.
    Your turn is automatically skipped.
  `,
  computerTurn: `
    <strong>Computer's turn.</strong> Watch the <em>red/teal highlights</em> to track which
    checker it moves and where it lands.
  `,
  winning: `
    <strong>Almost there!</strong> Keep bearing off — the first player to remove all 15
    checkers wins. If you win before the opponent bears off any, that's a <em>Gammon</em> (double score).
    If they still have a checker on the bar or in your home board, that's a <em>Backgammon</em> (triple)!
  `,
};

// ─── Update the tutorial tip panel ──────────────────────────
function updateTutorialHint(state, event) {
  if (state.mode !== 'tutorial') return;

  const panel = document.getElementById('tutorial-panel');
  const tip   = document.getElementById('tutorial-tip');
  if (!panel || !tip) return;
  panel.classList.remove('hidden');

  const seen = state.tutorialSeen;
  let html = null;

  // Show contextual tip based on event + game state
  switch (event) {
    case 'start':
      html = TIPS.welcome; break;

    case 'phase:rolling':
      if (state.bar[state.humanPlayer] > 0) {
        html = TIPS.barEntry;
      } else if (canBearOff(state, state.humanPlayer)) {
        if (!seen.has('canBearOff')) { seen.add('canBearOff'); html = TIPS.canBearOff; }
        else html = TIPS.winning;
      } else if (!seen.has('roll')) {
        seen.add('roll'); html = TIPS.roll;
      } else {
        html = TIPS.roll;
      }
      break;

    case 'rolled':
      if (state.dice.length === 4 && !seen.has('doubles')) {
        seen.add('doubles'); html = TIPS.doubles;
      } else if (state.bar[state.humanPlayer] > 0) {
        html = TIPS.barEntry;
      } else if (canBearOff(state, state.humanPlayer)) {
        html = TIPS.canBearOff;
      } else if (!seen.has('select')) {
        seen.add('select'); html = TIPS.selectChecker;
      } else {
        html = TIPS.selectChecker;
      }
      break;

    case 'noMoves':
      html = TIPS.noMoves; break;

    case 'hitBlot':
      if (!seen.has('hitBlot')) { seen.add('hitBlot'); html = TIPS.hitBlot; }
      break;

    case 'youGotHit':
      html = TIPS.youGotHit; break;

    case 'computerTurn':
      html = TIPS.computerTurn; break;

    case 'moved':
      if (!seen.has('blocking') && Math.random() < 0.3) {
        seen.add('blocking'); html = TIPS.blocking;
      } else if (canBearOff(state, state.humanPlayer) && !seen.has('canBearOff')) {
        seen.add('canBearOff'); html = TIPS.canBearOff;
      }
      break;
  }

  if (html) tip.innerHTML = html;
}

// ─── Called from main.js after key game events ───────────────
// Exported via window for cross-file access
window.updateTutorialHint = updateTutorialHint;
