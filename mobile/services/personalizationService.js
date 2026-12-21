import AsyncStorage from '@react-native-async-storage/async-storage';

const THEME_KEY = (uid) => `tushu_personalization_${uid}`;

export const DEFAULT_PERSONALIZATION = {
  theme: 'Light', // 'Light', 'Dark', 'System' — Light is default for new users
  accent: 'Monochrome', // 'Monochrome', 'Blue', 'Green', 'Purple', 'Red'
  textSize: 'Medium', // 'Small', 'Medium', 'Large'
  density: 'Comfortable', // 'Compact', 'Comfortable', 'Spacious'
  reduceMotion: false,
  reduceEffects: false,
  homeView: 'Standard' // 'Standard', 'Compact'
};

export const getPersonalization = async (uid) => {
  try {
    const raw = await AsyncStorage.getItem(THEME_KEY(uid));
    if (raw) return { ...DEFAULT_PERSONALIZATION, ...JSON.parse(raw) };
    return DEFAULT_PERSONALIZATION;
  } catch {
    return DEFAULT_PERSONALIZATION;
  }
};

export const savePersonalization = async (uid, prefs) => {
  try {
    await AsyncStorage.setItem(THEME_KEY(uid), JSON.stringify(prefs));
  } catch {}
};

export const clearPersonalization = async (uid) => {
  try {
    await AsyncStorage.removeItem(THEME_KEY(uid));
  } catch {}
};

// Map accent name to actual hex colors (using existing theme structure)
export const getAccentColor = (accentName, isDark = false) => {
  switch (accentName) {
    case 'Blue': return { primary: '#2563EB', onPrimary: '#FFFFFF', border: 'rgba(37,99,235,0.35)', bg: 'rgba(37,99,235,0.12)' };
    case 'Green': return { primary: '#16A34A', onPrimary: '#FFFFFF', border: 'rgba(22,163,74,0.35)', bg: 'rgba(22,163,74,0.12)' };
    case 'Purple': return { primary: '#7C3AED', onPrimary: '#FFFFFF', border: 'rgba(124,58,237,0.35)', bg: 'rgba(124,58,237,0.12)' };
    case 'Red': return { primary: '#DC2626', onPrimary: '#FFFFFF', border: 'rgba(220,38,38,0.35)', bg: 'rgba(220,38,38,0.12)' };
    case 'Monochrome':
    case 'Gold':
    default:
      return isDark
        ? { primary: '#FFFFFF', onPrimary: '#111216', border: 'rgba(255,255,255,0.3)', bg: 'rgba(255,255,255,0.12)' }
        : { primary: '#111216', onPrimary: '#FFFFFF', border: 'rgba(17,18,22,0.25)', bg: 'rgba(17,18,22,0.08)' };
  }
};
