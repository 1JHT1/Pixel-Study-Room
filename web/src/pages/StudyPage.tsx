import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import type { StudySession } from '../api/types';
import { Modal } from '../components/Modal';
import { PixelAvatar } from '../components/PixelAvatar';
import { TopBar } from '../components/TopBar';
import { useAuthStore } from '../store/authStore';
import { formatDateTime, formatDuration } from '../utils/format';

const MAX_NOTE_LENGTH = 5000;
const MAX_FOCUS_SEGMENTS = 99;
const MAX_TASKS_DONE = 200;

export function StudyPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const setActiveSession = useAuthStore((s) => s.setActiveSession);

  const [session, setSession] = useState<StudySession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [now, setNow] = useState(() => Date.now());
  const [focusSegments, setFocusSegments] = useState(0);
  const [tasksDone, setTasksDone] = useState(0);
  const [noteText, setNoteText] = useState('');

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [leaveError, setLeaveError] = useState('');

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    api<{ session: StudySession }>(`/api/sessions/${sessionId}`)
      .then(({ session: data }) => {
        if (cancelled) return;
        if (data.status === 'finished') {
          navigate('/stats', { replace: true });
          return;
        }
        setSession(data);
        setActiveSession(data);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : '加载自习失败');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sessionId, navigate, setActiveSession]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const startMs = session ? new Date(session.startAt).getTime() : 0;
  const elapsedSec = session ? Math.max(0, Math.floor((now - startMs) / 1000)) : 0;
  const plannedSec = session ? session.plannedMinutes * 60 : 1;
  const progressPct = session ? Math.min(100, Math.round((elapsedSec / plannedSec) * 100)) : 0;
  const overtime = session !== null && elapsedSec > plannedSec;

  const noteWords = noteText.replace(/\s/g, '').length;
  const hasReview = noteText.trim().length > 0;

  const handleLeave = async () => {
    if (!sessionId || leaving) return;
    setLeaving(true);
    setLeaveError('');
    try {
      const data = await api<{ session: StudySession }>('/api/room/leave', {
        method: 'POST',
        body: { sessionId, tasksDone, focusSegments, hasReview, noteWords, noteText },
      });
      setActiveSession(null);
      navigate('/stats', { replace: true, state: { finishedSession: data.session } });
    } catch (err) {
      setLeaveError(err instanceof Error ? err.message : '结束自习失败,请重试');
      setLeaving(false);
    }
  };

  return (
    <div className="page study-page">
      <TopBar />
      <main className="page-main study-main">
        {loading && <div className="page-loading-box pixel-panel">正在进入自习状态…</div>}

        {!loading && error && (
          <div className="page-loading-box pixel-panel">
            <p className="form-error">{error}</p>
            <button type="button" className="pixel-btn" onClick={() => navigate('/room')}>
              返回自习室
            </button>
          </div>
        )}

        {!loading && session && (
          <>
            <section className="study-hero pixel-panel">
              <div className="study-avatar-wrap">
                <div className="study-avatar">
                  <PixelAvatar config={session.avatarConfig} size={148} />
                </div>
                <span className="study-seat-tag pixel-panel">{session.seatId} 座</span>
              </div>

              <div className="study-info">
                <div className="study-meta">
                  <span className={`badge ${session.isNight ? 'badge-night' : 'badge-day'}`}>
                    {session.isNight ? '夜晚学习' : '白天学习'}
                  </span>
                  <span className="muted small">开始于 {formatDateTime(session.startAt)}</span>
                  <span className="badge">计划 {session.plannedMinutes} 分钟</span>
                </div>

                <div className="study-goal">
                  <span className="study-goal-label">学习目标</span>
                  <p>{session.goalText || '未填写学习目标'}</p>
                </div>

                <div className="study-timer">{formatDuration(elapsedSec)}</div>

                <div
                  className="study-progress"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progressPct}
                  aria-label="计划时长进度"
                >
                  <div className="study-progress-fill" style={{ width: `${progressPct}%` }} />
                </div>
                <div className="study-progress-meta">
                  <span>已专注 {formatDuration(elapsedSec)}</span>
                  <span>完成计划 {progressPct}%</span>
                  {overtime && <span className="badge badge-goal">已超过计划时长</span>}
                </div>
              </div>
            </section>

            <div className="study-cards">
              <section className="study-card pixel-panel">
                <h3 className="study-card-title">专注段数</h3>
                <p className="muted small">每完成一个 25 分钟番茄钟或一段无干扰学习记 1 段,6 段为满分。</p>
                <div className="stepper">
                  <button
                    type="button"
                    className="pixel-btn"
                    onClick={() => setFocusSegments((v) => Math.max(0, v - 1))}
                    disabled={focusSegments <= 0}
                    aria-label="减少专注段数"
                  >
                    −
                  </button>
                  <span className="stepper-value">
                    {focusSegments} <small>/ 6</small>
                  </span>
                  <button
                    type="button"
                    className="pixel-btn"
                    onClick={() => setFocusSegments((v) => Math.min(MAX_FOCUS_SEGMENTS, v + 1))}
                    disabled={focusSegments >= MAX_FOCUS_SEGMENTS}
                    aria-label="增加专注段数"
                  >
                    ＋
                  </button>
                </div>
              </section>

              <section className="study-card pixel-panel">
                <h3 className="study-card-title">任务进度</h3>
                <p className="muted small">
                  {session.tasksPlanned > 0
                    ? `进入时计划 ${session.tasksPlanned} 项任务,结束时记录实际完成数。`
                    : '进入时未设置计划任务数,可记录实际完成数(有完成即记满分)。'}
                </p>
                <div className="stepper">
                  <button
                    type="button"
                    className="pixel-btn"
                    onClick={() => setTasksDone((v) => Math.max(0, v - 1))}
                    disabled={tasksDone <= 0}
                    aria-label="减少完成任务数"
                  >
                    −
                  </button>
                  <span className="stepper-value">
                    {tasksDone} <small>/ {session.tasksPlanned}</small>
                  </span>
                  <button
                    type="button"
                    className="pixel-btn"
                    onClick={() => setTasksDone((v) => Math.min(MAX_TASKS_DONE, v + 1))}
                    disabled={tasksDone >= MAX_TASKS_DONE}
                    aria-label="增加完成任务数"
                  >
                    ＋
                  </button>
                </div>
              </section>
            </div>

            <section className="study-card pixel-panel study-review">
              <h3 className="study-card-title">复盘笔记</h3>
              <p className="muted small">
                写下本次学习的收获、卡点与下一步计划;填写任意内容记为「有复盘」,字数按非空白字符统计。
              </p>
              <textarea
                className="pixel-textarea"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="例如:今天弄懂了二叉树遍历的三种写法,明天复习动态规划…"
                rows={5}
                maxLength={MAX_NOTE_LENGTH}
              />
              <div className="study-review-meta">
                <span className="muted small">
                  {noteWords} 字 · {hasReview ? '将记为有复盘' : '未填写,将记为无复盘'}
                </span>
                <span className="muted small">
                  {noteText.length}/{MAX_NOTE_LENGTH}
                </span>
              </div>
            </section>

            <div className="study-actions">
              <button type="button" className="pixel-btn" onClick={() => navigate('/room')}>
                ← 回自习室看看
              </button>
              <button
                type="button"
                className="pixel-btn danger"
                onClick={() => {
                  setLeaveError('');
                  setConfirmOpen(true);
                }}
              >
                结束自习
              </button>
            </div>
          </>
        )}
      </main>

      {confirmOpen && session && (
        <Modal
          title="结束本次自习?"
          onClose={() => {
            if (!leaving) setConfirmOpen(false);
          }}
        >
          <div className="leave-confirm">
            <ul className="leave-summary">
              <li>
                <span>座位</span>
                <strong>{session.seatId} 座</strong>
              </li>
              <li>
                <span>学习时长</span>
                <strong>{formatDuration(elapsedSec)}</strong>
              </li>
              <li>
                <span>专注段数</span>
                <strong>{focusSegments} 段</strong>
              </li>
              <li>
                <span>任务完成</span>
                <strong>
                  {tasksDone} / {session.tasksPlanned}
                </strong>
              </li>
              <li>
                <span>复盘笔记</span>
                <strong>{hasReview ? `${noteWords} 字` : '未填写'}</strong>
              </li>
            </ul>
            <p className="muted small">结束后将保存本次记录并生成 8 维学习指标,可在统计页查看。</p>
            {leaveError && (
              <p className="form-error" role="alert">
                {leaveError}
              </p>
            )}
            <div className="enter-actions">
              <button
                type="button"
                className="pixel-btn"
                onClick={() => setConfirmOpen(false)}
                disabled={leaving}
              >
                继续学习
              </button>
              <button type="button" className="pixel-btn primary" onClick={handleLeave} disabled={leaving}>
                {leaving ? '保存中…' : '确认结束'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
