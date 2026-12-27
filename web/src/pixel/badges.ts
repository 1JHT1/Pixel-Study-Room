// 成就栏像素素材:10 种卡通像素徽章(16×16) + 宝箱(16×16)
// 徽章在创建成就时由服务端随机分配 badgeType(0..9),与 BADGES 下标一一对应

import {
  createGrid,
  fillRect,
  gridToRows,
  putPixel,
  renderPixelArt,
  type Grid,
  type PixelArt,
} from './engine';

const OUTLINE = '#2a1a0e';

export interface BadgeDef {
  name: string;
  art: PixelArt;
}

// ---------------------------------------------------------------------------
// 1. 闪耀之星
// ---------------------------------------------------------------------------
const STAR_BADGE: PixelArt = renderPixelArt(
  [
    '......oooo......',
    '.....oYYYYo.....',
    '.....oYWWYo.....',
    'ooooooYYYYoooooo',
    'oYYYYYYYYYYYYYYo',
    '.oYYYYYYYYYYYYo.',
    '..oYYYYYYYYYYo..',
    '...oYYYYYYYYo...',
    '...oYYkYYkYYo...',
    '...oYYYYYYYYo...',
    '..oYYYYYYYYYYo..',
    '..oYYYYooYYYYo..',
    '.oYYYYo..oYYYYo.',
    '.oYYYo....oYYYo.',
    '..oo........oo..',
    '................',
  ],
  { o: OUTLINE, Y: '#ffd34d', W: '#fff8ea', k: OUTLINE },
);

// ---------------------------------------------------------------------------
// 2. 冠军奖杯
// ---------------------------------------------------------------------------
const TROPHY_BADGE: PixelArt = renderPixelArt(
  [
    '................',
    '....oooooooo....',
    '...oYYYYYYYYo...',
    '.o.oYWWYYYYYo.o.',
    '.o.oYYYYYYYYo.o.',
    '.oooYYYYYYYYooo.',
    '....oYYYYYYo....',
    '.....oYYYYo.....',
    '......oYYo......',
    '.....oYYYYo.....',
    '....oooooooo....',
    '...oYYYYYYYYo...',
    '...oYYYYYYYYo...',
    '...oooooooooo...',
    '................',
    '................',
  ],
  { o: OUTLINE, Y: '#ffd34d', W: '#fff8ea' },
);

// ---------------------------------------------------------------------------
// 3. 知识之书
// ---------------------------------------------------------------------------
const BOOK_BADGE: PixelArt = renderPixelArt(
  [
    '................',
    '..oooooooooooo..',
    '..oBBBBBBBBBPo..',
    '..oBWWBBBBBBPo..',
    '..oBWWBBBBBBPo..',
    '..oBBBBBBBBBPo..',
    '..oBBBBBBBBBPo..',
    '..oBBBBBBBBBPo..',
    '..oBBBBBBBBBPo..',
    '..oBBBBBRRBBPo..',
    '..obbbbbRRbbPo..',
    '..obbbbbRRbbPo..',
    '..ooooooRRoooo..',
    '........RR......',
    '................',
    '................',
  ],
  {
    o: OUTLINE,
    B: '#4f86e0',
    b: '#3562b8',
    W: '#fff8ea',
    P: '#f6ebd0',
    R: '#e05a5a',
  },
);

// ---------------------------------------------------------------------------
// 4. 冲上云霄(火箭)
// ---------------------------------------------------------------------------
const ROCKET_BADGE: PixelArt = renderPixelArt(
  [
    '.......oo.......',
    '......oWWo......',
    '.....oWWWWo.....',
    '.....oWWWWo.....',
    '....oWBBBBWo....',
    '....oWBCCBWo....',
    '....oWBCCBWo....',
    '....oWBBBBWo....',
    '....oWWWWWWo....',
    '...oRRRRRRRRo...',
    '..oRRoWWWWoRRo..',
    '..orroWWWWorro..',
    '.....oWWWWo.....',
    '......oRRo......',
    '.....oRYYRo.....',
    '......oYYo......',
  ],
  {
    o: OUTLINE,
    W: '#fff8ea',
    B: '#4f86e0',
    C: '#8ee6ff',
    R: '#e05a5a',
    r: '#a63e3e',
    Y: '#ffd34d',
  },
);

// ---------------------------------------------------------------------------
// 5. 热爱之心
// ---------------------------------------------------------------------------
const HEART_BADGE: PixelArt = renderPixelArt(
  [
    '................',
    '...oooo..oooo...',
    '..oRRRRooRRRRo..',
    '.oRRWWRRRRRRRRo.',
    'oRRWWRRRRRRRRRRo',
    'oRRRRRRRRRRRRRRo',
    'oRRRkRRRRRRkRRRo',
    'oRRpRRRRRRRRpRRo',
    'oRRRRRRRRRRRRRRo',
    '.oRRRRRRRRRRRRo.',
    '..oRRRRRRRRRRo..',
    '...oRRRRRRRRo...',
    '....oRRRRRRo....',
    '.....oRRRRo.....',
    '......oRRo......',
    '.......oo.......',
  ],
  {
    o: OUTLINE,
    R: '#e8566b',
    W: '#fff8ea',
    k: OUTLINE,
    p: '#ffb3c1',
  },
);

// ---------------------------------------------------------------------------
// 6. 荣耀奖牌
// ---------------------------------------------------------------------------
const MEDAL_BADGE: PixelArt = renderPixelArt(
  [
    '..ooo......ooo..',
    '.oBBBo....oBBBo.',
    '.oBBBo....oBBBo.',
    '..oBBBo..oBBBo..',
    '...oBBo..oBBo...',
    '....oBBooBBo....',
    '.....oBBBBo.....',
    '....oooooooo....',
    '...oYYYYYYYYo...',
    '..oYYWWYYYYYYo..',
    '.oYYWWYYYYYYYYo.',
    '.oYYYYYYYYYYYYo.',
    '.oYYYYYWWYYYYYo.',
    '.oYYYYWWWWYYYYo.',
    '..oYYYYYYYYYYo..',
    '...oooooooooo...',
  ],
  {
    o: OUTLINE,
    B: '#4f86e0',
    Y: '#ffd34d',
    W: '#fff8ea',
  },
);

// ---------------------------------------------------------------------------
// 7. 灵感灯泡
// ---------------------------------------------------------------------------
const BULB_BADGE: PixelArt = renderPixelArt(
  [
    '.......yy.......',
    '..y....yy....y..',
    '...y.oooooo.y...',
    '....oYYYYYYo....',
    '...oYWWYYYYYo...',
    '..oYYWWYYYYYYo..',
    '..oYWWYYYYYYYo..',
    '..oYYYYYYYYYYo..',
    '...oYYYYYYYYo...',
    '....oYYYYYYo....',
    '.....oYYYYo.....',
    '....oooooooo....',
    '.....oMMMMo.....',
    '.....ommmmo.....',
    '......oooo......',
    '................',
  ],
  {
    o: OUTLINE,
    Y: '#ffd34d',
    y: '#f2a541',
    W: '#fff8ea',
    M: '#a7a3b8',
    m: '#6e6884',
  },
);

// ---------------------------------------------------------------------------
// 8. 梦想皇冠
// ---------------------------------------------------------------------------
const CROWN_BADGE: PixelArt = renderPixelArt(
  [
    '................',
    '.o.....oo.....o.',
    '.oo...oYYo...oo.',
    '..oo..oYYo..oo..',
    '..oYooYYYYooYo..',
    '..oYYoYYYYoYYo..',
    '..oYYYYYYYYYYo..',
    '.oYYYYYYYYYYYYo.',
    '.oYYRYYYYYYBBYo.',
    '.oYYRYYYYYYBBYo.',
    '.oYYYYYYYYYYYYo.',
    '.oYYYYYRYYBYYYo.',
    '.oYYYYYYYYYYYYo.',
    '.oyyyyyyyyyyyyo.',
    '.oooooooooooooo.',
    '................',
  ],
  {
    o: OUTLINE,
    Y: '#ffd34d',
    y: '#e8a52e',
    R: '#e05a5a',
    B: '#4f86e0',
  },
);

// ---------------------------------------------------------------------------
// 9. 夜读月光(月牙 + 星星)
// ---------------------------------------------------------------------------
function buildMoonBadge(): PixelArt {
  const g: Grid = createGrid(16, 16);
  const filled: Array<[number, number]> = [];
  for (let y = 0; y < 16; y += 1) {
    for (let x = 0; x < 16; x += 1) {
      const outer = (x - 7.3) ** 2 + (y - 8) ** 2 <= 46;
      const cut = (x - 10.8) ** 2 + (y - 5.2) ** 2 <= 38;
      if (outer && !cut) {
        putPixel(g, x, y, 'Y');
        filled.push([x, y]);
      }
    }
  }
  // 8 邻域描边
  for (const [fx, fy] of filled) {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const nx = fx + dx;
        const ny = fy + dy;
        if (nx < 0 || nx > 15 || ny < 0 || ny > 15) continue;
        if (g[ny][nx] === '.') g[ny][nx] = 'o';
      }
    }
  }
  // 月牙高光
  putPixel(g, 4, 7, 'W');
  putPixel(g, 4, 8, 'W');
  putPixel(g, 5, 10, 'W');
  // 空中的小星星(4 芒星)
  fillRect(g, 11, 2, 1, 5, 'S');
  fillRect(g, 9, 4, 5, 1, 'S');
  putPixel(g, 11, 4, 'W');
  putPixel(g, 13, 8, 'S');
  putPixel(g, 14, 10, 'S');
  return renderPixelArt(gridToRows(g), {
    o: OUTLINE,
    Y: '#ffe27a',
    W: '#fff8ea',
    S: '#bfe6ff',
  });
}

const MOON_BADGE: PixelArt = buildMoonBadge();

// ---------------------------------------------------------------------------
// 10. 学业有成(学士帽)
// ---------------------------------------------------------------------------
const GRAD_BADGE: PixelArt = renderPixelArt(
  [
    '................',
    '.......oo.......',
    '.....ooBBoo.....',
    '...ooBWWBBBoo...',
    '.ooBBWWBBBBBBoo.',
    'oBBBBBBBBBBBBBBo',
    '.ooooooooooooooY',
    '...oCCCCCCCCo..Y',
    '...oCCCCCCCCo..Y',
    '...oCCCCCCCCo..Y',
    '...oCCCCCCCCo..Y',
    '....oCCCCCCo..YY',
    '....oooooooo....',
    '................',
    '................',
    '................',
  ],
  {
    o: OUTLINE,
    B: '#4f86e0',
    C: '#3562b8',
    W: '#fff8ea',
    Y: '#ffd34d',
  },
);

export const BADGES: BadgeDef[] = [
  { name: '闪耀之星', art: STAR_BADGE },
  { name: '冠军奖杯', art: TROPHY_BADGE },
  { name: '知识之书', art: BOOK_BADGE },
  { name: '冲上云霄', art: ROCKET_BADGE },
  { name: '热爱之心', art: HEART_BADGE },
  { name: '荣耀奖牌', art: MEDAL_BADGE },
  { name: '灵感灯泡', art: BULB_BADGE },
  { name: '梦想皇冠', art: CROWN_BADGE },
  { name: '夜读月光', art: MOON_BADGE },
  { name: '学业有成', art: GRAD_BADGE },
];

export const BADGE_COUNT = BADGES.length;

/** 按服务端随机分配的 badgeType 取徽章定义(越界时兜底取模) */
export function getBadge(badgeType: number): BadgeDef {
  const idx = ((Math.trunc(badgeType) % BADGE_COUNT) + BADGE_COUNT) % BADGE_COUNT;
  return BADGES[idx];
}

// ---------------------------------------------------------------------------
// 宝箱(成就栏右下角,容量 100)
// ---------------------------------------------------------------------------
export const CHEST_ART: PixelArt = renderPixelArt(
  [
    '................',
    '...oooooooooo...',
    '..oBBBBBBBBBBo..',
    '..oBWWBBBBBBBo..',
    '..oBBBBBBBBBBo..',
    '.oYYYYYYYYYYYYo.',
    '.oBBBBBYYBBBBBo.',
    '.oBBBBBYYBBBBBo.',
    '.oBBBBYYYYBBBBo.',
    '.oBBBBYkkYBBBBo.',
    '.oBBBBYYYYBBBBo.',
    '.oBBBBBYYBBBBBo.',
    '.oBBBBBYYBBBBBo.',
    '.oyyyyyyyyyyyyo.',
    '..oooooooooooo..',
    '................',
  ],
  {
    o: OUTLINE,
    B: '#b5723a',
    W: '#f6d58a',
    Y: '#f2c14e',
    y: '#d19a2f',
    k: OUTLINE,
  },
);
