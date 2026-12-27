import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { DailyTask } from '../api/types';
import { formatClock, formatDateLabel, monthRange, toDateKey } from '../utils/format';
import { FlowerBurst } from './FlowerBurst';
import { Modal } from './Modal';

interface CalendarModalProps {
  onClose: () => void;
}

const WEEK_HEADERS = ['一', '二', '三', '四', '五', '六', '日'] as const;
const MAX_TITLE_LENGTH = 100;

interface BurstItem {
  id: number;
  taskId: string;
}

/**
 * 自习室墙上日历弹窗:
 * - 月历展示每一天的任务完成情况(已完成/总数,全部完成打勾)
 * - 选中任意一天查看当日任务栏,可添加任务、点击切换完成(完成后喷像素花)
 * - 底部入口可跳转「学习统计」
 */
export function CalendarModal({ onClose }: CalendarModalProps) {
  const navigate = useNavigate();
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDateKey(today), [today]);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayKey);

  const [monthTasks, setMonthTasks] = useState<DailyTask[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [newTitle, setNewTitle] = useState('');
  const [adding, setAdding] = useState(false);
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [bursts, setBursts] = useState<BurstItem[]>([]);
  const burstSeq = useRef(0);

  const { daysInMonth, firstWeekday, from, to } = useMemo(
    () => monthRange(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  // 拉取当前显示月份的全部任务(按日期分组展示在月历格子里)
  useEffect(() => {
    let cancelled = false;
    setMonthTasks(null);
    setLoadError('');
    api<{ tasks: DailyTask[] }>(`/api/tasks?from=${from}&to=${to}`)
      .then((data) => {
        if (!cancelled) setMonthTasks(data.tasks);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : '加载每日任务失败');
      });
    return () => {
      cancelled = true;
    };
  }, [from, to, reloadKey]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, DailyTask[]>();
    for (const task of monthTasks ?? []) {
      const list = map.get(task.date);
      if (list) list.push(task);
      else map.set(task.date, [task]);
    }
    return map;
  }, [monthTasks]);

  const cells = useMemo(() => {
    const list: Array<{ key: string; day: number } | null> = [];
    for (let i = 0; i < firstWeekday; i += 1) list.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      list.push({ key: toDateKey(new Date(viewYear, viewMonth, day)), day });
    }
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [firstWeekday, daysInMonth, viewYear, viewMonth]);

  const selectedTasks = tasksByDate.get(selectedDate) ?? [];
  const selectedDone = selectedTasks.filter((t) => t.done).length;
  const viewingToday = viewYear === today.getFullYear() && viewMonth === today.getMonth();

  const changeMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    const nextYear = next.getFullYear();
    const nextMonth = next.getMonth();
    setViewYear(nextYear);
    setViewMonth(nextMonth);
    const isTodayMonth = nextYear === today.getFullYear() && nextMonth === today.getMonth();
    setSelectedDate(isTodayMonth ? todayKey : toDateKey(next));
    setActionError('');
  };

  const goToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDate(todayKey);
    setActionError('');
  };

  const removeBurst = useCallback((id: number) => {
    setBursts((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title || adding) return;
    setAdding(true);
    setActionError('');
    try {
      const data = await api<{ task: DailyTask }>('/api/tasks', {
        method: 'POST',
        body: { date: selectedDate, title },
      });
      // 请求期间可能已切换月份,只把属于当前显示月份的新任务并入列表
      if (data.task.date >= from && data.task.date <= to) {
        setMonthTasks((prev) => [...(prev ?? []), data.task]);
      }
      setNewTitle('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : '添加任务失败,请重试');
    } finally {
      setAdding(false);
    }
  };

  const handleToggle = async (task: DailyTask) => {
    if (busyId) return;
    const nextDone = !task.done;
    const optimistic: DailyTask = {
      ...task,
      done: nextDone,
      completedAt: nextDone ? new Date().toISOString() : null,
    };
    setBusyId(task.id);
    setActionError('');
    // 乐观切换:勾选完成立即更新并喷像素花
    setMonthTasks((prev) => (prev ?? []).map((t) => (t.id === task.id ? optimistic : t)));
    if (nextDone) {
      burstSeq.current += 1;
      const burstId = burstSeq.current;
      setBursts((prev) => [...prev, { id: burstId, taskId: task.id }]);
    }
    try {
      const data = await api<{ task: DailyTask }>(`/api/tasks/${task.id}`, {
        method: 'PATCH',
        body: { done: nextDone },
      });
      setMonthTasks((prev) => (prev ?? []).map((t) => (t.id === data.task.id ? data.task : t)));
    } catch (err) {
      // 失败回滚到点击前的状态
      setMonthTasks((prev) => (prev ?? []).map((t) => (t.id === task.id ? task : t)));
      setActionError(err instanceof Error ? err.message : '更新任务失败,请重试');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (task: DailyTask) => {
    if (busyId) return;
    setBusyId(task.id);
    setActionError('');
    try {
      await api<{ ok: boolean }>(`/api/tasks/${task.id}`, { method: 'DELETE' });
      setMonthTasks((prev) => (prev ?? []).filter((t) => t.id !== task.id));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : '删除任务失败,请重试');
    } finally {
      setBusyId(null);
    }
  };

  const goStats = () => {
    onClose();
    navigate('/stats');
  };

  return (
    <Modal title="自习室日历 · 每日任务" onClose={onClose} width={560}>
      <div className="cal-modal">
        <section className="cal-board" aria-label="月历">
          <div className="cal-nav">
            <button type="button" className="pixel-btn small" onClick={() => changeMonth(-1)} aria-label="上一个月">
              ◀
            </button>
            <span className="cal-month">
              {viewYear} 年 {viewMonth + 1} 月
            </span>
            <button type="button" className="pixel-btn small" onClick={() => changeMonth(1)} aria-label="下一个月">
              ▶
            </button>
            <button
              type="button"
              className="pixel-btn small cal-today-btn"
              onClick={goToday}
              disabled={viewingToday && selectedDate === todayKey}
            >
              回到今天
            </button>
          </div>

          <div className="cal-weekdays" aria-hidden="true">
            {WEEK_HEADERS.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>

          <div className="cal-grid" role="group" aria-label={`${viewYear} 年 ${viewMonth + 1} 月日历`}>
            {cells.map((cell, idx) => {
              if (!cell) return <span key={`empty-${idx}`} className="cal-day-empty" aria-hidden="true" />;
              const list = tasksByDate.get(cell.key) ?? [];
              const total = list.length;
              const done = list.filter((t) => t.done).length;
              const selected = cell.key === selectedDate;
              const isToday = cell.key === todayKey;
              const allDone = total > 0 && done === total;
              const cls = [
                'cal-day',
                selected ? 'selected' : '',
                isToday ? 'today' : '',
                total > 0 ? (allDone ? 'all-done' : 'has-open') : '',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <button
                  key={cell.key}
                  type="button"
                  className={cls}
                  aria-pressed={selected}
                  aria-label={`${cell.day} 日${total > 0 ? `,任务已完成 ${done}/${total}` : ',没有任务'}`}
                  onClick={() => {
                    setSelectedDate(cell.key);
                    setActionError('');
                  }}
                >
                  <span className="cal-day-num">{cell.day}</span>
                  {total > 0 && (
                    <span className="cal-day-progress">{allDone ? `✓${done}/${total}` : `${done}/${total}`}</span>
                  )}
                </button>
              );
            })}
          </div>

          <p className="cal-legend muted small">
            <span className="cal-legend-dot all-done" aria-hidden="true" />
            当天任务全部完成
            <span className="cal-legend-dot has-open" aria-hidden="true" />
            还有未完成任务
            {monthTasks === null && !loadError && <span>· 加载中…</span>}
          </p>

          {loadError && (
            <div className="cal-load-error">
              <p className="form-error" role="alert">
                {loadError}
              </p>
              <button type="button" className="pixel-btn small" onClick={() => setReloadKey((k) => k + 1)}>
                重试
              </button>
            </div>
          )}
        </section>

        <section className="cal-tasks" aria-label="当日任务栏">
          <div className="cal-tasks-head">
            <h4 className="cal-tasks-title">
              <span>{formatDateLabel(selectedDate)}</span>
              <span className="cal-tasks-sub">任务栏</span>
            </h4>
            <span className={`badge${selectedTasks.length > 0 && selectedDone === selectedTasks.length ? ' cal-badge-done' : ''}`}>
              已完成 {selectedDone}/{selectedTasks.length}
            </span>
          </div>

          <form className="cal-add-form" onSubmit={handleAdd}>
            <input
              className="pixel-input"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={`给 ${formatDateLabel(selectedDate)} 添加一条任务…`}
              maxLength={MAX_TITLE_LENGTH}
              aria-label="任务内容"
            />
            <button type="submit" className="pixel-btn small primary" disabled={adding || !newTitle.trim()}>
              {adding ? '添加中…' : '添加任务'}
            </button>
          </form>

          {actionError && (
            <p className="form-error" role="alert">
              {actionError}
            </p>
          )}

          {monthTasks === null && !loadError && <p className="muted small cal-empty">正在读取这一天的任务…</p>}

          {monthTasks !== null && selectedTasks.length === 0 && (
            <p className="muted small cal-empty">这一天还没有任务,在上方输入框添加一个吧。</p>
          )}

          {selectedTasks.length > 0 && (
            <div className="cal-task-list">
              {selectedTasks.map((task) => (
                <div className={`cal-task${task.done ? ' done' : ''}`} key={task.id}>
                  <button
                    type="button"
                    className="cal-task-toggle"
                    aria-pressed={task.done}
                    onClick={() => void handleToggle(task)}
                    disabled={busyId === task.id}
                  >
                    <span className="cal-check" aria-hidden="true">
                      {task.done ? '✓' : ''}
                    </span>
                    <span className="cal-task-title">{task.title}</span>
                    {task.done && task.completedAt && (
                      <span className="cal-task-time">{formatClock(task.completedAt)} 完成</span>
                    )}
                  </button>
                  <button
                    type="button"
                    className="cal-task-del"
                    onClick={() => void handleDelete(task)}
                    disabled={busyId === task.id}
                    aria-label={`删除任务:${task.title}`}
                    title="删除任务"
                  >
                    ×
                  </button>
                  {bursts
                    .filter((b) => b.taskId === task.id)
                    .map((b) => (
                      <FlowerBurst key={b.id} onDone={() => removeBurst(b.id)} />
                    ))}
                </div>
              ))}
            </div>
          )}
        </section>

        <footer className="cal-footer">
          <span className="muted small">任务按天保存,切换日期或月份可回看每一天的完成记录</span>
          <button type="button" className="pixel-btn small" onClick={goStats}>
            查看统计情况表 →
          </button>
        </footer>
      </div>
    </Modal>
  );
}
