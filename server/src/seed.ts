import { prisma } from './db';

// 座位布局(文档 3.3):
// - 两列桌子:A/B/C 左列三桌,D/E/F 右列三桌
// - 每张桌子左右两侧各 2 个座位,共 2 × 3 × 4 = 24 个座位
// - 编号:A1-A4(左列 A 桌),...,F1-F4(右列 F 桌)
//   left 侧 = 1/2(index 0/1),right 侧 = 3/4(index 0/1)
const TABLE_IDS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

export interface SeatSeed {
  id: string;
  tableId: string;
  side: 'left' | 'right';
  index: number;
  x: number;
  y: number;
}

export function buildSeatSeeds(): SeatSeed[] {
  const seats: SeatSeed[] = [];
  for (const tableId of TABLE_IDS) {
    const col = 'ABC'.includes(tableId) ? 0 : 1;
    const row = 'AD'.includes(tableId) ? 0 : 'BE'.includes(tableId) ? 1 : 2;
    for (const side of ['left', 'right'] as const) {
      for (const index of [0, 1]) {
        const num = side === 'left' ? index + 1 : index + 3;
        seats.push({
          id: `${tableId}${num}`,
          tableId,
          side,
          index,
          x: col * 3 + (side === 'left' ? 0 : 2),
          y: row * 2 + index,
        });
      }
    }
  }
  return seats;
}

/** 启动时幂等写入 24 个座位 */
export async function ensureSeatSeed(): Promise<void> {
  const seeds = buildSeatSeeds();
  for (const seat of seeds) {
    await prisma.seat.upsert({
      where: { id: seat.id },
      update: seat,
      create: seat,
    });
  }
}
