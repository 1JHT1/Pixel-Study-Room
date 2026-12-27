import { NavLink, useNavigate } from 'react-router-dom';
import { DEFAULT_AVATAR } from '../api/types';
import { useAuthStore } from '../store/authStore';
import { PixelAvatar } from './PixelAvatar';
import { ThemeToggle } from './ThemeToggle';

/** 顶部栏:品牌、导航、主题切换、当前用户像素头像与退出 */
export function TopBar() {
  const user = useAuthStore((s) => s.user);
  const avatar = useAuthStore((s) => s.avatar);
  const activeSession = useAuthStore((s) => s.activeSession);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const navClass = ({ isActive }: { isActive: boolean }) => `nav-link${isActive ? ' active' : ''}`;

  return (
    <header className="topbar pixel-panel">
      <button type="button" className="brand" onClick={() => navigate('/room')} title="回到自习室">
        <span className="brand-mark" aria-hidden="true" />
        <span className="brand-name">像素自习室</span>
      </button>

      <nav className="topbar-nav" aria-label="主导航">
        <NavLink to="/room" className={navClass}>
          自习室
        </NavLink>
        <NavLink to="/stats" className={navClass}>
          学习统计
        </NavLink>
        <NavLink to="/avatar" className={navClass}>
          形象设计
        </NavLink>
        {activeSession && (
          <NavLink to={`/study/${activeSession.id}`} className={navClass}>
            自习中 · {activeSession.seatId}
          </NavLink>
        )}
      </nav>

      <div className="topbar-right">
        <ThemeToggle />
        <div className="user-chip" title={user?.email}>
          <PixelAvatar config={avatar ?? DEFAULT_AVATAR} size={30} />
          <span className="user-name">{user?.username}</span>
        </div>
        <button type="button" className="pixel-btn small" onClick={handleLogout}>
          退出
        </button>
      </div>
    </header>
  );
}
