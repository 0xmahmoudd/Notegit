import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../auth/useAuth.js';
import {
  applySettingsToDocument,
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
} from './settingsStorage.js';
import { SettingsContext } from './useSettings.js';

export function SettingsProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [settings, setSettings] = useState(() => loadSettings(userId));

  // Sync when signed-in user changes (external localStorage store per user)
  useEffect(() => {
    const next = loadSettings(userId);
    applySettingsToDocument(next);
    // Schedule state sync asynchronously to avoid synchronous setState in effect
    const id = setTimeout(() => setSettings(next), 0);
    return () => clearTimeout(id);
  }, [userId]);

  useEffect(() => {
    applySettingsToDocument(settings);
  }, [settings]);

  const updateSettings = useCallback(
    (patch) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        saveSettings(next, userId);
        applySettingsToDocument(next);
        return next;
      });
    },
    [userId]
  );

  const resetSettings = useCallback(() => {
    const next = { ...DEFAULT_SETTINGS };
    saveSettings(next, userId);
    applySettingsToDocument(next);
    setSettings(next);
  }, [userId]);

  const value = useMemo(
    () => ({ settings, updateSettings, resetSettings }),
    [settings, updateSettings, resetSettings]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}
