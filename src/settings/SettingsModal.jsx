import { useEffect } from 'react';
import { Icon } from '../components/Icons.jsx';
import { ACCENTS, ARABIC_FONTS, CODE_FONTS, READING_FONTS, THEMES } from './settingsStorage.js';
import { useSettings } from './useSettings.js';
import './settings.css';

const THEME_SWATCHES = {
  antigravity: ['#0c0d10', '#16181f', '#eceef3'],
  'dark-modern-2026': ['#121314', '#191a1b', '#3994bc'],
  midnight: ['#090e1a', '#111b30', '#dce6f7'],
  nord: ['#2e3440', '#3b4252', '#88c0d0'],
  dracula: ['#282a36', '#383b4d', '#bd93f9'],
  'tokyo-night': ['#1a1b26', '#24283b', '#7aa2f7'],
  'catppuccin-mocha': ['#1e1e2e', '#313244', '#89b4fa'],
  'gruvbox-dark': ['#1d2021', '#32302f', '#fabd2f'],
  'solarized-dark': ['#002b36', '#073642', '#268bd2'],
  everforest: ['#272e33', '#2e383c', '#a7c080'],
  sepia: ['#f4ecd8', '#fbf6ea', '#8b3a1b'],
  light: ['#faf9f6', '#ffffff', '#1a1917'],
};

export function SettingsModal({ open, onClose, onViewModeChange }) {
  const { settings, updateSettings, resetSettings } = useSettings();

  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card settings-modal">
        <div className="modal-header">
          <h2 id="settings-modal-title" className="modal-title">
            Appearance & Workspace Settings
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Close settings"
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        <section className="settings-section">
          <h3 className="settings-section-title">Theme</h3>
          <div className="theme-grid">
            {THEMES.map((t) => {
              const swatches = THEME_SWATCHES[t.id] || [];
              return (
                <button
                  key={t.id}
                  type="button"
                  className={`theme-card ${settings.theme === t.id ? 'active' : ''}`}
                  aria-pressed={settings.theme === t.id}
                  onClick={() => updateSettings({ theme: t.id })}
                >
                  <div className="theme-card-top">
                    <span className="theme-card-name">{t.label}</span>
                    <span className="theme-swatch-row" aria-hidden="true">
                      {swatches.map((hex) => (
                        <span
                          key={hex}
                          className="theme-swatch-dot"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>
                  </div>
                  <span className="theme-card-desc">{t.description}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="settings-section">
          <h3 className="settings-section-title">Accent color</h3>
          <div className="accent-grid">
            {ACCENTS.map((a) => (
              <button
                key={a.id}
                type="button"
                className={`accent-chip ${settings.accent === a.id ? 'active' : ''}`}
                aria-pressed={settings.accent === a.id}
                onClick={() => updateSettings({ accent: a.id })}
              >
                <span
                  className="accent-dot"
                  style={{ backgroundColor: a.swatch }}
                  aria-hidden="true"
                />
                <span>{a.label}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="settings-section">
          <h3 className="settings-section-title">Fonts & Typography</h3>
          <div className="settings-grid-3">
            <div>
              <label htmlFor="setting-reading-font" className="field-label">
                Reading / UI font
              </label>
              <select
                id="setting-reading-font"
                className="field-input"
                value={settings.readingFont}
                onChange={(e) => updateSettings({ readingFont: e.target.value })}
              >
                {READING_FONTS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="setting-arabic-font" className="field-label">
                Arabic font
              </label>
              <select
                id="setting-arabic-font"
                className="field-input"
                value={settings.arabicFont}
                onChange={(e) => updateSettings({ arabicFont: e.target.value })}
              >
                {ARABIC_FONTS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="setting-code-font" className="field-label">
                Code font
              </label>
              <select
                id="setting-code-font"
                className="field-input"
                value={settings.codeFont}
                onChange={(e) => updateSettings({ codeFont: e.target.value })}
              >
                {CODE_FONTS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="settings-grid-2" style={{ marginTop: 12 }}>
            <div>
              <label htmlFor="setting-font-size" className="field-label">
                Font size
              </label>
              <div className="range-row">
                <input
                  id="setting-font-size"
                  type="range"
                  min={13}
                  max={22}
                  step={1}
                  value={settings.fontSize}
                  onChange={(e) => updateSettings({ fontSize: Number(e.target.value) })}
                />
                <span className="range-value">{settings.fontSize}px</span>
              </div>
            </div>

            <div>
              <label htmlFor="setting-line-height" className="field-label">
                Line height
              </label>
              <div className="range-row">
                <input
                  id="setting-line-height"
                  type="range"
                  min={1.4}
                  max={2.0}
                  step={0.05}
                  value={settings.lineHeight}
                  onChange={(e) => updateSettings({ lineHeight: Number(e.target.value) })}
                />
                <span className="range-value">{Number(settings.lineHeight).toFixed(2)}</span>
              </div>
            </div>
          </div>

          <div className="font-sample-box" dir="auto">
            Reading bilingual notes in English and العربية with{' '}
            <code>const dir = &apos;ltr&apos;;</code>
          </div>
        </section>

        <section className="settings-section">
          <h3 className="settings-section-title">Workspace defaults</h3>
          <div className="settings-grid-2">
            <div>
              <span className="field-label">Default direction for new notes</span>
              <div className="segmented" role="group" aria-label="Default direction">
                {[
                  { id: 'auto', label: 'Auto' },
                  { id: 'rtl', label: 'RTL' },
                  { id: 'ltr', label: 'LTR' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`segmented-btn ${settings.defaultDirection === opt.id ? 'active' : ''}`}
                    onClick={() => updateSettings({ defaultDirection: opt.id })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="field-label">View mode</span>
              <div className="segmented" role="group" aria-label="Default view mode">
                {[
                  { id: 'edit', label: 'Edit' },
                  { id: 'split', label: 'Split' },
                  { id: 'preview', label: 'Preview' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`segmented-btn ${settings.defaultViewMode === opt.id ? 'active' : ''}`}
                    onClick={() => {
                      updateSettings({ defaultViewMode: opt.id });
                      onViewModeChange?.(opt.id);
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <button type="button" className="btn btn-ghost" onClick={resetSettings}>
            Reset defaults
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
