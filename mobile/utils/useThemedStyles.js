/**
 * useThemedStyles.js
 * Central Apple-style Theme + Personalization Engine.
 * Applies ALL Premium Personalization settings globally across 50+ screens:
 *  - Appearance: Light <-> Dark (System Default aware)
 *  - Accent Color: Monochrome / Blue / Green / Purple / Red
 *  - Text Size: Small (0.92x) / Medium (1.0x) / Large (1.12x)
 *  - Display Density: Compact (0.76x) / Comfortable (1.0x) / Spacious (1.26x)
 */
import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';

const norm = (v) => (typeof v === 'string' ? v.trim().toLowerCase().replace(/\s+/g, '') : '');

const BG_MAP = {
  '#f5f5f7': '#09090B',
  '#f5f5f9': '#09090B',
  '#f4f4f6': '#09090B',
  '#f6f6f8': '#09090B',
  '#ffffff': '#141418',
  '#fff': '#141418',
  'white': '#141418',
  '#fefefe': '#141418',
  '#f2f2f7': '#1F1F26',
  '#f3f4f6': '#1F1F26',
  '#f9fafb': '#18181D',
  '#fafafa': '#18181D',
  '#f8fafc': '#18181D',
  '#f1f5f9': '#1F1F26',
  '#eff0f2': '#1F1F26',
  '#e5e7eb': '#27272A',
  '#e2e8f0': '#27272A',
  '#d1d5db': '#3F3F46',
  '#111216': '#23232A',
  '#000000': '#23232A',
  '#000': '#23232A',
  '#1c1c1e': '#23232A',
  '#1f2937': '#23232A',
  'rgba(255,255,255,0.94)': 'rgba(9,9,11,0.94)',
  'rgba(255,255,255,0.95)': 'rgba(20,20,24,0.95)',
  'rgba(255,255,255,0.96)': 'rgba(20,20,24,0.96)',
  'rgba(255,255,255,0.9)': 'rgba(20,20,24,0.92)',
  'rgba(255,255,255,0.85)': 'rgba(20,20,24,0.88)',
  'rgba(245,245,247,0.94)': 'rgba(9,9,11,0.94)',
  'rgba(245,245,247,0.96)': 'rgba(9,9,11,0.96)',
  'rgba(245,245,247,0.98)': 'rgba(9,9,11,0.98)',
  'rgba(0,0,0,0.04)': 'rgba(255,255,255,0.06)',
  'rgba(0,0,0,0.05)': 'rgba(255,255,255,0.07)',
  'rgba(0,0,0,0.06)': 'rgba(255,255,255,0.08)',
  'rgba(0,0,0,0.08)': 'rgba(255,255,255,0.10)',
  // Light semantic tinted pill backgrounds -> subtle dark tints
  '#fef2f2': 'rgba(220,38,38,0.18)',
  '#f0fdf4': 'rgba(22,163,74,0.18)',
  '#eff6ff': 'rgba(37,99,235,0.18)',
  '#fff7ed': 'rgba(234,88,12,0.18)',
};

const PRIMARY_FILL_COLORS = new Set(['#111216', '#000000', '#000', '#1c1c1e']);

const TEXT_MAP = {
  '#111216': '#FFFFFF',
  '#000000': '#FFFFFF',
  '#000': '#FFFFFF',
  'black': '#FFFFFF',
  '#111827': '#FFFFFF',
  '#1c1c1e': '#FFFFFF',
  '#1f2937': '#F4F4F5',
  '#222222': '#FFFFFF',
  '#222': '#FFFFFF',
  '#333333': '#F4F4F5',
  '#333': '#F4F4F5',
  '#374151': '#D4D4D8',
  '#4b5563': '#A1A1AA',
  '#6b7280': '#A1A1AA',
  '#6e6e73': '#A1A1AA',
  '#8e8e93': '#A1A1AA',
  '#666666': '#A1A1AA',
  '#666': '#A1A1AA',
  '#555555': '#D4D4D8',
  '#555': '#D4D4D8',
  '#9ca3af': '#71717A',
  '#888888': '#71717A',
  '#888': '#71717A',
  '#777777': '#A1A1AA',
  '#777': '#A1A1AA',
};

const BORDER_MAP = {
  '#e5e7eb': '#27272A',
  '#f3f4f6': '#27272A',
  '#f2f2f7': '#27272A',
  '#e2e8f0': '#27272A',
  '#f1f5f9': '#27272A',
  '#d1d5db': '#3F3F46',
  '#cbd5e1': '#3F3F46',
  '#111216': '#3F3F46',
  '#000000': '#3F3F46',
  '#000': '#3F3F46',
  '#fecaca': 'rgba(220,38,38,0.40)',
  '#bbf7d0': 'rgba(22,163,74,0.40)',
  'rgba(0,0,0,0.06)': '#27272A',
  'rgba(0,0,0,0.08)': '#27272A',
  'rgba(0,0,0,0.1)': '#27272A',
  'rgba(0,0,0,0.10)': '#27272A',
  'rgba(0,0,0,0.12)': '#3F3F46',
};

const BORDER_KEYS = [
  'borderColor',
  'borderTopColor',
  'borderBottomColor',
  'borderLeftColor',
  'borderRightColor',
];

const scaleFont = (val, textScale) => {
  if (typeof val !== 'number' || textScale === 1) return val;
  return Math.max(9, Math.round(val * textScale * 2) / 2);
};

const isSmallSquareIcon = (style) =>
  typeof style.width === 'number' &&
  typeof style.height === 'number' &&
  style.width === style.height &&
  style.width <= 46;

const isPrimaryButtonLike = (key, style) => {
  if (style.flex === 1) return false;
  const k = String(key || '').toLowerCase();
  return (
    k.includes('btn') ||
    k.includes('button') ||
    k.includes('fab') ||
    k.includes('primary') ||
    k.includes('save') ||
    k.includes('submit') ||
    k.includes('active') ||
    k.includes('selected') ||
    k.includes('add') ||
    k.includes('create') ||
    k.includes('hero')
  );
};

const adaptStyle = (key, style, { isDark, textScale, densityScale, isColoredAccent, accent }) => {
  if (!style || typeof style !== 'object') return style;
  let next = null;
  const ensure = () => {
    if (!next) next = { ...style };
    return next;
  };

  // 1. Light <-> Dark surface/text/border mapping
  if (style.backgroundColor) {
    const bgNorm = norm(style.backgroundColor);
    if (isColoredAccent && PRIMARY_FILL_COLORS.has(bgNorm) && isPrimaryButtonLike(key, style)) {
      const target = ensure();
      target.backgroundColor = accent;
      if (style.borderWidth !== undefined && PRIMARY_FILL_COLORS.has(norm(style.borderColor))) {
        target.borderColor = accent;
      }
    } else if (isDark) {
      const mapped = BG_MAP[bgNorm];
      if (mapped) {
        const target = ensure();
        target.backgroundColor = mapped;
        if (mapped === '#23232A' && style.borderWidth === undefined) {
          target.borderWidth = 1;
          target.borderColor = '#3F3F46';
        }
      }
    }
  }

  if (isDark && style.color) {
    const mapped = TEXT_MAP[norm(style.color)];
    if (mapped) {
      ensure().color = mapped;
    }
  }

  for (const bk of BORDER_KEYS) {
    if (style[bk]) {
      const bNorm = norm(style[bk]);
      if (isColoredAccent && PRIMARY_FILL_COLORS.has(bNorm) && isPrimaryButtonLike(key, style)) {
        ensure()[bk] = accent;
      } else if (isDark) {
        const mapped = BORDER_MAP[bNorm];
        if (mapped) {
          ensure()[bk] = mapped;
        }
      }
    }
  }

  // 2. Global Text Size scaling (Small / Medium / Large)
  if (typeof style.fontSize === 'number' && textScale !== 1) {
    ensure().fontSize = scaleFont(style.fontSize, textScale);
    if (typeof style.lineHeight === 'number') {
      ensure().lineHeight = Math.round(style.lineHeight * textScale);
    }
  }

  // 3. Global Display Density scaling (Compact / Comfortable / Spacious)
  if (densityScale !== 1 && !isSmallSquareIcon(style) && style.position !== 'absolute') {
    if (typeof style.padding === 'number' && style.padding >= 6) {
      ensure().padding = Math.max(4, Math.round(style.padding * densityScale));
    }
    if (typeof style.paddingVertical === 'number' && style.paddingVertical >= 6) {
      ensure().paddingVertical = Math.max(4, Math.round(style.paddingVertical * densityScale));
    }
  }

  return next || style;
};

const convertStyleSheet = (sheet, opts) => {
  const flat = {};
  for (const key of Object.keys(sheet)) {
    const val = StyleSheet.flatten(sheet[key]);
    flat[key] = adaptStyle(key, val, opts);
  }
  return flat;
};

export const useThemedStyles = (baseStyles) => {
  const theme = useTheme();
  const isDark = Boolean(theme?.isDark);
  const textScale = theme?.textScale || 1;
  const density = theme?.prefs?.density || 'Comfortable';
  const densityScale = density === 'Compact' ? 0.78 : density === 'Spacious' ? 1.24 : 1;
  const accentName = theme?.prefs?.accent || 'Monochrome';
  const isColoredAccent = accentName !== 'Monochrome';
  const accent = theme?.colors?.accent || (isDark ? '#FFFFFF' : '#111216');

  return useMemo(() => {
    if (!isDark && textScale === 1 && densityScale === 1 && !isColoredAccent) {
      return baseStyles;
    }
    return convertStyleSheet(baseStyles, {
      isDark,
      textScale,
      densityScale,
      isColoredAccent,
      accent,
    });
  }, [baseStyles, isDark, textScale, densityScale, isColoredAccent, accent]);
};

export const useDarkColors = () => {
  const theme = useTheme();
  const isDark = Boolean(theme?.isDark);
  const textScale = theme?.textScale || 1;
  const densityPad = theme?.densityPad || 14;
  const accentName = theme?.prefs?.accent || 'Monochrome';
  const isColoredAccent = accentName !== 'Monochrome';
  const accent = theme?.colors?.accent || (isDark ? '#FFFFFF' : '#111216');
  const onAccent = theme?.colors?.onAccent || (isDark ? '#111216' : '#FFFFFF');
  const accentSoft = theme?.colors?.accentSoft || (isDark ? '#1F1F26' : '#F2F2F7');

  return {
    isDark,
    textScale,
    densityPad,
    accent,
    onAccent,
    accentSoft,
    isColoredAccent,
    bg: isDark ? '#09090B' : '#F5F5F7',
    card: isDark ? '#141418' : '#FFFFFF',
    surface: isDark ? '#1F1F26' : '#F2F2F7',
    text: isDark ? '#FFFFFF' : '#111216',
    muted: isDark ? '#A1A1AA' : '#6B7280',
    border: isDark ? '#27272A' : '#E5E7EB',
    icon: (lightColor = '#111216') => {
      if (!isDark) return lightColor;
      return TEXT_MAP[norm(lightColor)] || lightColor;
    },
    placeholder: isDark ? '#71717A' : '#9CA3AF',
  };
};
