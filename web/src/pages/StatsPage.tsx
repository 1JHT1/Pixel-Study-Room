import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../api/client';
import type { RadarData, StudySession } from '../api/types';
import { PixelSprite } from '../components/PixelSprite';
import { RadarChart } from '../components/RadarChart';
import { TopBar } from '../components/TopBar';
import { CLOCK_ART } from '../pixel/sprites';
import { formatDateTime, formatHour } from '../utils/format';

export function StatsPage() {
  const [radar, setRadar] = useState<RadarData | null>(null);
  const [radarLoading, setRadarLoading] = useState(true);
  const [radarError, setRadarError] = useState('');
  const [radarReloadKey, setRadarReloadKey] = useState(0);

  const [sessions, setSessions] = useState<StudySession[] | null>(null);
  const [sessionsError, setSessionsError] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const location = useLocation();
  const finishedSession =
    (location.state as { finishedSession?: StudySession } | null)?.finishedSession ?? null;

  useEffect(() => {
    let cancelled = false;
    setRadarLoading(true);
    setRadarError('');
    api<RadarData>('/api/stats/radar')
      .then((data) => {
        if (cancelled) return;
        setRadar(data);
        setRadarLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setRadarError(err instanceof Error ? err.message : '加载统计失败');
        setRadarLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [radarReloadKey]);

  useEffect(() => {
    let cancelled = false;
    api<{ sessions: StudySession[] }>('/api/sessions')
      .then((data) => {
        if (cancelled) return;
        setSessions(data.sessions);
        setSessionsError('');
      })
      .catch((err) => {
        if (cancelled) return;
        setSessionsError(err instanceof Error ? err.message : '加载历史记录失败');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="page stats-page">
      <TopBar />
      <main className="page-main stats-main">
        {finishedSession && (
          <section className="finished-banner pixel-panel">
            <div className="finished-icon">
              <PixelSprite art={CLOCK_ART} size={28} />
            </div>
            <div className="finished-text">
              <strong>本次自习已保存</strong>
              <span className="muted small">
                {finishedSession.seatId} 座 · {finishedSession.actualMinutes} 分钟 · 专注{' '}
                {finishedSession.focusSegments} 段
                {finishedSession.tasksPlanned > 0
                  ? ` · 任务 ${finishedSession.tasksDone}/${finishedSession.tasksPlanned}`
                  : ''}
                {finishedSession.hasReview ? ` · 复盘 ${finishedSession.noteWords} 字` : ''}
              </span>
            </div>
          </section>
        )}

        <section className="stats-head pixel-panel">
          <div>
            <h1 className="page-title">学习统计</h1>
            <p className="page-desc">8 维学习力雷达图,基于全部历史自习记录聚合,不限制时间范围。</p>
          </div>
          <span className="badge badge-day">全部历史 · 无时间限制</span>
        </section>

        {radarError && (
          <section className="stats-empty pixel-panel">
            <p className="form-error" role="alert">
              {radarError}
            </p>
            <div>
              <button
                type="button"
                className="pixel-btn small"
                onClick={() => setRadarReloadKey((v) => v + 1)}
              >
                重试
              </button>
            </div>
          </section>
        )}

        {!radarError && !radar && radarLoading && (
          <div className="page-loading-box pixel-panel">正在计算学习力…</div>
        )}

        {!radarError && radar && radar.empty && (
          <section className="stats-empty pixel-panel">
            <h2 className="section-title">还没有自习记录</h2>
            <p className="muted">
              还没有已结束的自习记录。去自习室选个座位完成第一次自习,就能点亮你的雷达图。下面先了解一下 8 个维度:
            </p>
            <div className="dim-explain">
              {radar.dimensions.map((d) => (
                <div className="dim-explain-item" key={d.key}>
                  <span className="dim-explain-label">{d.label}</span>
                  <span className="dim-explain-text">{d.example}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {!radarError && radar && !radar.empty && (
          <div className={`stats-grid${radarLoading ? ' stats-grid-loading' : ''}`}>
            <section className="stats-chart pixel-panel">
              <h2 className="section-title">8 维学习雷达图 · 全部历史</h2>
              <RadarChart data={radar} />
              {radar.summary.stableHour !== null && (
                <p className="muted small stats-footnote">
                  稳定开始时段:{formatHour(radar.summary.stableHour)} 前后 ±1 小时
                </p>
              )}
            </section>

            <div className="stats-side">
              <section className="stat-cards">
                <div className="stat-card pixel-panel">
                  <span className="stat-num">{radar.summary.sessionCount}</span>
                  <span className="stat-label">自习次数</span>
                </div>
                <div className="stat-card pixel-panel">
                  <span className="stat-num">{radar.summary.totalMinutes}</span>
                  <span className="stat-label">总分钟数</span>
                </div>
                <div className="stat-card pixel-panel">
                  <span className="stat-num">{radar.summary.studyDays}</span>
                  <span className="stat-label">学习天数</span>
                </div>
                <div className="stat-card pixel-panel">
                  <span className="stat-num">{radar.summary.currentStreak}</span>
                  <span className="stat-label">连续打卡</span>
                </div>
                <div className="stat-card pixel-panel">
                  <span className="stat-num">{radar.summary.avgCompletion}%</span>
                  <span className="stat-label">平均完成率</span>
                </div>
                <div className="stat-card pixel-panel">
                  <span className="stat-num">{radar.summary.totalNoteWords}</span>
                  <span className="stat-label">笔记总字数</span>
                </div>
              </section>

              <section className="dim-scores pixel-panel">
                <h2 className="section-title">维度得分</h2>
                <div className="dim-score-list">
                  {radar.dimensions.map((d) => {
                    const pct = Math.max(0, Math.min(100, d.score));
                    return (
                      <div className="dim-score-row" key={d.key} title={d.example}>
                        <span className="dim-score-label">{d.label}</span>
                        <div className="dim-score-bar">
                          <div className="dim-score-fill" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="dim-score-num">{d.score.toFixed(1)}</span>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        )}

        <section className="history pixel-panel">
          <h2 className="section-title">历史自习记录</h2>
          {sessionsError && (
            <p className="form-error" role="alert">
              {sessionsError}
            </p>
          )}
          {!sessions && !sessionsError && <p className="muted">加载中…</p>}
          {sessions && sessions.length === 0 && <p className="muted">还没有已结束的自习记录。</p>}
          {sessions && sessions.length > 0 && (
            <div className="history-list">
              {sessions.map((s) => {
                const open = expandedId === s.id;
                const detailId = `history-detail-${s.id}`;
                return (
                  <article className={`history-item${open ? ' expanded' : ''}`} key={s.id}>
                    <button
                      type="button"
                      className="history-toggle"
                      aria-expanded={open}
                      aria-controls={detailId}
                      onClick={() => setExpandedId(open ? null : s.id)}
                    >
                      <span className="history-top">
                        <span className="history-seat pixel-panel">{s.seatId} 座</span>
                        <span className="history-time">{formatDateTime(s.startAt)}</span>
                        <span className={`badge ${s.isNight ? 'badge-night' : 'badge-day'}`}>
                          {s.isNight ? '夜晚' : '白天'}
                        </span>
                        <span className="history-more">{open ? '收起 ▴' : '查看复盘 ▾'}</span>
                      </span>
                      <span className="history-goal">{s.goalText || '未填写学习目标'}</span>
                      <span className="history-stats">
                        <span className="history-stat">
                          <strong>{s.actualMinutes}</strong> / {s.plannedMinutes} 分钟
                        </span>
                        <span className="history-stat">
                          任务 <strong>{s.tasksDone}</strong>/{s.tasksPlanned}
                        </span>
                        <span className="history-stat">
                          专注 <strong>{s.focusSegments}</strong> 段
                        </span>
                        <span className="history-stat">
                          {s.hasReview ? `复盘 ${s.noteWords} 字` : '未复盘'}
                        </span>
                      </span>
                    </button>
                    {open && (
                      <div className="history-detail" id={detailId}>
                        <div className="history-detail-head">
                          <span className="history-detail-title">复盘笔记</span>
                          <span className="muted small">{s.hasReview ? `${s.noteWords} 字` : '未复盘'}</span>
                        </div>
                        {s.noteText.trim() ? (
                          <p className="history-review">{s.noteText}</p>
                        ) : (
                          <p className="history-review history-review-empty">
                            {s.hasReview
                              ? '这条记录保存于复盘原文功能上线前,只记录了字数,没有保存原文。'
                              : '本次自习没有填写复盘笔记。'}
                          </p>
                        )}
                        <p className="history-detail-meta muted small">
                          结束于 {s.endAt ? formatDateTime(s.endAt) : '—'}
                          {s.tasksPlanned > 0 ? ` · 任务 ${s.tasksDone}/${s.tasksPlanned}` : ''}
                          {` · 专注 ${s.focusSegments} 段`}
                        </p>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
