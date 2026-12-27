import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import {
  ACHIEVEMENT_BOARD_SLOTS,
  type Achievement,
  type RoomLayout,
  type SeatState,
  type StudySession,
} from '../api/types';
import { AchievementModal } from '../components/AchievementModal';
import { CalendarModal } from '../components/CalendarModal';
import { EnterModal } from '../components/EnterModal';
import { PixelSprite } from '../components/PixelSprite';
import { TableUnit } from '../components/TableUnit';
import { TopBar } from '../components/TopBar';
import { getBadge } from '../pixel/badges';
import { CLOCK_ART, MOON_ART, STAR_ART, SUN_ART } from '../pixel/sprites';
import { BOOKSHELF_ART } from '../pixel/voxelSprites';
import { useAuthStore } from '../store/authStore';
import { WEEKDAY_LABELS } from '../utils/format';

const POLL_INTERVAL_MS = 8000;
const LEFT_TABLES = ['A', 'B', 'C'];
const RIGHT_TABLES = ['D', 'E', 'F'];

interface TableGroup {
  id: string;
  left: SeatState[];
  right: SeatState[];
}

export function RoomPage() {
  const navigate = useNavigate();
  const setActiveSession = useAuthStore((s) => s.setActiveSession);
  const [layout, setLayout] = useState<RoomLayout | null>(null);
  const [loadError, setLoadError] = useState('');
  const [selectedSeat, setSelectedSeat] = useState<SeatState | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [achievementOpen, setAchievementOpen] = useState(false);
  const [achievements, setAchievements] = useState<Achievement[] | null>(null);
  const [toast, setToast] = useState('');
  const toastTimer = useRef<number | null>(null);
  const today = new Date();

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2600);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const loadLayout = useCallback(async (silent = false) => {
    try {
      const data = await api<RoomLayout>('/api/room/layout');
      setLayout(data);
      setLoadError('');
    } catch (err) {
      if (!silent) setLoadError(err instanceof Error ? err.message : '加载自习室失败');
    }
  }, []);

  const loadAchievements = useCallback(async () => {
    try {
      const data = await api<{ achievements: Achievement[] }>('/api/achievements');
      setAchievements(data.achievements);
    } catch {
      // 成就栏加载失败时不阻塞自习室;打开成就栏弹窗后可点击重新加载
    }
  }, []);

  useEffect(() => {
    void loadAchievements();
  }, [loadAchievements]);

  useEffect(() => {
    void loadLayout();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadLayout(true);
    }, POLL_INTERVAL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void loadLayout(true);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [loadLayout]);

  const tableGroups = useMemo<TableGroup[]>(() => {
    const map = new Map<string, { left: SeatState[]; right: SeatState[] }>();
    for (const seat of layout?.seats ?? []) {
      let group = map.get(seat.tableId);
      if (!group) {
        group = { left: [], right: [] };
        map.set(seat.tableId, group);
      }
      if (seat.side === 'left') group.left.push(seat);
      else group.right.push(seat);
    }
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([id, group]) => ({
        id,
        left: [...group.left].sort((a, b) => a.index - b.index),
        right: [...group.right].sort((a, b) => a.index - b.index),
      }));
  }, [layout]);

  const leftTables = tableGroups.filter((t) => LEFT_TABLES.includes(t.id));
  const rightTables = tableGroups.filter((t) => RIGHT_TABLES.includes(t.id));
  const myActive = layout?.myActiveSession ?? null;
  const occupiedCount = layout ? layout.seats.filter((s) => s.occupied !== null).length : 0;

  const achievementSlots = useMemo(() => {
    const map = new Map<number, Achievement>();
    for (const item of achievements ?? []) {
      if (!item.stored && item.slot !== null) map.set(item.slot, item);
    }
    return map;
  }, [achievements]);
  const litAchievements = (achievements ?? []).filter((a) => a.lit).length;

  const handleSeatClick = (seat: SeatState) => {
    const occ = seat.occupied;
    if (occ) {
      if (occ.isSelf) navigate(`/study/${occ.sessionId}`);
      else showToast(`${seat.id} 座已被 ${occ.username} 占用`);
      return;
    }
    if (myActive) {
      showToast(`你已在 ${myActive.seatId} 座自习中,请先结束当前自习或返回继续`);
      return;
    }
    setSelectedSeat(seat);
  };

  const handleEntered = (session: StudySession) => {
    setActiveSession(session);
    setSelectedSeat(null);
    navigate(`/study/${session.id}`);
  };

  const handleExisting = (sessionId: string) => {
    setSelectedSeat(null);
    showToast('你已在自习中,已为你返回当前自习');
    navigate(`/study/${sessionId}`);
  };

  return (
    <div className="page room-page">
      <TopBar />
      <main className="room-main">
        <div className="room pixel-panel" aria-label="像素自习室">
          <div className="room-wall">
            <div className="room-sign pixel-panel">
              <PixelSprite art={CLOCK_ART} size={18} />
              <span>像素自习室 · 2 列 × 3 桌 · 24 座</span>
            </div>
            <div className="room-shelf shelf-left" aria-hidden="true">
              <PixelSprite art={BOOKSHELF_ART} size={64} className="shelf-art" style={{ width: 52, height: 'auto' }} />
            </div>
            <div className="room-shelf shelf-right" aria-hidden="true">
              <PixelSprite art={BOOKSHELF_ART} size={64} className="shelf-art" style={{ width: 52, height: 'auto' }} />
            </div>
            <button
              type="button"
              className="room-calendar"
              onClick={() => setCalendarOpen(true)}
              aria-label="打开日历:添加每日任务、查看每日完成记录或进入学习统计"
              title="点击打开日历:添加当日任务 / 回看每日完成记录 / 进入学习统计"
            >
              <span className="calendar-rings" aria-hidden="true">
                <span className="calendar-ring" />
                <span className="calendar-ring" />
              </span>
              <span className="calendar-head">{today.getMonth() + 1} 月</span>
              <span className="calendar-day">{today.getDate()}</span>
              <span className="calendar-week">{WEEKDAY_LABELS[today.getDay()]}</span>
              <span className="calendar-hint">点击开日历</span>
            </button>
            <button
              type="button"
              className="room-achievements"
              onClick={() => {
                setAchievementOpen(true);
                void loadAchievements();
              }}
              aria-label="打开成就栏:添加成就、点亮像素徽章、查看宝箱"
              title="点击打开成就栏:添加成就 / 点亮像素徽章 / 宝箱"
            >
              <span className="room-ach-head">
                <span className="room-ach-title">成就栏</span>
                <span className="room-ach-count">亮{litAchievements}</span>
              </span>
              <span className="room-ach-grid" aria-hidden="true">
                {Array.from({ length: ACHIEVEMENT_BOARD_SLOTS }, (_, slot) => {
                  const item = achievementSlots.get(slot);
                  if (!item) return <span key={slot} className="room-ach-slot empty" />;
                  return (
                    <span key={slot} className={`room-ach-slot ${item.lit ? 'lit' : 'unlit'}`}>
                      <PixelSprite art={getBadge(item.badgeType).art} size={14} />
                    </span>
                  );
                })}
              </span>
              <span className="room-ach-hint">点击管理徽章</span>
            </button>
            <div className="room-window" aria-hidden="true">
              <div className="window-frame">
                <div className="window-pane">
                  <div className="window-sky">
                    <div className="sky-sun">
                      <PixelSprite art={SUN_ART} size={34} />
                    </div>
                    <div className="sky-moon">
                      <PixelSprite art={MOON_ART} size={30} />
                    </div>
                    <div className="sky-star star-1">
                      <PixelSprite art={STAR_ART} size={10} />
                    </div>
                    <div className="sky-star star-2">
                      <PixelSprite art={STAR_ART} size={8} />
                    </div>
                    <div className="sky-star star-3">
                      <PixelSprite art={STAR_ART} size={8} />
                    </div>
                  </div>
                  <div className="window-bars" />
                </div>
              </div>
            </div>
          </div>

          <div className="room-floor">
            {loadError && !layout ? (
              <div className="room-error">
                <p>{loadError}</p>
                <button
                  type="button"
                  className="pixel-btn"
                  onClick={() => {
                    setLoadError('');
                    void loadLayout();
                  }}
                >
                  重试
                </button>
              </div>
            ) : !layout ? (
              <div className="room-loading">正在布置自习室…</div>
            ) : (
              <div className="room-stage">
                <div className="room-aisle" aria-hidden="true" />
                <div className="room-grid">
                  <div className="table-col">
                    {leftTables.map((table) => (
                      <TableUnit
                        key={table.id}
                        tableId={table.id}
                        left={table.left}
                        right={table.right}
                        onSeatClick={handleSeatClick}
                      />
                    ))}
                  </div>
                  <div className="table-col">
                    {rightTables.map((table) => (
                      <TableUnit
                        key={table.id}
                        tableId={table.id}
                        left={table.left}
                        right={table.right}
                        onSeatClick={handleSeatClick}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="room-status pixel-panel">
          <div className="status-tip">
            <span className="status-count">座位 {occupiedCount}/24</span>
            <span className="status-text">点击空座位进入自习 · 每 8 秒自动刷新</span>
          </div>
          <div className="status-actions">
            {myActive ? (
              <>
                <span className="muted small">你正在 {myActive.seatId} 座自习中</span>
                <button
                  type="button"
                  className="pixel-btn small primary"
                  onClick={() => navigate(`/study/${myActive.sessionId}`)}
                >
                  返回自习 →
                </button>
              </>
            ) : (
              <>
                <span className="muted small">点击空座位开始学习</span>
                <button type="button" className="pixel-btn small" onClick={() => navigate('/avatar')}>
                  更换形象
                </button>
              </>
            )}
          </div>
        </div>
      </main>

      {calendarOpen && <CalendarModal onClose={() => setCalendarOpen(false)} />}

      {achievementOpen && (
        <AchievementModal
          achievements={achievements}
          onAchievementsChange={setAchievements}
          onReload={loadAchievements}
          onClose={() => setAchievementOpen(false)}
        />
      )}

      {selectedSeat && (
        <EnterModal
          seat={selectedSeat}
          onClose={() => setSelectedSeat(null)}
          onRefresh={() => {
            void loadLayout(true);
          }}
          onEntered={handleEntered}
          onExisting={handleExisting}
        />
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
