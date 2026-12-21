/**
 * ThemeContext.js
 * Centralized personalization context.
 * - Loads/saves prefs from AsyncStorage
 * - Calls applyThemeTokens() on every pref change → mutates C in-place
 * - Exposes themeVersion (increments on change) → screens can subscribe for immediate re-render
 * - Handles System Default via useColorScheme()
 */
import React, { createContext, useState, useEffect, useCallback, useContext, useRef } from 'react';
import { useColorScheme } from 'react-native';
import { AuthContext } from './AuthContext';
import {
  getPersonalization, savePersonalization, clearPersonalization,
  DEFAULT_PERSONALIZATION, getAccentColor,
} from '../services/personalizationService';
import { applyThemeTokens } from '../constants/theme';

export const ThemeContext = createContext();

export const ThemeProvider = ({ children }) => {
  const { user } = useContext(AuthContext);
  const systemScheme = useColorScheme(); // 'light' | 'dark' | null
  const [prefs, setPrefs] = useState(DEFAULT_PERSONALIZATION);
  const [themeVersion, setThemeVersion] = useState(0);
  const [loading, setLoading] = useState(true);

  // Resolve actual theme from prefs + system (Light is always default)
  const resolveTheme = useCallback((p, scheme) => {
    if (p.theme === 'System' || p.theme === 'System Default') {
      return scheme === 'dark' ? 'Dark' : 'Light';
    }
    return p.theme === 'Dark' ? 'Dark' : 'Light';
  }, []);

  const resolvedTheme = resolveTheme(prefs, systemScheme);
  const isDark = resolvedTheme === 'Dark';
  const accentObj = getAccentColor(prefs.accent, isDark);

  const colors = {
    bg: isDark ? '#09090B' : '#F5F5F7',
    headerBg: isDark ? '#111216' : '#FFFFFF',
    card: isDark ? '#141418' : '#FFFFFF',
    surface: isDark ? '#1F1F26' : '#F2F2F7',
    text: isDark ? '#FFFFFF' : '#111216',
    textMuted: isDark ? '#A1A1AA' : '#6B7280',
    border: isDark ? '#27272A' : '#E5E7EB',
    divider: isDark ? '#27272A' : '#F3F4F6',
    accent: accentObj.primary,
    onAccent: accentObj.onPrimary,
    accentSoft: accentObj.bg,
    switchTrackOff: isDark ? '#3F3F46' : '#D1D5DB',
  };

  const textScale = prefs.textSize === 'Small' ? 0.92 : prefs.textSize === 'Large' ? 1.12 : 1;
  const densityPad = prefs.density === 'Compact' ? 10 : prefs.density === 'Spacious' ? 18 : 14;

  // Apply theme tokens and bump version
  const applyAndBump = useCallback((p, scheme) => {
    const resolved = resolveTheme(p, scheme);
    applyThemeTokens(p, resolved);
    setThemeVersion(v => v + 1);
  }, [resolveTheme]);

  // Load preferences from storage on user login
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      let p = DEFAULT_PERSONALIZATION;
      if (user?.user_id) {
        p = await getPersonalization(user.user_id);
      }
      setPrefs(p);
      applyAndBump(p, systemScheme);
      setLoading(false);
    };
    load();
  }, [user?.user_id]); // eslint-disable-line react-hooks/exhaustive-deps

  // React to system scheme changes (for System Default mode)
  useEffect(() => {
    if (loading) return;
    if (prefs.theme === 'System' || prefs.theme === 'System Default') {
      applyAndBump(prefs, systemScheme);
    }
  }, [systemScheme]); // eslint-disable-line react-hooks/exhaustive-deps

  // Update a single or multiple preferences
  const updatePrefs = useCallback(async (updates) => {
    setPrefs(prev => {
      const next = { ...prev, ...updates };
      if (user?.user_id) {
        savePersonalization(user.user_id, next).catch(() => {});
      }
      applyAndBump(next, systemScheme);
      return next;
    });
  }, [user?.user_id, systemScheme, applyAndBump]);

  // Reset all preferences to defaults
  const resetPrefs = useCallback(async () => {
    const defaults = { ...DEFAULT_PERSONALIZATION };
    setPrefs(defaults);
    if (user?.user_id) {
      await clearPersonalization(user.user_id);
    }
    applyAndBump(defaults, systemScheme);
  }, [user?.user_id, systemScheme, applyAndBump]);

  return (
    <ThemeContext.Provider value={{
      prefs, themeVersion, updatePrefs, resetPrefs, loading,
      resolvedTheme, isDark, colors, textScale, densityPad
    }}>
      {children}
    </ThemeContext.Provider>
  );
};

// Main hook — access prefs + actions
export const useTheme = () => useContext(ThemeContext);

// Version hook — subscribe to theme changes for immediate re-render
// Usage: const tv = useThemeVersion(); (component re-renders on every pref change)
export const useThemeVersion = () => {
  const ctx = useContext(ThemeContext);
  return ctx?.themeVersion ?? 0;
};

