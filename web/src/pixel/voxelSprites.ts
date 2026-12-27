// 像素 3D 体素素材:书桌、木椅、盆栽、台灯、书架、展示台
// 参考图风格:暖色木质图书馆 / 自习大厅,等距 2.5D 视角

import type { PixelArt } from './engine';
import { buildVoxelArt, voxelBox, type Voxel } from './voxel';

const OUTLINE = '#2a1a0e';

// ---------------------------------------------------------------------------
// 长书桌:深色木质桌面 + 桌裙 + 四角桌腿
// ---------------------------------------------------------------------------
function buildDesk(): PixelArt {
  const v: Voxel[] = [];
  const W = 14;
  const D = 7;
  // 桌面 z=3(边缘深色包边,内部木纹隔行深浅)
  for (let x = 0; x < W; x += 1) {
    for (let y = 0; y < D; y += 1) {
      const edge = x === 0 || x === W - 1 || y === 0 || y === D - 1;
      const color = edge ? '#8a5a32' : y % 2 === 1 ? '#bf8750' : '#b17a45';
      v.push({ x, y, z: 3, color });
    }
  }
  // 桌裙 z=2
  voxelBox(v, 1, 1, 2, W - 2, D - 2, 1, '#8a5a32');
  // 四角桌腿
  for (const [lx, ly] of [
    [0, 0],
    [W - 1, 0],
    [0, D - 1],
    [W - 1, D - 1],
  ]) {
    voxelBox(v, lx, ly, 0, 1, 1, 3, '#5f3c1e');
  }
  return buildVoxelArt(v, { outline: OUTLINE });
}

export const DESK_ART: PixelArt = buildDesk();

// ---------------------------------------------------------------------------
// 木椅:坐垫 + 椅背 + 椅腿
// ---------------------------------------------------------------------------
function buildChair(): PixelArt {
  const v: Voxel[] = [];
  for (const [lx, ly] of [
    [0, 0],
    [3, 0],
    [0, 3],
    [3, 3],
  ]) {
    voxelBox(v, lx, ly, 0, 1, 1, 2, '#5c3a1e');
  }
  voxelBox(v, 0, 0, 2, 4, 4, 1, '#b9824e'); // 坐垫
  voxelBox(v, 0, 0, 3, 4, 1, 2, '#9a683c'); // 椅背
  voxelBox(v, 0, 0, 5, 4, 1, 1, '#c08a52'); // 椅背顶沿
  return buildVoxelArt(v, { outline: OUTLINE });
}

export const CHAIR_ART_3D: PixelArt = buildChair();

// ---------------------------------------------------------------------------
// 立体盆栽:红陶花盆 + 层叠叶簇
// ---------------------------------------------------------------------------
function buildPlant(): PixelArt {
  const v: Voxel[] = [];
  voxelBox(v, 0, 0, 0, 4, 4, 1, '#8f3e2c'); // 盆底
  voxelBox(v, 0, 0, 1, 4, 4, 1, '#b85a3e'); // 盆沿
  voxelBox(v, 1, 1, 2, 2, 2, 1, '#3f7a3a'); // 茎
  voxelBox(v, 0, 1, 3, 3, 2, 1, '#3b8746'); // 左侧叶簇
  voxelBox(v, 1, 0, 3, 3, 3, 1, '#4a9b52'); // 右侧叶簇
  voxelBox(v, 1, 1, 4, 2, 2, 1, '#58ae5c'); // 顶部新叶
  voxelBox(v, 2, 2, 5, 1, 1, 1, '#6fc06e'); // 顶芽
  return buildVoxelArt(v, { outline: OUTLINE });
}

export const PLANT_ART_3D: PixelArt = buildPlant();

// ---------------------------------------------------------------------------
// 立体台灯:黄铜底座 + 灯杆 + 暖黄灯罩(夜晚由 CSS 发光)
// ---------------------------------------------------------------------------
function buildLamp(): PixelArt {
  const v: Voxel[] = [];
  voxelBox(v, 0, 0, 0, 3, 3, 1, '#544a3a'); // 底座
  voxelBox(v, 1, 1, 1, 1, 1, 3, '#8a7a54'); // 灯杆
  voxelBox(v, 0, 0, 4, 3, 3, 1, '#e8b84a'); // 灯罩下层
  voxelBox(v, 0, 0, 5, 3, 3, 1, '#f5d06a'); // 灯罩上层
  v.push({ x: 1, y: 1, z: 6, color: '#c79427' }); // 顶饰
  return buildVoxelArt(v, { outline: OUTLINE });
}

export const LAMP_ART_3D: PixelArt = buildLamp();

// ---------------------------------------------------------------------------
// 书架:木框 + 多层彩色书脊
// ---------------------------------------------------------------------------
function buildBookshelf(): PixelArt {
  const v: Voxel[] = [];
  const W = 6;
  const H = 13;
  const frame = '#7a4d2a';
  const shelfRows = [0, 3, 6, 9, 12];
  const bookColors = ['#a83a32', '#3f7f8f', '#d9a34a', '#4f7f4a', '#8a5a9a', '#c96a3a', '#e0c88a'];
  // 柜体(背板层 y=0 + 正面层 y=1)
  voxelBox(v, 0, 0, 0, W, 2, H, '#4f3019');
  for (let z = 0; z < H; z += 1) {
    for (let x = 0; x < W; x += 1) {
      const isFrame = x === 0 || x === W - 1 || shelfRows.includes(z);
      const row = Math.floor((z + 1) / 3);
      const color = isFrame ? frame : bookColors[(x * 3 + row * 2 + z) % bookColors.length];
      // 覆盖正面层,使彩色书脊显示在 y+1 可见面
      v.push({ x, y: 1, z, color });
    }
  }
  // 柜顶封边
  voxelBox(v, 0, 0, H - 1, W, 2, 1, frame);
  return buildVoxelArt(v, { outline: OUTLINE });
}

export const BOOKSHELF_ART: PixelArt = buildBookshelf();

// ---------------------------------------------------------------------------
// 展示台(形象设计页):木边 + 金线 + 红底青纹地毯的方形矮台
// ---------------------------------------------------------------------------
function buildPodium(): PixelArt {
  const v: Voxel[] = [];
  const S = 10;
  for (let z = 0; z < 2; z += 1) {
    for (let y = 0; y < S; y += 1) {
      for (let x = 0; x < S; x += 1) {
        let color = '#6f4526';
        if (z === 1) {
          const rim = x <= 1 || y <= 1 || x >= S - 2 || y >= S - 2;
          if (rim) {
            color = x === 0 || y === 0 || x === S - 1 || y === S - 1 ? '#8a5a32' : '#b9824e';
          } else {
            const cx = Math.abs(x - 4.5);
            const cy = Math.abs(y - 4.5);
            const onGoldRing = x === 2 || y === 2 || x === S - 3 || y === S - 3;
            if (cx + cy <= 1.5) color = '#2f6f63';
            else if (onGoldRing) color = '#d9b06a';
            else if ((x + y) % 2 === 0 && cx + cy <= 3.5) color = '#a6483f';
            else color = '#8e3b35';
          }
        }
        v.push({ x, y, z, color });
      }
    }
  }
  return buildVoxelArt(v, { outline: OUTLINE });
}

export const PODIUM_ART: PixelArt = buildPodium();
