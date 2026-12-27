import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { AvatarConfig, StudySession } from '../api/types';
import { PixelAvatar } from '../components/PixelAvatar';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuthStore } from '../store/authStore';

const DEMO_AVATARS: AvatarConfig[] = [
  { skin: 'light', hair: 'long', hairColor: 'pink', top: 'hoodie', bottom: 'skirt', accessory: 'headphones', expression: 'happy' },
  { skin: 'medium', hair: 'curly', hairColor: 'brown', top: 'shirt', bottom: 'pants', accessory: 'glasses', expression: 'focused' },
  { skin: 'dark', hair: 'bun', hairColor: 'blue', top: 'tshirt', bottom: 'pants', accessory: 'hat', expression: 'normal' },
];

type Mode = 'login' | 'register';

/** 登录成功后的去向:自习中优先恢复,无形象先去设计页,否则回到来源页或自习室 */
function resolveTarget(activeSession: StudySession | null, avatar: AvatarConfig | null, from?: string): string {
  if (activeSession) return `/study/${activeSession.id}`;
  if (!avatar) return '/avatar';
  if (from && from.startsWith('/') && from !== '/login' && from !== '/') return from;
  return '/room';
}

export function LoginPage() {
  const [mode, setMode] = useState<Mode>('login');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const user = useAuthStore((s) => s.user);
  const avatar = useAuthStore((s) => s.avatar);
  const activeSession = useAuthStore((s) => s.activeSession);
  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const switchMode = (next: Mode) => {
    setMode(next);
    setError('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    if (mode === 'login') {
      if (!identifier.trim()) {
        setError('请输入邮箱或用户名');
        return;
      }
      if (!password) {
        setError('请输入密码');
        return;
      }
    } else {
      const name = username.trim();
      if (name.length < 2 || name.length > 20) {
        setError('用户名长度需为 2-20 个字符');
        return;
      }
      if (!/^[\w\u4e00-\u9fa5-]+$/.test(name)) {
        setError('用户名只能包含中文、字母、数字、下划线和连字符');
        return;
      }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
        setError('请输入有效的邮箱地址');
        return;
      }
      if (password.length < 6 || password.length > 72) {
        setError('密码长度需为 6-72 位');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') await login(identifier.trim(), password, rememberMe);
      else await register(username.trim(), email.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败,请重试');
    } finally {
      setSubmitting(false);
    }
  };

  if (user) {
    return <Navigate to={resolveTarget(activeSession, avatar, from)} replace />;
  }

  return (
    <div className="auth-page">
      <div className="auth-corner">
        <ThemeToggle />
      </div>

      <div className="auth-layout">
        <section className="auth-intro">
          <h1 className="auth-brand">像素自习室</h1>
          <p className="auth-slogan">选一张桌子,坐进像素世界,专注每一段学习时光。</p>
          <div className="auth-deco pixel-panel">
            <div className="auth-deco-stage">
              {DEMO_AVATARS.map((cfg, idx) => (
                <PixelAvatar key={idx} config={cfg} size={84} />
              ))}
            </div>
            <ul className="auth-feature-list">
              <li>2 列 × 3 桌 · 24 个像素座位</li>
              <li>自定义肤色、发型、穿搭与配饰</li>
              <li>白天 / 黑夜双主题,台灯夜间发光</li>
              <li>8 维学习雷达图与历史记录</li>
            </ul>
          </div>
        </section>

        <section className="auth-card pixel-panel">
          <h2 className="auth-title">{mode === 'login' ? '欢迎回来' : '创建账号'}</h2>
          <div className="auth-tabs" role="tablist" aria-label="登录或注册">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`auth-tab${mode === 'login' ? ' active' : ''}`}
              onClick={() => switchMode('login')}
            >
              登录
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={`auth-tab${mode === 'register' ? ' active' : ''}`}
              onClick={() => switchMode('register')}
            >
              注册
            </button>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {mode === 'login' ? (
              <label className="form-field">
                <span>邮箱 / 用户名</span>
                <input
                  className="pixel-input"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="you@example.com 或用户名"
                  autoComplete="username"
                  maxLength={120}
                />
              </label>
            ) : (
              <>
                <label className="form-field">
                  <span>用户名</span>
                  <input
                    className="pixel-input"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="2-20 位,支持中英文/数字/-_"
                    autoComplete="username"
                    maxLength={20}
                  />
                </label>
                <label className="form-field">
                  <span>邮箱</span>
                  <input
                    className="pixel-input"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    maxLength={120}
                  />
                </label>
              </>
            )}

            <label className="form-field">
              <span>密码</span>
              <input
                className="pixel-input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? '6-72 位密码' : '请输入密码'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                maxLength={72}
              />
            </label>

            {mode === 'login' && (
              <label className="checkbox-field">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>记住我(30 天免登录)</span>
              </label>
            )}

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="pixel-btn primary auth-submit" disabled={submitting}>
              {submitting ? '请稍候…' : mode === 'login' ? '登录进入自习室' : '注册并创建形象'}
            </button>
          </form>

          <p className="auth-hint muted">注册后将进入像素形象设计页,保存形象后即可选择座位开始自习。</p>
        </section>
      </div>
    </div>
  );
}
