export const THEMES = [
  {
    id: 'antigravity',
    label: 'Antigravity Dark',
    description: 'Deep charcoal, calm modern contrast',
  },
  {
    id: 'dark-modern-2026',
    label: 'Dark Modern 2026',
    description: 'VS Code Dark Modern 2026 palette',
  },
  { id: 'midnight', label: 'Midnight', description: 'Blue-tinted nocturnal slate' },
  { id: 'nord', label: 'Nord', description: 'Arctic frost blue-gray dark' },
  { id: 'dracula', label: 'Dracula', description: 'Vibrant violet & slate dark' },
  { id: 'tokyo-night', label: 'Tokyo Night', description: 'Indigo night neon-soft palette' },
  { id: 'catppuccin-mocha', label: 'Catppuccin Mocha', description: 'Cozy pastel dark charcoal' },
  { id: 'gruvbox-dark', label: 'Gruvbox Dark', description: 'Warm retro earthy tones' },
  { id: 'solarized-dark', label: 'Solarized Dark', description: 'Classic precision teal slate' },
  { id: 'everforest', label: 'Everforest', description: 'Calm forest green-gray' },
  { id: 'sepia', label: 'Warm Sepia', description: 'Soft paper-tinted reading light' },
  { id: 'light', label: 'Light', description: 'Crisp warm paper light mode' },
];

export const ACCENTS = [
  { id: 'indigo', label: 'Indigo', swatch: '#7c9cff' },
  { id: 'ocean', label: 'Ocean', swatch: '#3994bc' },
  { id: 'emerald', label: 'Emerald', swatch: '#34d399' },
  { id: 'amber', label: 'Amber', swatch: '#f59e0b' },
  { id: 'rose', label: 'Rose', swatch: '#fb7185' },
  { id: 'violet', label: 'Violet', swatch: '#a78bfa' },
];

export const READING_FONTS = [
  { id: 'newsreader', label: 'Newsreader (Serif)', family: "'Newsreader Variable', Georgia" },
  { id: 'source-serif-4', label: 'Source Serif 4', family: "'Source Serif 4 Variable', Georgia" },
  { id: 'inter', label: 'Inter (Sans)', family: "'Inter Variable', system-ui" },
];

export const ARABIC_FONTS = [
  { id: 'ibm-plex', label: 'IBM Plex Sans Arabic', family: "'IBM Plex Sans Arabic'" },
  { id: 'noto-naskh', label: 'Noto Naskh Arabic', family: "'Noto Naskh Arabic'" },
  { id: 'cairo', label: 'Cairo', family: "'Cairo'" },
];

export const CODE_FONTS = [
  { id: 'jetbrains-mono', label: 'JetBrains Mono', family: "'JetBrains Mono Variable', monospace" },
  { id: 'fira-code', label: 'Fira Code', family: "'Fira Code Variable', monospace" },
];

export const DEFAULT_SETTINGS = {
  theme: 'antigravity',
  accent: 'indigo',
  readingFont: 'newsreader',
  arabicFont: 'ibm-plex',
  codeFont: 'jetbrains-mono',
  fontSize: 16,
  lineHeight: 1.7,
  defaultDirection: 'auto',
  defaultViewMode: 'preview',
  defaultViewModeVersion: 2,
};

const BASE_KEY = 'notes_settings_v1';
const LAST_USER_KEY = 'notes_last_user_id';

export function getSettingsStorageKey(userId) {
  return userId ? `${BASE_KEY}:${userId}` : BASE_KEY;
}

export function loadSettings(userId) {
  try {
    if (userId) {
      localStorage.setItem(LAST_USER_KEY, userId);
    }
    const raw =
      (userId && localStorage.getItem(getSettingsStorageKey(userId))) ||
      localStorage.getItem(BASE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    const merged = {
      ...DEFAULT_SETTINGS,
      ...parsed,
    };
    if (parsed.defaultViewModeVersion !== DEFAULT_SETTINGS.defaultViewModeVersion) {
      merged.defaultViewMode = DEFAULT_SETTINGS.defaultViewMode;
      merged.defaultViewModeVersion = DEFAULT_SETTINGS.defaultViewModeVersion;
      saveSettings(merged, userId);
    }
    return merged;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings, userId) {
  try {
    const serialized = JSON.stringify(settings);
    localStorage.setItem(BASE_KEY, serialized);
    if (userId) {
      localStorage.setItem(LAST_USER_KEY, userId);
      localStorage.setItem(getSettingsStorageKey(userId), serialized);
    }
  } catch {
    // Ignore quota or private mode errors
  }
}

export function applySettingsToDocument(settings) {
  const root = document.documentElement;
  root.setAttribute('data-theme', settings.theme || DEFAULT_SETTINGS.theme);
  root.setAttribute('data-accent', settings.accent || DEFAULT_SETTINGS.accent);

  const reading = READING_FONTS.find((f) => f.id === settings.readingFont) || READING_FONTS[0];
  const arabic = ARABIC_FONTS.find((f) => f.id === settings.arabicFont) || ARABIC_FONTS[0];
  const code = CODE_FONTS.find((f) => f.id === settings.codeFont) || CODE_FONTS[0];

  const fallbackSans = "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  root.style.setProperty('--font-ui', `'Inter Variable', ${arabic.family}, ${fallbackSans}`);
  root.style.setProperty('--font-reading', `${reading.family}, ${arabic.family}, ${fallbackSans}`);
  root.style.setProperty('--font-arabic', `${arabic.family}, sans-serif`);
  root.style.setProperty('--font-code', `${code.family}, ui-monospace, SFMono-Regular, monospace`);
  root.style.setProperty('--reading-font-size', `${Number(settings.fontSize) || 16}px`);
  root.style.setProperty('--reading-line-height', `${Number(settings.lineHeight) || 1.7}`);
}
