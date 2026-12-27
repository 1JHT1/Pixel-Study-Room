import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import { DEFAULT_AVATAR, type AvatarConfig, type SeatState, type StudySession } from '../api/types';
import { useAuthStore } from '../store/authStore';
import { AvatarDesigner } from './AvatarDesigner';
import { Modal } from './Modal';
import { PixelAvatar } from './PixelAvatar';

interface EnterModalProps {
  seat: SeatState;
  onClose: () => void;
  onRefresh: () => void;
  onEntered: (session: StudySession) => void;
  onExisting: (sessionId: string) => void;
}

const DURATION_OPTIONS = [25, 45, 60, 90, 120, 180];

/** 进入座位确认弹窗:选择形象、填写学习目标与计划时长/任务数 */
export function EnterModal({ seat, onClose, onRefresh, onEntered, onExisting }: EnterModalProps) {
  const avatar = useAuthStore((s) => s.avatar);
  const [avatarConfig, setAvatarConfig] = useState<AvatarConfig>(avatar ?? DEFAULT_AVATAR);
  const [editingAvatar, setEditingAvatar] = useState(false);
  const [goalText, setGoalText] = useState('');
  const [plannedMinutes, setPlannedMinutes] = useState(60);
  const [tasksPlanned, setTasksPlanned] = useState(2);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleTasksChange = (raw: string) => {
    if (raw === '') {
      setTasksPlanned(0);
      return;
    }
    const n = Number.parseInt(raw, 10);
    if (Number.isNaN(n)) return;
    setTasksPlanned(Math.min(50, Math.max(0, n)));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const goal = goalText.trim();
    if (!goal) {
      setError('请填写本次学习目标');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const data = await api<{ session: StudySession }>('/api/room/enter', {
        method: 'POST',
        body: {
          seatId: seat.id,
          goalText: goal,
          plannedMinutes,
          tasksPlanned,
          avatarConfig,
        },
      });
      onEntered(data.session);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'ACTIVE_SESSION_EXISTS' && typeof err.data?.sessionId === 'string') {
          onExisting(err.data.sessionId);
          return;
        }
        if (err.code === 'SEAT_OCCUPIED') {
          setError(err.message);
          onRefresh();
          return;
        }
        setError(err.message);
      } else {
        setError('进入自习室失败,请重试');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal title={`进入 ${seat.id} 座`} onClose={onClose} width={editingAvatar ? 560 : 460}>
      {editingAvatar ? (
        <div className="enter-avatar-editor">
          <div className="enter-avatar-bar">
            <span>更换形象</span>
            <button type="button" className="pixel-btn small" onClick={() => setEditingAvatar(false)}>
              返回
            </button>
          </div>
          <AvatarDesigner
            compact
            initialConfig={avatarConfig}
            saveLabel="保存并使用此形象"
            onSaved={(cfg) => {
              setAvatarConfig(cfg);
              setEditingAvatar(false);
            }}
          />
        </div>
      ) : (
        <form className="enter-form" onSubmit={handleSubmit}>
          <div className="enter-avatar">
            <div className="enter-avatar-preview pixel-panel">
              <PixelAvatar config={avatarConfig} size={104} />
            </div>
            <div className="enter-avatar-info">
              <p className="enter-avatar-title">本次使用的像素形象</p>
              <p className="muted small">进入后座位将显示该形象,可随时更换。</p>
              <button type="button" className="pixel-btn small" onClick={() => setEditingAvatar(true)}>
                更换形象
              </button>
            </div>
          </div>

          <label className="form-field">
            <span>学习目标</span>
            <input
              className="pixel-input"
              value={goalText}
              onChange={(e) => setGoalText(e.target.value)}
              placeholder="例如:完成高数第三章习题"
              maxLength={200}
            />
          </label>

          <div className="form-row">
            <label className="form-field">
              <span>计划时长</span>
              <select
                className="pixel-select"
                value={plannedMinutes}
                onChange={(e) => setPlannedMinutes(Number(e.target.value))}
              >
                {DURATION_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m} 分钟
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span>计划任务数</span>
              <input
                className="pixel-input"
                type="number"
                min={0}
                max={50}
                value={tasksPlanned}
                onChange={(e) => handleTasksChange(e.target.value)}
              />
            </label>
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <div className="enter-actions">
            <button type="button" className="pixel-btn" onClick={onClose} disabled={submitting}>
              再想想
            </button>
            <button type="submit" className="pixel-btn primary" disabled={submitting}>
              {submitting ? '进入中…' : `确认进入 ${seat.id} 座`}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
