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
  const prefs = themeCtx?.prefs || {
    theme: 'Light', accent: 'Black', textSize: 'Medium',
    density: 'Comfortable', reduceMotion: false, reduceEffects: false, homeView: 'Standard'
  };

  const updatePref = (k, v) => themeCtx?.updatePrefs?.({ [k]: v });

  const THEMES = ['Light', 'Dark', 'System Default'];
  const ACCENTS = [
    { label: 'Monochrome', hex: '#111216' },
    { label: 'Blue', hex: '#2563EB' },
    { label: 'Green', hex: '#16A34A' },
    { label: 'Purple', hex: '#7C3AED' },
    { label: 'Red', hex: '#DC2626' }
  ];
  const SIZES = ['Small', 'Medium', 'Large'];
  const DENSITIES = ['Compact', 'Comfortable', 'Spacious'];
  const HOME_VIEWS = ['Standard', 'Compact'];

  const Section = ({ title, icon: Icon, children }) => (
    <View style={s.section}>
      <View style={s.secHeader}>
        <Icon color="#111216" size={18} />
        <Text style={s.secTitle}>{title}</Text>
      </View>
      <View style={s.secBody}>
        {children}
      </View>
    </View>
  );

  const OptionRow = ({ label, selected, onPress, isLast }) => (
    <TouchableOpacity style={[s.optRow, isLast && { borderBottomWidth: 0 }]} onPress={onPress}>
      <Text style={[s.optText, selected && { color: '#111216', fontWeight: '700' }]}>{label}</Text>
      <View style={[s.radio, selected && s.radioOn]}>
        {selected && <Check color="#FFFFFF" size={12} strokeWidth={3} />}
      </View>
    </TouchableOpacity>
  );

  const handleReset = () => {
    const doIt = () => themeCtx?.resetPrefs?.();
    if (Platform.OS === 'web') {
      if (window.confirm('Reset all personalization settings? Your data will not be affected.')) doIt();
    } else {
      Alert.alert('Reset Personalization', 'Reset all personalization settings? Your data will not be affected.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Reset', style: 'destructive', onPress: doIt }
      ]);
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <View style={[s.header, { paddingTop: topInset + 10 }]}>
        <View style={{ width: 32 }} />
        <Text style={s.headerTitle}>Premium Personalization</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <Text style={s.heroDesc}>Customize your app experience to match your preferences.</Text>

        <Section title="APPEARANCE" icon={Palette}>
          {THEMES.map((t, i, arr) => (
            <OptionRow
              key={t}
              label={t}
              selected={prefs.theme === t || (t==='System Default' && prefs.theme==='System')}
              onPress={() => updatePref('theme', t === 'System Default' ? 'System' : t)}
              isLast={i === arr.length - 1}
            />
          ))}
        </Section>

        <Section title="ACCENT COLOR" icon={Palette}>
          <View style={s.colorGrid}>
            {ACCENTS.map(a => {
              const isSelected = prefs.accent === a.label || (a.label === 'Monochrome' && prefs.accent === 'Gold');
              return (
                <TouchableOpacity key={a.label} style={[s.colorBox, isSelected && s.colorBoxOn]} 
                  onPress={() => updatePref('accent', a.label)}>
                  <View style={[s.colorCircle, { backgroundColor: a.hex }]} />
                  <Text style={[s.colorLbl, isSelected && { color: '#111216', fontWeight: '700' }]}>{a.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Section>

        <Section title="TEXT SIZE" icon={Type}>
          <View style={s.pillRow}>
            {SIZES.map(sz => (
              <TouchableOpacity key={sz} style={[s.pillBtn, prefs.textSize === sz && s.pillBtnOn]} 
                onPress={() => updatePref('textSize', sz)}>
                <Text style={[s.pillText, prefs.textSize === sz && s.pillTextOn]}>{sz}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Section>

        <Section title="DISPLAY DENSITY" icon={Maximize}>
          <View style={s.pillRow}>
            {DENSITIES.map(d => (
              <TouchableOpacity key={d} style={[s.pillBtn, prefs.density === d && s.pillBtnOn]} 
                onPress={() => updatePref('density', d)}>
                <Text style={[s.pillText, prefs.density === d && s.pillTextOn]}>{d}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Section>

        <Section title="MOTION & VISUALS" icon={Zap}>
          <View style={s.toggleRow}>
            <Text style={s.toggleLbl}>Reduce Motion</Text>
            <Switch value={prefs.reduceMotion} onValueChange={v => updatePref('reduceMotion', v)}
              trackColor={{ false: '#D1D5DB', true: '#111216' }} thumbColor="#FFFFFF" />
          </View>
          <View style={[s.toggleRow, { borderBottomWidth: 0 }]}>
            <Text style={s.toggleLbl}>Reduce Visual Effects</Text>
            <Switch value={prefs.reduceEffects} onValueChange={v => updatePref('reduceEffects', v)}
              trackColor={{ false: '#D1D5DB', true: '#111216' }} thumbColor="#FFFFFF" />
          </View>
        </Section>

        <Section title="DEFAULT HOME VIEW" icon={LayoutTemplate}>
          <View style={s.pillRow}>
            {HOME_VIEWS.map(v => (
              <TouchableOpacity key={v} style={[s.pillBtn, prefs.homeView === v && s.pillBtnOn]} 
                onPress={() => updatePref('homeView', v)}>
                <Text style={[s.pillText, prefs.homeView === v && s.pillTextOn]}>{v}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Section>

        <View style={s.resetWrap}>
          <TouchableOpacity style={s.resetBtn} onPress={handleReset}>
            <RotateCcw color="#DC2626" size={16} />
            <Text style={s.resetText}>Reset Personalization</Text>
          </TouchableOpacity>
        </View>

        <SecurityFooter />
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F5F7' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#E5E7EB', backgroundColor: '#FFFFFF' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#111216' },
  backBtn: { padding: 4 },
  scroll: { padding: 16 },
  
  heroDesc: { fontSize: 13.5, color: '#6B7280', marginBottom: 18, lineHeight: 20 },
  
  section: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', marginBottom: 14, overflow: 'hidden' },
  secHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, paddingBottom: 10 },
  secTitle: { fontSize: 11, color: '#6B7280', fontWeight: '800', letterSpacing: 1.1 },
  secBody: { paddingBottom: 6 },
  
  optRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  optText: { fontSize: 14.5, color: '#111216' },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: '#9CA3AF', justifyContent: 'center', alignItems: 'center' },
  radioOn: { borderColor: '#111216', backgroundColor: '#111216' },

  colorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 14, paddingBottom: 10 },
  colorBox: { alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F5F5F7' },
  colorBoxOn: { borderColor: '#111216', borderWidth: 1.5, backgroundColor: '#FFFFFF' },
  colorCircle: { width: 24, height: 24, borderRadius: 12 },
  colorLbl: { fontSize: 12, color: '#6B7280', fontWeight: '600' },

  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 14, paddingBottom: 10 },
  pillBtn: { paddingVertical: 10, paddingHorizontal: 18, borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F5F5F7' },
  pillBtnOn: { backgroundColor: '#111216', borderColor: '#111216' },
  pillText: { fontSize: 13.5, color: '#111216', fontWeight: '600' },
  pillTextOn: { color: '#FFFFFF', fontWeight: '700' },

  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  toggleLbl: { fontSize: 14.5, color: '#111216', fontWeight: '500' },

  resetWrap: { marginTop: 10, marginBottom: 8, alignItems: 'center' },
  resetBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 22, borderRadius: 12, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' },
  resetText: { color: '#DC2626', fontWeight: '700', fontSize: 14 },
});
