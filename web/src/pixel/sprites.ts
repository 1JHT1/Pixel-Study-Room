// 像素装饰素材:盆栽绿植、台灯、空椅子、太阳、月亮、星星(16×16)

import { createGrid, fillRect, gridToRows, putPixel, renderPixelArt, type PixelArt, type TokenPalette } from './engine';

// ---------------------------------------------------------------------------
// 绿植盆栽(桌面装饰)
// ---------------------------------------------------------------------------
const PLANT_PALETTE: TokenPalette = {
  g: '#57a85a',
  G: '#2f7a45',
  p: '#b5553c',
  P: '#8a3a2a',
};

function buildPlantRows(): string[] {
  const g = createGrid(16, 16);
  fillRect(g, 6, 0, 4, 2, 'g'); // 顶部新叶
  fillRect(g, 7, 2, 2, 8, 'G'); // 主茎 y2..9
  fillRect(g, 3, 2, 4, 2, 'g'); // 左上叶
  fillRect(g, 2, 4, 3, 2, 'G'); // 左下叶
  fillRect(g, 9, 2, 4, 2, 'g'); // 右上叶
  fillRect(g, 11, 4, 3, 2, 'G'); // 右下叶
  fillRect(g, 3, 10, 10, 1, 'P'); // 花盆沿 y10
  fillRect(g, 4, 11, 8, 4, 'p'); // 盆身 y11..14
  fillRect(g, 5, 15, 6, 1, 'P'); // 盆底 y15
  return gridToRows(g);
}

export const PLANT_ART: PixelArt = renderPixelArt(buildPlantRows(), PLANT_PALETTE);

// ---------------------------------------------------------------------------
// 台灯(桌面装饰,夜晚发光由 CSS 处理)
// ---------------------------------------------------------------------------
const LAMP_PALETTE: TokenPalette = {
  a: '#f5c84b', // 灯罩
  A: '#c79427', // 灯罩暗边
  w: '#fff3b0', // 灯泡光
  m: '#8b8fa3', // 灯杆
  M: '#5d6075', // 底座
};

function buildLampRows(): string[] {
  const g = createGrid(16, 16);
  fillRect(g, 6, 1, 4, 1, 'a'); // 罩顶 y1
  fillRect(g, 5, 2, 6, 1, 'a'); // y2
  fillRect(g, 4, 3, 8, 1, 'a'); // y3
  fillRect(g, 3, 4, 10, 1, 'A'); // 灯罩下沿 y4
  fillRect(g, 6, 5, 4, 1, 'w'); // 灯光 y5
  fillRect(g, 7, 6, 2, 5, 'm'); // 灯杆 y6..10
  fillRect(g, 5, 11, 6, 1, 'M'); // 底座 y11
  fillRect(g, 4, 12, 8, 1, 'M'); // 底座 y12
  return gridToRows(g);
}

export const LAMP_ART: PixelArt = renderPixelArt(buildLampRows(), LAMP_PALETTE);

// ---------------------------------------------------------------------------
// 空椅子(空座位图标)
// ---------------------------------------------------------------------------
const CHAIR_PALETTE: TokenPalette = {
  m: '#a3977f',
  M: '#6e6455',
};

function buildChairRows(): string[] {
  const g = createGrid(16, 16);
  fillRect(g, 5, 3, 6, 1, 'm'); // 椅背顶 y3
  fillRect(g, 5, 4, 1, 5, 'm'); // 左背柱 y4..8
  fillRect(g, 10, 4, 1, 5, 'm'); // 右背柱 y4..8
  fillRect(g, 6, 5, 4, 1, 'm'); // 椅背横档 y5
  fillRect(g, 4, 9, 8, 2, 'm'); // 坐垫 y9..10
  fillRect(g, 4, 11, 2, 3, 'M'); // 左腿 y11..13
  fillRect(g, 10, 11, 2, 3, 'M'); // 右腿 y11..13
  return gridToRows(g);
}

export const CHAIR_ART: PixelArt = renderPixelArt(buildChairRows(), CHAIR_PALETTE);

// ---------------------------------------------------------------------------
// 太阳(白天窗户)
// ---------------------------------------------------------------------------
function buildSunArt(): PixelArt {
  const g = createGrid(16, 16);
  for (let y = 0; y < 16; y += 1) {
    for (let x = 0; x < 16; x += 1) {
      const d2 = (x - 7.5) ** 2 + (y - 7.5) ** 2;
      if (d2 <= 12) putPixel(g, x, y, 'Y');
      else if (d2 <= 20) putPixel(g, x, y, 'y');
    }
  }
  // 八方向光芒
  fillRect(g, 7, 0, 2, 2, 'y');
  fillRect(g, 7, 14, 2, 2, 'y');
  fillRect(g, 0, 7, 2, 2, 'y');
  fillRect(g, 14, 7, 2, 2, 'y');
  putPixel(g, 2, 2, 'y');
  putPixel(g, 13, 2, 'y');
  putPixel(g, 2, 13, 'y');
  putPixel(g, 13, 13, 'y');
  return renderPixelArt(gridToRows(g), { y: '#f2b632', Y: '#ffe27a' });
}

export const SUN_ART: PixelArt = buildSunArt();

// ---------------------------------------------------------------------------
// 月亮(夜晚窗户,月牙)
// ---------------------------------------------------------------------------
function buildMoonArt(): PixelArt {
  const g = createGrid(16, 16);
  for (let y = 0; y < 16; y += 1) {
    for (let x = 0; x < 16; x += 1) {
      const outer = (x - 7.5) ** 2 + (y - 7.5) ** 2 <= 45;
      const cut = (x - 10.5) ** 2 + (y - 5.5) ** 2 <= 38;
      if (outer && !cut) putPixel(g, x, y, 'y');
    }
  }
  return renderPixelArt(gridToRows(g), { y: '#f6e7a8' });
}

export const MOON_ART: PixelArt = buildMoonArt();

// ---------------------------------------------------------------------------
// 星星(夜晚窗户点缀)
// ---------------------------------------------------------------------------
export const STAR_ART: PixelArt = renderPixelArt(
  ['..y..', '..y..', 'yyWyy', '..y..', '..y..'],
  { y: '#f6e7a8', W: '#ffffff' },
);

// ---------------------------------------------------------------------------
// 时钟图标(统计页/顶栏装饰)
// ---------------------------------------------------------------------------
function buildClockRows(): string[] {
  const g = createGrid(16, 16);
  fillRect(g, 3, 1, 10, 1, 'a');
  fillRect(g, 2, 2, 1, 2, 'a');
  fillRect(g, 13, 2, 1, 2, 'a');
  fillRect(g, 1, 4, 1, 8, 'a');
  fillRect(g, 14, 4, 1, 8, 'a');
  fillRect(g, 2, 12, 1, 2, 'a');
  fillRect(g, 13, 12, 1, 2, 'a');
  fillRect(g, 3, 14, 10, 1, 'a');
  fillRect(g, 4, 2, 8, 1, 'a');
  fillRect(g, 4, 13, 8, 1, 'a');
  fillRect(g, 2, 7, 1, 2, 'a');
  fillRect(g, 13, 7, 1, 2, 'a');
  // 表盘
  fillRect(g, 3, 3, 10, 10, 'f');
  fillRect(g, 4, 2, 8, 1, 'f');
  fillRect(g, 4, 13, 8, 1, 'f');
  fillRect(g, 2, 4, 1, 8, 'f');
  fillRect(g, 13, 4, 1, 8, 'f');
  // 指针
  fillRect(g, 7, 5, 2, 1, 'h');
  fillRect(g, 8, 4, 2, 5, 'h');
  fillRect(g, 8, 8, 3, 2, 'h');
  return gridToRows(g);
}

export const CLOCK_ART: PixelArt = renderPixelArt(buildClockRows(), {
  a: '#8f6238',
  f: '#f7ecd0',
  h: '#2b2b2b',
});
