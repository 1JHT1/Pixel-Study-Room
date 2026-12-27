import { useEffect, useMemo, useRef, type CSSProperties } from 'react';

interface FlowerBurstProps {
  /** 动画播放完毕后的清理回调 */
  onDone: () => void;
}

/** 像素花配色:花瓣 + 花心 */
const FLOWER_COLORS: ReadonlyArray<{ petal: string; core: string }> = [
  { petal: '#ff7aa2', core: '#ffe066' },
  { petal: '#ffd447', core: '#e05a5a' },
  { petal: '#7bd88f', core: '#fff3b0' },
  { petal: '#ff9364', core: '#fff3b0' },
  { petal: '#b48cff', core: '#ffe066' },
  { petal: '#63c5ff', core: '#fff3b0' },
];

// 5×5 像素花:中心 1 格花心,其余 12 格花瓣
const PETAL_CELLS: ReadonlyArray<[number, number]> = [
  [2, 0],
  [1, 1],
  [2, 1],
  [3, 1],
  [0, 2],
  [1, 2],
  [3, 2],
  [4, 2],
  [1, 3],
  [2, 3],
  [3, 3],
  [2, 4],
];

function PixelFlower({ petal, core }: { petal: string; core: string }) {
  return (
    <svg viewBox="0 0 5 5" shapeRendering="crispEdges" focusable="false">
      {PETAL_CELLS.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={petal} />
      ))}
      <rect x="2" y="2" width="1" height="1" fill={core} />
    </svg>
  );
}

interface Particle {
  tx: number;
  ty: number;
  rot: number;
  delay: number;
  size: number;
  color: { petal: string; core: string };
}

/** 生成向上扇形喷射的粒子参数(位置/旋转/延迟/大小/配色) */
function makeParticles(): Particle[] {
  const count = 14;
  const list: Particle[] = [];
  for (let i = 0; i < count; i += 1) {
    const angle = (-172 + (164 * i) / (count - 1) + Math.random() * 14) * (Math.PI / 180);
    const dist = 38 + Math.random() * 54;
    list.push({
      tx: Math.round(Math.cos(angle) * dist),
      ty: Math.round(Math.sin(angle) * dist),
      rot: (Math.random() < 0.5 ? -1 : 1) * (90 + Math.round(Math.random() * 270)),
      delay: Math.round(Math.random() * 110),
      size: 14 + Math.round(Math.random() * 8),
      color: FLOWER_COLORS[i % FLOWER_COLORS.length],
    });
  }
  return list;
}

/** 任务完成时从任务项中心喷出的像素花粒子(定位相对于最近的 position: relative 祖先) */
export function FlowerBurst({ onDone }: FlowerBurstProps) {
  const particles = useMemo(makeParticles, []);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const timer = window.setTimeout(() => doneRef.current(), 1000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <span className="flower-burst" aria-hidden="true">
      {particles.map((p, i) => (
        <span
          key={i}
          className="flower-particle"
          style={
            {
              '--tx': `${p.tx}px`,
              '--ty': `${p.ty}px`,
              '--rot': `${p.rot}deg`,
              '--delay': `${p.delay}ms`,
              '--size': `${p.size}px`,
            } as CSSProperties
          }
        >
          <PixelFlower petal={p.color.petal} core={p.color.core} />
        </span>
      ))}
    </span>
  );
}
