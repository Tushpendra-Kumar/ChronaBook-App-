import React from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, Switch, Alert, Platform, StatusBar
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, useThemeVersion } from '../../../context/ThemeContext';
import {
  Palette, Type, Maximize, Zap,
  LayoutTemplate, RotateCcw, Check
} from 'lucide-react-native';
import SecurityFooter from '../../../components/SecurityFooter';

export default function PremiumPersonalizationScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0);
  useThemeVersion();
  const themeCtx = useTheme();
  const isDark = themeCtx?.isDark ?? false;
  const col = themeCtx?.colors || {
    bg: '#F5F5F7', headerBg: '#FFFFFF', card: '#FFFFFF', surface: '#F2F2F7',
    text: '#111216', textMuted: '#6B7280', border: '#E5E7EB', divider: '#F3F4F6',
    accent: '#111216', onAccent: '#FFFFFF', switchTrackOff: '#D1D5DB',
  };
  const scale = themeCtx?.textScale || 1;
  const pad = themeCtx?.densityPad || 14;
  const prefs = themeCtx?.prefs || {
    theme: 'Light', accent: 'Monochrome', textSize: 'Medium',
    density: 'Comfortable', reduceMotion: false, reduceEffects: false, homeView: 'Standard'
  };

  const updatePref = (k, v) => themeCtx?.updatePrefs?.({ [k]: v });

  const THEMES = [
    { label: 'Light', value: 'Light', hint: 'White background, black text' },
    { label: 'Dark', value: 'Dark', hint: 'Black background, white text' },
    { label: 'System Default', value: 'System', hint: 'Matches phone theme automatically' },
  ];
  const ACCENTS = [
    { label: 'Monochrome', hex: isDark ? '#FFFFFF' : '#111216' },
    { label: 'Blue', hex: '#2563EB' },
    { label: 'Green', hex: '#16A34A' },
    { label: 'Purple', hex: '#7C3AED' },
    { label: 'Red', hex: '#DC2626' }
  ];
  const SIZES = ['Small', 'Medium', 'Large'];
  const DENSITIES = ['Compact', 'Comfortable', 'Spacious'];
  const HOME_VIEWS = ['Standard', 'Compact'];

  const Section = ({ title, icon: Icon, hint, children }) => (
    <View style={[s.section, { backgroundColor: col.card, borderColor: col.border }]}>
      <View style={[s.secHeader, { padding: pad, paddingBottom: 8 }]}>
        <Icon color={col.accent} size={18} />
        <Text style={[s.secTitle, { color: col.textMuted, fontSize: 11 * scale }]}>{title}</Text>
      </View>
      {hint ? (
        <Text style={[s.secHint, { color: col.textMuted, paddingHorizontal: pad, fontSize: 12 * scale }]}>
          {hint}
        </Text>
      ) : null}
      <View style={{ paddingBottom: 6 }}>
        {children}
      </View>
    </View>
  );

  const OptionRow = ({ label, hint, selected, onPress, isLast }) => (
    <TouchableOpacity
      style={[
        s.optRow,
        { paddingVertical: pad - 1, paddingHorizontal: pad, borderBottomColor: col.divider },
        isLast && { borderBottomWidth: 0 }
      ]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <View style={{ flex: 1, marginRight: 10 }}>
        <Text style={[s.optText, { color: col.text, fontSize: 14.5 * scale, fontWeight: selected ? '700' : '500' }]}>
          {label}
        </Text>
        {hint ? <Text style={{ color: col.textMuted, fontSize: 11.5 * scale, marginTop: 2 }}>{hint}</Text> : null}
      </View>
      <View style={[
        s.radio,
        { borderColor: selected ? col.accent : col.textMuted },
        selected && { backgroundColor: col.accent }
      ]}>
        {selected && <Check color={col.onAccent} size={12} strokeWidth={3} />}
      </View>
    </TouchableOpacity>
  );

  const handleReset = () => {
    const doIt = () => themeCtx?.resetPrefs?.();
    if (Platform.OS === 'web') {
      if (window.confirm('Reset all personalization settings to Light & Monochrome default?')) doIt();
    } else {
      Alert.alert('Reset Personalization', 'Reset all settings back to Light & Monochrome default?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Reset', style: 'destructive', onPress: doIt }
      ]);
    }
  };

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: col.bg }]}>
      <View style={[s.header, { paddingTop: topInset + 10, backgroundColor: col.headerBg, borderBottomColor: col.border }]}>
        <View style={{ width: 32 }} />
        <Text style={[s.headerTitle, { color: col.text, fontSize: 18 * scale }]}>Premium Personalization</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView contentContainerStyle={[s.scroll, { padding: pad + 2 }]} showsVerticalScrollIndicator={false}>
        <Text style={[s.heroDesc, { color: col.textMuted, fontSize: 13.5 * scale }]}>
          Changes apply instantly — pick Light, Dark, accent color, text size and spacing.
        </Text>

        {/* 1. APPEARANCE */}
        <Section title="APPEARANCE" icon={Palette}>
          {THEMES.map((t, i, arr) => {
            const selected = prefs.theme === t.value || (t.value === 'System' && prefs.theme === 'System Default');
            return (
              <OptionRow
                key={t.value}
                label={t.label}
                hint={t.hint}
                selected={selected}
                onPress={() => updatePref('theme', t.value)}
                isLast={i === arr.length - 1}
              />
            );
          })}
        </Section>

        {/* 2. ACCENT COLOR */}
        <Section
          title="ACCENT COLOR"
          icon={Palette}
          hint="Changes active buttons, radio dots, switches & highlights."
        >
          <View style={[s.colorGrid, { paddingHorizontal: pad }]}>
            {ACCENTS.map(a => {
              const isSelected = prefs.accent === a.label || (a.label === 'Monochrome' && prefs.accent === 'Gold');
              return (
                <TouchableOpacity
                  key={a.label}
                  style={[
                    s.colorBox,
                    { backgroundColor: isSelected ? col.card : col.surface, borderColor: isSelected ? a.hex : col.border },
                    isSelected && { borderWidth: 2 }
                  ]}
                  onPress={() => updatePref('accent', a.label)}
                  activeOpacity={0.75}
                >
                  <View style={[s.colorCircle, { backgroundColor: a.hex, borderWidth: a.hex === '#FFFFFF' ? 1 : 0, borderColor: '#52525B' }]} />
                  <Text style={[s.colorLbl, { color: isSelected ? col.text : col.textMuted, fontWeight: isSelected ? '700' : '600', fontSize: 12 * scale }]}>
                    {a.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Section>

        {/* 3. TEXT SIZE */}
        <Section title="TEXT SIZE" icon={Type} hint="Live preview updates instantly on this screen.">
          <View style={[s.pillRow, { paddingHorizontal: pad }]}>
            {SIZES.map(sz => {
              const on = prefs.textSize === sz;
              return (
                <TouchableOpacity
                  key={sz}
                  style={[s.pillBtn, { backgroundColor: on ? col.accent : col.surface, borderColor: on ? col.accent : col.border }]}
                  onPress={() => updatePref('textSize', sz)}
                >
                  <Text style={[s.pillText, { color: on ? col.onAccent : col.text, fontWeight: on ? '700' : '600', fontSize: 13.5 * scale }]}>
                    {sz}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Section>

        {/* 4. DISPLAY DENSITY */}
        <Section title="DISPLAY DENSITY" icon={Maximize} hint="Controls card spacing and padding.">
          <View style={[s.pillRow, { paddingHorizontal: pad }]}>
            {DENSITIES.map(d => {
              const on = prefs.density === d;
              return (
                <TouchableOpacity
                  key={d}
                  style={[s.pillBtn, { backgroundColor: on ? col.accent : col.surface, borderColor: on ? col.accent : col.border }]}
                  onPress={() => updatePref('density', d)}
                >
                  <Text style={[s.pillText, { color: on ? col.onAccent : col.text, fontWeight: on ? '700' : '600', fontSize: 13.5 * scale }]}>
                    {d}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Section>

        {/* 5. MOTION & VISUALS */}
        <Section title="MOTION & VISUALS" icon={Zap} hint="Control background animations and visual depth.">
          <View style={[s.toggleRow, { paddingVertical: pad - 1, paddingHorizontal: pad, borderBottomColor: col.divider }]}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[s.toggleLbl, { color: col.text, fontSize: 14.5 * scale }]}>Reduce Motion</Text>
              <Text style={{ color: col.textMuted, fontSize: 11.5 * scale, marginTop: 2 }}>
                Stops floating background particles to save battery
              </Text>
            </View>
            <Switch
              value={prefs.reduceMotion}
              onValueChange={v => updatePref('reduceMotion', v)}
              trackColor={{ false: col.switchTrackOff, true: col.accent }}
              thumbColor={isDark && prefs.reduceMotion && prefs.accent === 'Monochrome' ? '#111216' : '#FFFFFF'}
            />
          </View>
          <View style={[s.toggleRow, { paddingVertical: pad - 1, paddingHorizontal: pad, borderBottomWidth: 0 }]}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[s.toggleLbl, { color: col.text, fontSize: 14.5 * scale }]}>Reduce Visual Effects</Text>
              <Text style={{ color: col.textMuted, fontSize: 11.5 * scale, marginTop: 2 }}>
                Hides orbital lines &amp; glow for a faster, minimal UI
              </Text>
            </View>
            <Switch
              value={prefs.reduceEffects}
              onValueChange={v => updatePref('reduceEffects', v)}
              trackColor={{ false: col.switchTrackOff, true: col.accent }}
              thumbColor={isDark && prefs.reduceEffects && prefs.accent === 'Monochrome' ? '#111216' : '#FFFFFF'}
            />
          </View>
        </Section>

        {/* 6. DEFAULT HOME VIEW */}
        <Section title="DEFAULT HOME VIEW" icon={LayoutTemplate}>
          <View style={[s.pillRow, { paddingHorizontal: pad }]}>
            {HOME_VIEWS.map(v => {
              const on = prefs.homeView === v;
              return (
                <TouchableOpacity
                  key={v}
                  style={[s.pillBtn, { backgroundColor: on ? col.accent : col.surface, borderColor: on ? col.accent : col.border }]}
                  onPress={() => updatePref('homeView', v)}
                >
                  <Text style={[s.pillText, { color: on ? col.onAccent : col.text, fontWeight: on ? '700' : '600', fontSize: 13.5 * scale }]}>
                    {v}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Section>

        {/* 7. RESET */}
        <View style={s.resetWrap}>
          <TouchableOpacity
            style={[
              s.resetBtn,
              {
                backgroundColor: isDark ? 'rgba(220,38,38,0.16)' : '#FEF2F2',
                borderColor: isDark ? 'rgba(248,113,113,0.4)' : '#FECACA'
              }
            ]}
            onPress={handleReset}
          >
            <RotateCcw color={isDark ? '#F87171' : '#DC2626'} size={16} />
            <Text style={[s.resetText, { color: isDark ? '#F87171' : '#DC2626', fontSize: 14 * scale }]}>
              Reset Personalization
            </Text>
          </TouchableOpacity>
        </View>

        <SecurityFooter />
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1,
  },
  headerTitle: { fontWeight: '800' },
  scroll: { paddingBottom: 40 },
  heroDesc: { marginBottom: 16, lineHeight: 20 },

  section: { borderRadius: 16, borderWidth: 1, marginBottom: 14, overflow: 'hidden' },
  secHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  secTitle: { fontWeight: '800', letterSpacing: 1.1 },
  secHint: { marginBottom: 10, lineHeight: 17 },

  optRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1 },
  optText: {},
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, justifyContent: 'center', alignItems: 'center' },

  colorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 10 },
  colorBox: { alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1 },
  colorCircle: { width: 24, height: 24, borderRadius: 12 },
  colorLbl: {},

  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 10 },
  pillBtn: { paddingVertical: 10, paddingHorizontal: 18, borderRadius: 20, borderWidth: 1 },
  pillText: {},

  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1 },
  toggleLbl: { fontWeight: '500' },

  resetWrap: { marginTop: 10, marginBottom: 8, alignItems: 'center' },
  resetBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 22, borderRadius: 12, borderWidth: 1 },
  resetText: { fontWeight: '700' },
});
