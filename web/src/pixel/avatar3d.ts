// 像素 3D 形象:在 32×32 像素形象基础上沿右上方向挤出厚度并加倒角明暗与地面投影
// 输出 40×40 像素画(SVG),全站头像统一为立体像素外观

import type { AvatarConfig } from '../api/types';
import { avatarPalette, buildAvatarGrid } from './avatar';
import { shadeHex } from './color';
import { renderColorGrid, type PixelArt } from './engine';

const ART_SIZE = 40;
const SRC_SIZE = 32;
const OFFSET_X = 2;
const OFFSET_Y = 4;
const DEPTH = 3;

export function buildAvatarArt3D(config: AvatarConfig): PixelArt {
  const grid = buildAvatarGrid(config);
  const palette = avatarPalette(config);
  const colorAt = (x: number, y: number): string | null => {
    if (x < 0 || y < 0 || x >= SRC_SIZE || y >= SRC_SIZE) return null;
    const token = grid[y]?.[x];
    if (!token || token === '.') return null;
    return palette[token] ?? null;
  };

  const canvas: (string | null)[][] = Array.from({ length: ART_SIZE }, () => Array<string | null>(ART_SIZE).fill(null));

  // 1) 脚下像素投影(先画在底层,已有角色像素不覆盖)
  const shadow = 'rgba(26, 15, 8, 0.28)';
  const shadowSoft = 'rgba(26, 15, 8, 0.16)';
  const paintShadowRow = (y: number, x0: number, x1: number, c: string) => {
    for (let x = x0; x <= x1; x += 1) {
      if (x >= 0 && x < ART_SIZE && y >= 0 && y < ART_SIZE && !canvas[y][x]) canvas[y][x] = c;
    }
  };
  paintShadowRow(35, 12, 29, shadowSoft);
  paintShadowRow(36, 10, 31, shadow);
  paintShadowRow(37, 14, 27, shadow);

  // 2) 立体厚度:沿右上 (+1, -1) 挤出 DEPTH 格,越靠里越暗
  for (let d = DEPTH; d >= 1; d -= 1) {
    const darken = 0.26 + (d - 1) * 0.11;
    for (let y = 0; y < SRC_SIZE; y += 1) {
      for (let x = 0; x < SRC_SIZE; x += 1) {
        const base = colorAt(x, y);
        if (!base) continue;
        const tx = OFFSET_X + x + d;
        const ty = OFFSET_Y + y - d;
        if (tx < 0 || tx >= ART_SIZE || ty < 0 || ty >= ART_SIZE) continue;
        canvas[ty][tx] = shadeHex(base, -darken);
      }
    }
  }

  // 3) 正面:顶部/右侧/底部轮廓加倒角高光与暗边,增强像素块体积感
  for (let y = 0; y < SRC_SIZE; y += 1) {
    for (let x = 0; x < SRC_SIZE; x += 1) {
      const base = colorAt(x, y);
      if (!base) continue;
      let face = base;
      if (!colorAt(x, y - 1)) face = shadeHex(base, 0.22);
      else if (!colorAt(x + 1, y)) face = shadeHex(base, -0.16);
      else if (!colorAt(x, y + 1)) face = shadeHex(base, -0.08);
      canvas[OFFSET_Y + y][OFFSET_X + x] = face;
    }
  }

  return renderColorGrid(canvas);
}
