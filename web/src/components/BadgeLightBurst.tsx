import { useEffect, useMemo, useRef, type CSSProperties } from 'react';

interface BadgeLightBurstProps {
  /** 动画播放完毕后的清理回调 */
  onDone: () => void;
}

const SPARK_COLORS = ['#ffe066', '#fff8ea', '#ffd34d', '#ff9f68', '#8ee6ff', '#ffb3c1'];

interface Spark {
  tx: number;
  ty: number;
  rot: number;
  delay: number;
  size: number;
  color: string;
}

/** 生成向四周飞散的像素星芒参数 */
function makeSparks(): Spark[] {
  const count = 12;
  const list: Spark[] = [];
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
    const dist = 34 + Math.random() * 34;
    list.push({
      tx: Math.round(Math.cos(angle) * dist),
      ty: Math.round(Math.sin(angle) * dist),
      rot: (Math.random() < 0.5 ? -1 : 1) * (90 + Math.round(Math.random() * 180)),
      delay: Math.round(Math.random() * 80),
      size: 10 + Math.round(Math.random() * 8),
      color: SPARK_COLORS[i % SPARK_COLORS.length],
    });
  }
  return list;
}

/** 点亮成就徽章时的像素星芒 + 闪光 + 菱形光环特效(定位在徽章槽位内,以槽位中心为发射点) */
export function BadgeLightBurst({ onDone }: BadgeLightBurstProps) {
  const sparks = useMemo(makeSparks, []);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const timer = window.setTimeout(() => doneRef.current(), 1100);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <span className="badge-light-burst" aria-hidden="true">
      <span className="badge-burst-flash" />
      <span className="badge-burst-ring ring-1" />
      <span className="badge-burst-ring ring-2" />
      {sparks.map((s, i) => (
        <span
          key={i}
          className="badge-spark"
          style={
            {
              '--tx': `${s.tx}px`,
              '--ty': `${s.ty}px`,
              '--rot': `${s.rot}deg`,
              '--delay': `${s.delay}ms`,
              '--size': `${s.size}px`,
            } as CSSProperties
          }
        >
          <svg viewBox="0 0 5 5" shapeRendering="crispEdges" focusable="false">
            <rect x="2" y="0" width="1" height="5" fill={s.color} />
            <rect x="0" y="2" width="5" height="1" fill={s.color} />
            <rect x="2" y="2" width="1" height="1" fill="#ffffff" />
          </svg>
        </span>
      ))}
    </span>
  );
}
