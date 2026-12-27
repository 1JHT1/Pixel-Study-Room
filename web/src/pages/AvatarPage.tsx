import { useNavigate } from 'react-router-dom';
import { DEFAULT_AVATAR } from '../api/types';
import { AvatarDesigner } from '../components/AvatarDesigner';
import { TopBar } from '../components/TopBar';
import { useAuthStore } from '../store/authStore';

export function AvatarPage() {
  const avatar = useAuthStore((s) => s.avatar);
  const navigate = useNavigate();
  const hasSavedAvatar = avatar !== null;

  return (
    <div className="page">
      <TopBar />
      <main className="page-main avatar-page">
        <section className="page-head pixel-panel">
          <div>
            <h1 className="page-title">像素形象设计</h1>
            <p className="page-desc">
              调整肤色、发型、发色、上衣、下装、配饰与表情,预览区实时更新,保存后作为你的默认形象。
            </p>
          </div>
          <button type="button" className="pixel-btn primary" onClick={() => navigate('/room')}>
            进入自习室 →
          </button>
        </section>

        {!hasSavedAvatar && (
          <p className="avatar-tip muted">你还没有保存过形象,当前展示的是默认形象,调整后记得点击「保存为默认形象」。</p>
        )}

        <AvatarDesigner initialConfig={avatar ?? DEFAULT_AVATAR} saveLabel="保存为默认形象" />
      </main>
    </div>
  );
}
