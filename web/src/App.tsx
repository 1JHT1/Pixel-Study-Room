import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AvatarPage } from './pages/AvatarPage';
import { LoginPage } from './pages/LoginPage';
import { RoomPage } from './pages/RoomPage';
import { StudyPage } from './pages/StudyPage';
import { useAuthStore } from './store/authStore';

// 统计页依赖 ECharts,按需加载以减小首屏体积
const StatsPage = lazy(() => import('./pages/StatsPage').then((m) => ({ default: m.StatsPage })));

function LoadingScreen() {
  return (
    <div className="page-loading">
      <div className="page-loading-box pixel-panel">加载中…</div>
    </div>
  );
}

/** 需要登录的路由守卫:初始化前显示加载,未登录跳转登录页并记录来源 */
function RequireAuth({ children }: { children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const initialized = useAuthStore((s) => s.initialized);
  const location = useLocation();

  if (!initialized) {
    return <LoadingScreen />;
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return <>{children}</>;
}

export default function App() {
  const fetchMe = useAuthStore((s) => s.fetchMe);

  useEffect(() => {
    void fetchMe();
  }, [fetchMe]);

  return (
    <Suspense fallback={<LoadingScreen />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/avatar"
          element={
            <RequireAuth>
              <AvatarPage />
            </RequireAuth>
          }
        />
        <Route
          path="/room"
          element={
            <RequireAuth>
              <RoomPage />
            </RequireAuth>
          }
        />
        <Route
          path="/study/:sessionId"
          element={
            <RequireAuth>
              <StudyPage />
            </RequireAuth>
          }
        />
        <Route
          path="/stats"
          element={
            <RequireAuth>
              <StatsPage />
            </RequireAuth>
          }
        />
        <Route path="/" element={<Navigate to="/room" replace />} />
        <Route path="*" element={<Navigate to="/room" replace />} />
      </Routes>
    </Suspense>
  );
}
