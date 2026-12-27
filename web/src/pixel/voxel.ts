// 迷你体素渲染器:把体素模型按等距 2.5D 像素投影为 PixelArt
// 投影规则: +x 向右下, +y 向左下, +z 向上;单个体素顶面为 2:1 菱形像素块

import { shadeHex } from './color';
import { renderColorGrid, type PixelArt } from './engine';

export interface Voxel {
  x: number;
  y: number;
  z: number;
  color: string;
}

interface Point {
  x: number;
  y: number;
}

interface Face {
  points: Point[];
  color: string;
}

export interface VoxelArtOptions {
  /** 像素描边颜色,传 false 关闭 */
  outline?: string | false;
  /** 单个体素投影半宽(像素) */
  u?: number;
  /** 单个体素投影半高(像素) */
  v?: number;
  /** 单层高度(像素) */
  h?: number;
}

/** 向体素列表追加一个实心长方体 */
export function voxelBox(
  voxels: Voxel[],
  x0: number,
  y0: number,
  z0: number,
  w: number,
  d: number,
  h: number,
  color: string,
): void {
  for (let z = z0; z < z0 + h; z += 1) {
    for (let y = y0; y < y0 + d; y += 1) {
      for (let x = x0; x < x0 + w; x += 1) {
        voxels.push({ x, y, z, color });
      }
    }
  }
}

function project(x: number, y: number, z: number, u: number, v: number, h: number): Point {
  return { x: (x - y) * u, y: (x + y) * v - z * h };
}

/** 凸多边形内部判定(像素中心点) */
function pointInPolygon(poly: Point[], px: number, py: number): boolean {
  let sign = 0;
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const cross = (b.x - a.x) * (py - a.y) - (b.y - a.y) * (px - a.x);
    if (Math.abs(cross) < 1e-9) continue;
    const current = cross > 0 ? 1 : -1;
    if (sign === 0) sign = current;
    else if (sign !== current) return false;
  }
  return true;
}

function voxelFaces(v: Voxel, u: number, vStep: number, hStep: number): Face[] {
  const { x, y, z } = v;
  const p = (px: number, py: number, pz: number): Point => project(px, py, pz, u, vStep, hStep);
  const topColor = shadeHex(v.color, 0.22);
  const leftColor = shadeHex(v.color, 0.02);
  const rightColor = shadeHex(v.color, -0.24);
  return [
    {
      // 顶面
      points: [p(x, y, z + 1), p(x + 1, y, z + 1), p(x + 1, y + 1, z + 1), p(x, y + 1, z + 1)],
      color: topColor,
    },
    {
      // 左前面 (y+1)
      points: [p(x, y + 1, z + 1), p(x + 1, y + 1, z + 1), p(x + 1, y + 1, z), p(x, y + 1, z)],
      color: leftColor,
    },
    {
      // 右前面 (x+1)
      points: [p(x + 1, y, z + 1), p(x + 1, y + 1, z + 1), p(x + 1, y + 1, z), p(x + 1, y, z)],
      color: rightColor,
    },
  ];
}

/** 把体素模型渲染为像素画(自动顶/左/右三面明暗 + 可选 1px 描边) */
export function buildVoxelArt(voxels: Voxel[], options: VoxelArtOptions = {}): PixelArt {
  const u = options.u ?? 4;
  const vStep = options.v ?? 2;
  const hStep = options.h ?? 4;
  const outline = options.outline === undefined ? '#2a1a0e' : options.outline;

  // 画家算法:按 x+y+z 由后向前绘制
  const sorted = [...voxels].sort((a, b) => a.x + a.y + a.z - (b.x + b.y + b.z) || a.x - b.x || a.y - b.y || a.z - b.z);

  // 计算投影范围
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  interface DrawableFace {
    points: Point[];
    color: string;
    bbox: { minX: number; maxX: number; minY: number; maxY: number };
  }
  const drawables: DrawableFace[] = [];
  for (const voxel of sorted) {
    for (const face of voxelFaces(voxel, u, vStep, hStep)) {
      const xs = face.points.map((p) => p.x);
      const ys = face.points.map((p) => p.y);
      const bbox = {
        minX: Math.min(...xs),
        maxX: Math.max(...xs),
        minY: Math.min(...ys),
        maxY: Math.max(...ys),
      };
      minX = Math.min(minX, bbox.minX);
      maxX = Math.max(maxX, bbox.maxX);
      minY = Math.min(minY, bbox.minY);
      maxY = Math.max(maxY, bbox.maxY);
      drawables.push({ points: face.points, color: face.color, bbox });
    }
  }
  if (!Number.isFinite(minX)) {
    return renderColorGrid([]);
  }

  const offsetX = 1 - minX;
  const offsetY = 1 - minY;
  const width = Math.ceil(maxX - minX) + 3;
  const height = Math.ceil(maxY - minY) + 3;
  const grid: (string | null)[][] = Array.from({ length: height }, () => Array<string | null>(width).fill(null));

  for (const face of drawables) {
    const gx0 = Math.max(0, Math.floor(face.bbox.minX + offsetX));
    const gx1 = Math.min(width - 1, Math.ceil(face.bbox.maxX + offsetX));
    const gy0 = Math.max(0, Math.floor(face.bbox.minY + offsetY));
    const gy1 = Math.min(height - 1, Math.ceil(face.bbox.maxY + offsetY));
    for (let gy = gy0; gy <= gy1; gy += 1) {
      for (let gx = gx0; gx <= gx1; gx += 1) {
        const sampleX = gx + 0.5 - offsetX;
        const sampleY = gy + 0.5 - offsetY;
        if (sampleX < face.bbox.minX || sampleX > face.bbox.maxX || sampleY < face.bbox.minY || sampleY > face.bbox.maxY) continue;
        if (pointInPolygon(face.points, sampleX, sampleY)) grid[gy][gx] = face.color;
      }
    }
  }

  // 描边:紧贴实心像素的空像素填入描边色(基于绘制前的快照,不向外扩散)
  if (outline) {
    const filled = grid.map((row) => row.map((cell) => cell !== null));
    for (let gy = 0; gy < height; gy += 1) {
      for (let gx = 0; gx < width; gx += 1) {
        if (filled[gy][gx]) continue;
        const near =
          (gy > 0 && filled[gy - 1][gx]) ||
          (gy < height - 1 && filled[gy + 1][gx]) ||
          (gx > 0 && filled[gy][gx - 1]) ||
          (gx < width - 1 && filled[gy][gx + 1]);
        if (near) grid[gy][gx] = outline;
      }
    }
  }

  return renderColorGrid(grid);
}
