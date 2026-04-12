// ─── Board Geometry ──────────────────────────────────────────
// SVG viewBox: 0 0 940 620
// Board inner area starts at x=10 (frame), y=10 (frame)
// Total inner width: 920, inner height: 600
// Bar: x=450..490 (width=40), centered
// Left half: x=10..450  (6 points each side, points 13-24 top, 12-7 bottom)
// Right half: x=490..930 (6 points each side, points 6-1 top reversed, 1-6 bottom)

const C = {
  // SVG dimensions
  SVG_W: 940,
  SVG_H: 620,
  FRAME: 10,

  // Board area (inside frame)
  BOARD_X: 10,
  BOARD_Y: 10,
  BOARD_W: 920,
  BOARD_H: 600,

  // Bar
  BAR_X: 450,
  BAR_W: 40,

  // Point triangles
  POINT_W: 70,       // width of each triangle base
  POINT_H: 240,      // height of each triangle

  // Checkers
  CR: 26,            // checker radius
  CD: 54,            // checker diameter (2*CR + 2 gap)

  // Colors
  BOARD_FRAME:   '#5C3317',
  BOARD_FELT:    '#0A5C36',
  POINT_DARK:    '#8B2500',
  POINT_LIGHT:   '#F5DEB3',
  CHECKER_WHITE: '#F8F0E3',
  CHECKER_BLACK: '#1A1A1A',
  CHECKER_RING:  '#C9A84C',
  BAR_COLOR:     '#3D2008',
  ACCENT_SEL:    '#FFD700',
  ACCENT_VALID:  '#00E676',
};

// ─── Point Coordinates ───────────────────────────────────────
// points[i] = { x (center of triangle base), baseY, tipY, dir: 'down'|'up' }
// Point index 0  = point 1  (White ace, bottom-right)
// Point index 23 = point 24 (Black ace, top-right)
// White moves: 23 → 0 (right-to-left on top, left-to-right on bottom)
// Black moves: 0 → 23

// Standard board layout (viewer's perspective):
// TOP ROW    (dir=down): indices 12..23  left→right  = points 13..24
// BOTTOM ROW (dir=up):   indices 0..11   left→right  = points 1..12
//
// Left half  columns (x positions, 6 points): x = 25, 95, 165, 235, 305, 375
// Right half columns (6 points):              x = 505, 575, 645, 715, 785, 855
//
// Top row reads right-to-left for point numbers (24 is leftmost, 13 is rightmost of left half; etc.)
// Bottom row reads left-to-right (1 is leftmost of right half)

(function buildPointCoords() {
  // Left half x-centers (columns 0-5 from left)
  const leftX  = [25+35, 25+35+70, 25+35+140, 25+35+210, 25+35+280, 25+35+350];
  // Right half x-centers
  const rightX = [490+35, 490+35+70, 490+35+140, 490+35+210, 490+35+280, 490+35+350];

  const TOP_BASE_Y = C.BOARD_Y + 10;          // y where triangle base is (top)
  const BOT_BASE_Y = C.BOARD_Y + C.BOARD_H - 10; // y where triangle base is (bottom)
  const TOP_TIP_Y  = TOP_BASE_Y + C.POINT_H;
  const BOT_TIP_Y  = BOT_BASE_Y - C.POINT_H;

  C.POINTS = [];

  // Bottom row: indices 0-11 = points 1-12
  // Point 1 (index 0) is at right half column 0 (rightmost of right half going right-to-left viewer sees 1..6 right, 7..12 left)
  // Standard board: bottom-right quadrant = points 1-6 (home for White), bottom-left = 7-12
  // Right half bottom from right to left: point 1,2,3,4,5,6
  // Left half bottom from right to left:  point 7,8,9,10,11,12

  // Bottom-right: points 1-6, index 0-5 → rightX[5] down to rightX[0]
  for (let i = 0; i < 6; i++) {
    C.POINTS[i] = {
      x: rightX[5 - i],
      baseY: BOT_BASE_Y,
      tipY: BOT_TIP_Y,
      dir: 'up',
    };
  }
  // Bottom-left: points 7-12, index 6-11 → leftX[5] down to leftX[0]
  for (let i = 0; i < 6; i++) {
    C.POINTS[6 + i] = {
      x: leftX[5 - i],
      baseY: BOT_BASE_Y,
      tipY: BOT_TIP_Y,
      dir: 'up',
    };
  }

  // Top row: indices 12-23 = points 13-24
  // Top-left: points 13-18, index 12-17 → leftX[0] to leftX[5]
  for (let i = 0; i < 6; i++) {
    C.POINTS[12 + i] = {
      x: leftX[i],
      baseY: TOP_BASE_Y,
      tipY: TOP_TIP_Y,
      dir: 'down',
    };
  }
  // Top-right: points 19-24, index 18-23 → rightX[0] to rightX[5]
  for (let i = 0; i < 6; i++) {
    C.POINTS[18 + i] = {
      x: rightX[i],
      baseY: TOP_BASE_Y,
      tipY: TOP_TIP_Y,
      dir: 'down',
    };
  }
})();

// ─── Starting Position ───────────────────────────────────────
// Returns array of 24 { color, count } objects
C.STARTING_POSITION = (function () {
  const pts = Array.from({ length: 24 }, () => ({ color: null, count: 0 }));

  // White: moves from index 23 → 0
  pts[23] = { color: 'white', count: 2 };
  pts[12] = { color: 'white', count: 5 };
  pts[7]  = { color: 'white', count: 3 };
  pts[5]  = { color: 'white', count: 5 };

  // Black: moves from index 0 → 23
  pts[0]  = { color: 'black', count: 2 };
  pts[11] = { color: 'black', count: 5 };
  pts[16] = { color: 'black', count: 3 };
  pts[18] = { color: 'black', count: 5 };

  return pts;
})();

// Die pip positions (normalized 0-1 within a die face, for values 1-6)
C.DIE_PIPS = {
  1: [[0.5, 0.5]],
  2: [[0.25, 0.25], [0.75, 0.75]],
  3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]],
  4: [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]],
  5: [[0.25, 0.25], [0.75, 0.25], [0.5,  0.5],  [0.25, 0.75], [0.75, 0.75]],
  6: [[0.25, 0.2],  [0.75, 0.2],  [0.25, 0.5],  [0.75, 0.5],  [0.25, 0.8], [0.75, 0.8]],
};
