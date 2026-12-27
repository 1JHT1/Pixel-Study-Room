import { MOON_ART, SUN_ART } from '../pixel/sprites';
import { useThemeStore } from '../store/themeStore';
import { PixelSprite } from './PixelSprite';

/** 白天/黑夜主题切换按钮 */
export function ThemeToggle() {
  const theme = useThemeStore((s) => s.theme);
  const toggle = useThemeStore((s) => s.toggleTheme);
  const isNight = theme === 'night';
  return (
    <button
      type="button"
      className="pixel-btn small theme-toggle"
      onClick={toggle}
      title={isNight ? '切换到白天' : '切换到黑夜'}
      aria-label="切换白天/黑夜主题"
    >
      <PixelSprite art={isNight ? MOON_ART : SUN_ART} size={14} />
      <span>{isNight ? '夜晚' : '白天'}</span>
    </button>
  );
}
