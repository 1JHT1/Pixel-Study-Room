// 像素画渲染引擎:字符矩阵 + 调色板 -> 合并同色像素行的 SVG path
// 全站头像与装饰素材(绿植/台灯/椅子/月亮等)统一使用该引擎绘制

export interface PixelArt {
  width: number;
  height: number;
  paths: { fill: string; d: string }[];
}

/** token -> 颜色;未定义或空字符串的 token 视为透明 */
export type TokenPalette = Record<string, string>;

export type Grid = string[][];

/** 把字符矩阵按颜色合并连续像素,输出 SVG path 列表(减少 DOM 节点) */
export function renderPixelArt(matrix: string[], palette: TokenPalette): PixelArt {
  const height = matrix.length;
  const width = matrix.reduce((max, row) => Math.max(max, row.length), 0);
  const byColor = new Map<string, string[]>();

  for (let y = 0; y < height; y += 1) {
    const row = matrix[y];
    let x = 0;
    while (x < width) {
      const token = row[x] ?? '.';
      const fill = palette[token];
      if (!fill) {
        x += 1;
        continue;
      }
      let w = 1;
      while (x + w < width && (row[x + w] ?? '.') === token) w += 1;
      const segments = byColor.get(fill) ?? [];
      segments.push(`M${x} ${y}h${w}v1h-${w}z`);
      byColor.set(fill, segments);
      x += w;
    }
  }

  return {
    width,
    height,
    paths: [...byColor.entries()].map(([fill, d]) => ({ fill, d: d.join('') })),
  };
}

/** 创建全透明画布 */
export function createGrid(width = 32, height = 32): Grid {
  return Array.from({ length: height }, () => Array<string>(width).fill('.'));
}

/** 填充矩形(自动裁剪越界部分) */
export function fillRect(grid: Grid, x: number, y: number, w: number, h: number, token: string): void {
  for (let yy = y; yy < y + h; yy += 1) {
    for (let xx = x; xx < x + w; xx += 1) {
      if (yy >= 0 && yy < grid.length && xx >= 0 && xx < grid[0].length) grid[yy][xx] = token;
    }
  }
}

export function putPixel(grid: Grid, x: number, y: number, token: string): void {
  if (y >= 0 && y < grid.length && x >= 0 && x < grid[0].length) grid[y][x] = token;
}

/** 把图层叠加到目标画布(只覆盖非透明像素) */
export function overlayLayer(target: Grid, layer: Grid): void {
  for (let y = 0; y < target.length; y += 1) {
    for (let x = 0; x < target[0].length; x += 1) {
      const token = layer[y]?.[x];
      if (token && token !== '.') target[y][x] = token;
    }
  }
}

export function gridToRows(grid: Grid): string[] {
  return grid.map((row) => row.join(''));
}

/** 颜色矩阵(每格为 #rrggbb / rgba 字符串或 null) -> PixelArt,用于立体像素与 3D 头像 */
export function renderColorGrid(grid: (string | null)[][]): PixelArt {
  const height = grid.length;
  const width = grid.reduce((max, row) => Math.max(max, row.length), 0);
  const byColor = new Map<string, string[]>();

  for (let y = 0; y < height; y += 1) {
    const row = grid[y];
    let x = 0;
    while (x < width) {
      const fill = row?.[x] ?? null;
      if (!fill) {
        x += 1;
        continue;
      }
      let w = 1;
      while (x + w < width && (row?.[x + w] ?? null) === fill) w += 1;
      const segments = byColor.get(fill) ?? [];
      segments.push(`M${x} ${y}h${w}v1h-${w}z`);
      byColor.set(fill, segments);
      x += w;
    }
  }

  return {
    width,
    height,
    paths: [...byColor.entries()].map(([fill, d]) => ({ fill, d: d.join('') })),
  };
}
