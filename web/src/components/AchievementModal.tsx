import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { api } from '../api/client';
import {
  ACHIEVEMENT_BOARD_SLOTS,
  ACHIEVEMENT_CHEST_CAPACITY,
  type Achievement,
} from '../api/types';
import { BADGES, CHEST_ART, getBadge } from '../pixel/badges';
import { formatDateTime } from '../utils/format';
import { PixelSprite } from './PixelSprite';
import { BadgeLightBurst } from './BadgeLightBurst';
import { Modal } from './Modal';

interface AchievementModalProps {
  achievements: Achievement[] | null;
  onAchievementsChange: (list: Achievement[]) => void;
  onReload: () => Promise<void>;
  onClose: () => void;
}

interface BurstItem {
  id: number;
  achievementId: string;
}

interface AchievementListResponse {
  achievements: Achievement[];
  achievement?: Achievement;
}

const MAX_TITLE_LENGTH = 60;

/** 点击灰色(未点亮)徽章时鼓励去自习室学习的语录 */
const STUDY_QUOTES = [
  '灰灰的徽章在等你——去自习室坐一会儿，把它点亮吧！',
  '别泄气，去自习室翻开书本，每一次专注都会让它更亮一点。',
  '现在还是灰色？没关系，来自习室学上 25 分钟，点亮它只是时间问题！',
  '每一枚闪亮的徽章，都从一次认真自习开始。去自习室吧！',
  '还没实现不要紧，去自习室把目标一点点啃下来，它就会发光。',
  '自习室的灯正亮着，去坐一会儿，把灰色的徽章点亮吧！',
  '今天也去自习室专注一下吧，让这枚灰徽章看看你的厉害！',
];

function pickQuote(prev: string): string {
  if (STUDY_QUOTES.length <= 1) return STUDY_QUOTES[0];
  let next = prev;
  let guard = 0;
  while (next === prev && guard < 10) {
    next = STUDY_QUOTES[Math.floor(Math.random() * STUDY_QUOTES.length)];
    guard += 1;
  }
  return next;
}

/**
 * 墙上成就栏弹窗:
 * - 添加成就时随机生成 10 种卡通像素徽章之一,可挂在 2 行 × 5 列共 10 个槽位上
 * - 未实现(未点亮)的徽章呈灰色,点击显示鼓励去自习室学习的语录,并可完成点亮(带星芒特效)
 * - 已点亮的徽章点击后可存入右下角宝箱(容量 100);宝箱里的徽章可取出重新挂回成就栏
 */
export function AchievementModal({
  achievements,
  onAchievementsChange,
  onReload,
  onClose,
}: AchievementModalProps) {
  const [title, setTitle] = useState('');
  const [adding, setAdding] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [quote, setQuote] = useState(STUDY_QUOTES[0]);
  const [quoteSeq, setQuoteSeq] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [chestOpen, setChestOpen] = useState(false);
  const [chestPulse, setChestPulse] = useState(false);
  const [bursts, setBursts] = useState<BurstItem[]>([]);
  const [reloading, setReloading] = useState(false);

  const burstSeq = useRef(0);
  const chestTimer = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(
    () => () => {
      if (chestTimer.current !== null) window.clearTimeout(chestTimer.current);
    },
    [],
  );

  const list = achievements ?? [];

  const slotMap = useMemo(() => {
    const map = new Map<number, Achievement>();
    for (const item of list) {
      if (!item.stored && item.slot !== null) map.set(item.slot, item);
    }
    return map;
  }, [list]);

  const pending = useMemo(
    () => list.filter((item) => !item.stored && item.slot === null),
    [list],
  );
  const storedList = useMemo(() => list.filter((item) => item.stored), [list]);
  const selected = selectedId ? list.find((item) => item.id === selectedId) ?? null : null;
  const litCount = list.filter((item) => item.lit).length;

  const removeBurst = useCallback((id: number) => {
    setBursts((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const clearMessage = () => {
    setError('');
    setNotice('');
  };

  const triggerChestPulse = () => {
    setChestPulse(true);
    if (chestTimer.current !== null) window.clearTimeout(chestTimer.current);
    chestTimer.current = window.setTimeout(() => setChestPulse(false), 650);
  };

  const handleRetryLoad = async () => {
    if (reloading) return;
    setReloading(true);
    clearMessage();
    try {
      await onReload();
    } finally {
      setReloading(false);
    }
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const text = title.trim();
    if (!text || adding) return;
    setAdding(true);
    clearMessage();
    try {
      const data = await api<AchievementListResponse>('/api/achievements', {
        method: 'POST',
        body: { title: text },
      });
      onAchievementsChange(data.achievements);
      setTitle('');
      if (data.achievement) {
        setSelectedId(data.achievement.id);
        const badgeName = getBadge(data.achievement.badgeType).name;
        if (data.achievement.slot === null) {
          setNotice(`已随机生成「${badgeName}」徽章;成就栏已挂满,徽章暂存到下方未挂出列表`);
        } else {
          setNotice(`已随机生成「${badgeName}」徽章并挂上成就栏,完成目标后点击它即可点亮`);
        }
        setQuoteSeq((s) => s + 1);
        setQuote((prev) => pickQuote(prev));
      }
      setChestOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : '添加成就失败,请重试');
    } finally {
      setAdding(false);
    }
  };

  const handleBadgeClick = (item: Achievement) => {
    clearMessage();
    setSelectedId(item.id);
    setChestOpen(false);
    if (!item.lit) {
      // 灰色徽章:换一句新的鼓励语录
      setQuote((prev) => pickQuote(prev));
      setQuoteSeq((seq) => seq + 1);
    }
  };

  const handleLight = async (item: Achievement) => {
    if (busyId) return;
    setBusyId(item.id);
    clearMessage();
    try {
      const data = await api<AchievementListResponse>(`/api/achievements/${item.id}`, {
        method: 'PATCH',
        body: { action: 'light' },
      });
      onAchievementsChange(data.achievements);
      burstSeq.current += 1;
      const burstId = burstSeq.current;
      setBursts((prev) => [...prev, { id: burstId, achievementId: item.id }]);
      setNotice(`「${item.title}」已点亮,徽章闪闪发光!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : '点亮徽章失败,请重试');
    } finally {
      setBusyId(null);
    }
  };

  const handleStore = async (item: Achievement) => {
    if (busyId) return;
    setBusyId(item.id);
    clearMessage();
    try {
      const data = await api<AchievementListResponse>(`/api/achievements/${item.id}`, {
        method: 'PATCH',
        body: { action: 'store' },
      });
      onAchievementsChange(data.achievements);
      setSelectedId(null);
      triggerChestPulse();
      const storedCount = data.achievements.filter((a) => a.stored).length;
      setNotice(`已将「${item.title}」存入宝箱(${storedCount}/${ACHIEVEMENT_CHEST_CAPACITY})`);
    } catch (err) {
      setError(err instanceof Error ? err.message : '存入宝箱失败,请重试');
    } finally {
      setBusyId(null);
    }
  };

  const handleRetrieve = async (item: Achievement) => {
    if (busyId) return;
    setBusyId(item.id);
    clearMessage();
    try {
      const data = await api<AchievementListResponse>(`/api/achievements/${item.id}`, {
        method: 'PATCH',
        body: { action: 'retrieve' },
      });
      onAchievementsChange(data.achievements);
      setNotice(`已将「${item.title}」从宝箱取出并挂回成就栏`);
    } catch (err) {
      setError(err instanceof Error ? err.message : '取出徽章失败,请重试');
    } finally {
      setBusyId(null);
    }
  };

  const handleHang = async (item: Achievement) => {
    if (busyId) return;
    setBusyId(item.id);
    clearMessage();
    try {
      const data = await api<AchievementListResponse>(`/api/achievements/${item.id}`, {
        method: 'PATCH',
        body: { action: 'hang' },
      });
      onAchievementsChange(data.achievements);
      setNotice(`已将「${item.title}」挂上成就栏`);
    } catch (err) {
      setError(err instanceof Error ? err.message : '挂上成就栏失败,请重试');
    } finally {
      setBusyId(null);
    }
  };

  const renderDetail = () => {
    if (!selected) {
      return (
        <div className="ach-detail ach-detail-empty">
          <p>点击灰色徽章:收获一句去自习室学习的鼓励语录。</p>
          <p>点亮后的徽章:点击可存入右下角宝箱;宝箱里的徽章也能取出重新挂回。</p>
        </div>
      );
    }

    const badge = getBadge(selected.badgeType);

    if (!selected.lit) {
      return (
        <div className="ach-detail is-unlit" key={`${selected.id}-${quoteSeq}`}>
          <div className="ach-detail-head">
            <span className="ach-detail-badge is-unlit">
              <PixelSprite art={badge.art} size={34} />
            </span>
            <div className="ach-detail-titles">
              <div className="ach-detail-title">{selected.title}</div>
              <div className="ach-detail-sub">未点亮 · {badge.name}</div>
            </div>
          </div>
          <blockquote className="ach-quote">“{quote}”</blockquote>
          <div className="ach-detail-actions">
            <button
              type="button"
              className="pixel-btn small primary"
              onClick={() => void handleLight(selected)}
              disabled={busyId === selected.id}
            >
              {busyId === selected.id ? '点亮中…' : '点亮徽章'}
            </button>
            <span className="ach-detail-hint">完成后点亮,徽章发光并解锁宝箱存放</span>
          </div>
        </div>
      );
    }

    return (
      <div className="ach-detail is-lit">
        <div className="ach-detail-head">
          <span className="ach-detail-badge">
            <PixelSprite art={badge.art} size={34} />
          </span>
          <div className="ach-detail-titles">
            <div className="ach-detail-title">{selected.title}</div>
            <div className="ach-detail-sub">
              已点亮 · {badge.name}
              {selected.litAt ? ` · ${formatDateTime(selected.litAt)}` : ''}
            </div>
          </div>
        </div>
        <p className="ach-detail-note">已完成的成就徽章可以存入右下角宝箱保存,也可以继续挂在成就栏上展示。</p>
        <div className="ach-detail-actions">
          <button
            type="button"
            className="pixel-btn small primary"
            onClick={() => void handleStore(selected)}
            disabled={busyId === selected.id || storedList.length >= ACHIEVEMENT_CHEST_CAPACITY}
          >
            {busyId === selected.id ? '存放中…' : '存入宝箱'}
          </button>
          <span className="ach-detail-hint">
            {storedList.length >= ACHIEVEMENT_CHEST_CAPACITY
              ? `宝箱已满(${ACHIEVEMENT_CHEST_CAPACITY}/${ACHIEVEMENT_CHEST_CAPACITY})`
              : `宝箱容量 ${storedList.length}/${ACHIEVEMENT_CHEST_CAPACITY}`}
          </span>
        </div>
      </div>
    );
  };

  return (
    <Modal title="成就栏 · 像素徽章" onClose={onClose} width={680} className="ach-modal">
      {achievements === null ? (
        <div className="ach-loading">
          <p className="muted small">正在读取成就栏…</p>
          <button type="button" className="pixel-btn small" onClick={() => void handleRetryLoad()} disabled={reloading}>
            {reloading ? '加载中…' : '重新加载'}
          </button>
        </div>
      ) : (
        <div className="ach-wrap">
          <form className="ach-add-form" onSubmit={handleAdd}>
            <input
              ref={inputRef}
              className="pixel-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="记录一个想达成的成就,创建时随机生成像素徽章…"
              maxLength={MAX_TITLE_LENGTH}
              aria-label="成就内容"
            />
            <button type="submit" className="pixel-btn small primary" disabled={adding || !title.trim()}>
              {adding ? '生成中…' : '添加成就'}
            </button>
          </form>

          {error && (
            <p className="form-error ach-alert" role="alert">
              {error}
            </p>
          )}
          {!error && notice && (
            <p className="ach-notice" role="status">
              {notice}
            </p>
          )}

          <div className="ach-board">
            <div className="ach-board-head">
              <span className="ach-board-title">成就展示栏</span>
              <span className="ach-board-meta">
                2 行 × 5 · 已点亮 {litCount}/{list.length}
              </span>
            </div>

            <div className="ach-board-body">
              <div className="ach-slots" role="group" aria-label="成就栏徽章(2 行,每行 5 个)">
                {Array.from({ length: ACHIEVEMENT_BOARD_SLOTS }, (_, slot) => {
                  const item = slotMap.get(slot);
                  if (!item) {
                    return (
                      <button
                        key={`empty-${slot}`}
                        type="button"
                        className="ach-slot ach-slot-empty"
                        onClick={() => inputRef.current?.focus()}
                        aria-label="空徽章位,点击添加成就"
                        title="空徽章位 · 点击去上方添加成就"
                      >
                        <span className="ach-empty-plus" aria-hidden="true">
                          +
                        </span>
                        <span className="ach-empty-label">空位</span>
                      </button>
                    );
                  }
                  const badge = getBadge(item.badgeType);
                  const isSelected = selectedId === item.id;
                  const itemBursts = bursts.filter((b) => b.achievementId === item.id);
                  const cls = [
                    'ach-slot',
                    item.lit ? 'is-lit' : 'is-unlit',
                    isSelected ? 'selected' : '',
                    itemBursts.length > 0 ? 'just-lit' : '',
                  ]
                    .filter(Boolean)
                    .join(' ');
                  return (
                    <div key={item.id} className={cls}>
                      <button
                        type="button"
                        className="ach-badge-btn"
                        onClick={() => handleBadgeClick(item)}
                        aria-pressed={isSelected}
                        title={
                          item.lit
                            ? `已点亮 · ${item.title}(点击可存入宝箱)`
                            : `未点亮 · ${item.title}(点击获取鼓励语录)`
                        }
                      >
                        <span className="ach-badge-art">
                          <PixelSprite art={badge.art} size={42} />
                        </span>
                        <span className="ach-badge-label">{item.title}</span>
                      </button>
                      {itemBursts.map((b) => (
                        <BadgeLightBurst key={b.id} onDone={() => removeBurst(b.id)} />
                      ))}
                    </div>
                  );
                })}
              </div>

              <aside className="ach-side">
                {renderDetail()}

                <div className="ach-chest-wrap">
                  <button
                    type="button"
                    className={`ach-chest${chestPulse ? ' pulse' : ''}${chestOpen ? ' open' : ''}`}
                    onClick={() => {
                      clearMessage();
                      setChestOpen((open) => !open);
                    }}
                    aria-expanded={chestOpen}
                    aria-label={`宝箱,已存放 ${storedList.length}/${ACHIEVEMENT_CHEST_CAPACITY} 个徽章`}
                    title="点击打开宝箱:把已完成的徽章取出挂回成就栏"
                  >
                    <PixelSprite art={CHEST_ART} size={52} />
                    <span className="ach-chest-count">
                      {storedList.length}/{ACHIEVEMENT_CHEST_CAPACITY}
                    </span>
                  </button>
                  <span className="ach-chest-label">宝箱 · 点击{chestOpen ? '收起' : '打开'}</span>
                </div>
              </aside>
            </div>

            {chestOpen && (
              <div className="ach-chest-panel" role="region" aria-label="宝箱">
                <div className="ach-chest-head">
                  <h4>
                    宝箱 <span>{storedList.length}/{ACHIEVEMENT_CHEST_CAPACITY}</span>
                  </h4>
                  <button
                    type="button"
                    className="pixel-btn small"
                    onClick={() => setChestOpen(false)}
                    aria-label="关闭宝箱"
                  >
                    ×
                  </button>
                </div>
                {storedList.length === 0 ? (
                  <p className="ach-chest-empty">
                    宝箱空空的。点亮成就徽章后,点击徽章即可存入这里;宝箱容量 {ACHIEVEMENT_CHEST_CAPACITY} 个。
                  </p>
                ) : (
                  <ul className="ach-chest-list">
                    {storedList.map((item) => {
                      const badge = getBadge(item.badgeType);
                      return (
                        <li key={item.id} className="ach-chest-item">
                          <span className="ach-chest-badge">
                            <PixelSprite art={badge.art} size={34} />
                          </span>
                          <span className="ach-chest-info">
                            <span className="ach-chest-title">{item.title}</span>
                            <span className="ach-chest-sub">{badge.name}</span>
                          </span>
                          <button
                            type="button"
                            className="pixel-btn small"
                            onClick={() => void handleRetrieve(item)}
                            disabled={busyId === item.id}
                          >
                            {busyId === item.id ? '取出中…' : '取出挂回'}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}

            {pending.length > 0 && (
              <div className="ach-pending">
                <span className="ach-pending-title">未挂出的徽章({pending.length})</span>
                <ul className="ach-pending-list">
                  {pending.map((item) => {
                    const badge = getBadge(item.badgeType);
                    return (
                      <li key={item.id} className="ach-pending-item">
                        <span className={`ach-pending-badge${item.lit ? '' : ' is-unlit'}`}>
                          <PixelSprite art={badge.art} size={24} />
                        </span>
                        <span className="ach-pending-name">
                          {item.title}
                          <span className="ach-pending-state">{item.lit ? '已点亮' : '未点亮'}</span>
                        </span>
                        <button
                          type="button"
                          className="pixel-btn small"
                          onClick={() => void handleHang(item)}
                          disabled={busyId === item.id}
                        >
                          {busyId === item.id ? '挂载中…' : '挂上成就栏'}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          <footer className="ach-footer">
            <span className="muted small">
              徽章由 {BADGES.length} 种卡通像素徽章随机生成 · 成就栏可挂 2 行 × 5 个 · 宝箱容量{' '}
              {ACHIEVEMENT_CHEST_CAPACITY} 个 · 点击灰色徽章获取自习鼓励语录
            </span>
          </footer>
        </div>
      )}
    </Modal>
  );
}
