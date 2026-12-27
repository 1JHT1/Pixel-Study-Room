import { useMemo, type CSSProperties } from 'react';
import type { AvatarConfig } from '../api/types';
import { buildAvatarArt3D } from '../pixel/avatar3d';

interface PixelAvatarProps {
  config: AvatarConfig;
  size?: number;
  className?: string;
  style?: CSSProperties;
}

/** 像素 3D 形象组件:由 AvatarConfig 实时生成立体像素画(带挤出厚度/倒角/投影,SVG 禁用抗锯齿) */
export function PixelAvatar({ config, size = 64, className, style }: PixelAvatarProps) {
  const art = useMemo(() => buildAvatarArt3D(config), [config]);
  return (
    <svg
      viewBox={`0 0 ${art.width} ${art.height}`}
      className={className}
      role="img"
      aria-label="像素形象"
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
