import { useState } from 'react';
import type { AvatarConfig } from '../api/types';
import { AVATAR_OPTIONS, HAIR_COLOR_HEX, randomAvatarConfig } from '../pixel/avatar';
import { LAMP_ART_3D, PLANT_ART_3D, PODIUM_ART } from '../pixel/voxelSprites';
import { useAuthStore } from '../store/authStore';
import { PixelAvatar } from './PixelAvatar';
import { PixelSprite } from './PixelSprite';

interface AvatarDesignerProps {
  initialConfig: AvatarConfig;
  onSaved?: (config: AvatarConfig) => void;
  compact?: boolean;
  saveLabel?: string;
}

/** 像素形象设计器:部件选择 + 实时预览 + 保存为默认形象(独立页与进入座位弹窗复用) */
export function AvatarDesigner({
  initialConfig,
  onSaved,
  compact = false,
  saveLabel = '保存形象',
}: AvatarDesignerProps) {
  const [config, setConfig] = useState<AvatarConfig>(initialConfig);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedTip, setSavedTip] = useState('');
  const saveAvatar = useAuthStore((s) => s.saveAvatar);

  const update = (key: keyof AvatarConfig, value: string) => {
    setConfig((prev) => ({ ...prev, [key]: value }) as AvatarConfig);
    setSavedTip('');
  };

  const handleRandom = () => {
    setConfig(randomAvatarConfig());
    setSavedTip('');
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      const saved = await saveAvatar(config);
      setSavedTip('形象已保存');
      onSaved?.(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败,请重试');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`designer${compact ? ' compact' : ''}`}>
      <div className="designer-preview pixel-panel">
        <div className="designer-stage">
          <PixelSprite art={PLANT_ART_3D} size={40} className="stage-prop stage-plant" style={{ width: 40, height: 'auto' }} title="绿植" />
          <PixelSprite art={LAMP_ART_3D} size={42} className="stage-prop stage-lamp" style={{ width: 38, height: 'auto' }} title="台灯" />
          <div className="designer-podium-wrap">
            <PixelSprite art={PODIUM_ART} size={210} className="designer-podium" style={{ width: '100%', height: 'auto' }} />
            <PixelAvatar config={config} size={compact ? 136 : 200} className="designer-avatar" />
          </div>
        </div>
        <button type="button" className="pixel-btn small" onClick={handleRandom}>
          随机形象
        </button>
      </div>

      <div className="designer-options">
        {AVATAR_OPTIONS.map((group) => (
          <div className="opt-row" key={group.key}>
            <span className="opt-label">{group.label}</span>
            <div className="opt-choices">
              {group.choices.map((choice) => {
                const selected = config[group.key] === choice.value;
                const colorDot =
                  group.key === 'hairColor'
                    ? HAIR_COLOR_HEX[choice.value as AvatarConfig['hairColor']]
                    : undefined;
                return (
                  <button
                    key={choice.value}
                    type="button"
                    className={`pixel-btn small opt-btn${selected ? ' selected' : ''}`}
                    onClick={() => update(group.key, choice.value)}
                  >
                    {colorDot && <span className="color-dot" style={{ background: colorDot }} />}
                    {choice.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        <div className="designer-actions">
          <button type="button" className="pixel-btn primary" onClick={handleSave} disabled={saving}>
            {saving ? '保存中…' : saveLabel}
          </button>
          {savedTip && <span className="save-tip">{savedTip}</span>}
          {error && <span className="form-error">{error}</span>}
        </div>
      </div>
    </div>
  );
}
