import type { CSSProperties } from 'react';
import type { PixelArt } from '../pixel/engine';

interface PixelSpriteProps {
  art: PixelArt;
  size?: number;
  className?: string;
  style?: CSSProperties;
  title?: string;
}

/** 通用像素素材组件(绿植 / 台灯 / 椅子 / 太阳 / 月亮等) */
export function PixelSprite({ art, size = 32, className, style, title }: PixelSpriteProps) {
  return (
    <svg
      viewBox={`0 0 ${art.width} ${art.height}`}
      className={className}
      role={title ? 'img' : 'presentation'}
      aria-label={title}
      shapeRendering="crispEdges"
      style={{
        width: size,
        height: size,
        display: 'block',
        flexShrink: 0,
        imageRendering: 'pixelated',
        ...style,
      }}
    >
      {art.paths.map((p, idx) => (
        <path key={idx} d={p.d} fill={p.fill} />
      ))}
    </svg>
  );
}
