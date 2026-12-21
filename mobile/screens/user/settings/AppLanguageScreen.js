import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity } from 'react-native';
import { Check } from 'lucide-react-native';
import { C } from '../../../constants/theme';
import ParticleBackground from '../../../components/ParticleBackground';
import { useThemedStyles, useDarkColors } from '../../../utils/useThemedStyles';

export default function AppLanguageScreen() {
  const s = useThemedStyles(baseStyles);
  const dc = useDarkColors();
  return (
    <SafeAreaView style={s.container}>
      <ParticleBackground />
      <View style={s.content}>
        <Text style={s.sectionTitle}>SELECT LANGUAGE</Text>
        
        <View style={s.languageCard}>
          <TouchableOpacity style={s.languageRow} activeOpacity={1}>
            <View style={s.leftCol}>
              <View style={s.radioOuter}>
                <View style={s.radioInner} />
              </View>
              <Text style={s.languageLabel}>English</Text>
            </View>
            <Check size={20} color={dc.icon('#111216')} />
          </TouchableOpacity>
        </View>
        <Text style={s.infoText}>Currently, the application is only available in English.</Text>
      </View>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F7' },
  content: { padding: 20 },
  sectionTitle: { color: '#6B7280', fontSize: 12, fontWeight: '700', marginBottom: 12, marginLeft: 4, letterSpacing: 1, textTransform: 'uppercase' },
  languageCard: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', overflow: 'hidden' },
  languageRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16 },
  leftCol: { flexDirection: 'row', alignItems: 'center' },
  radioOuter: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: '#111216', justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#111216' },
  languageLabel: { color: '#111216', fontSize: 16, fontWeight: '600' },
  infoText: { color: '#6B7280', fontSize: 12.5, marginTop: 16, textAlign: 'center' }
});
