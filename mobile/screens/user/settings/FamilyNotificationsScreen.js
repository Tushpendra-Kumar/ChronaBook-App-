import React, { useState, useEffect, useContext } from 'react';
import { View, Text, StyleSheet, Switch, SafeAreaView, ScrollView, TouchableOpacity } from 'react-native';
import { Clock } from 'lucide-react-native';
import { C } from '../../../constants/theme';
import ParticleBackground from '../../../components/ParticleBackground';
import { AuthContext } from '../../../context/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

const REMINDER_TIMINGS = [
  { key: '1h', label: '1 Hour' },
  { key: '24h', label: '24 Hours' },
  { key: '1w', label: '1 Week' },
];

export default function FamilyNotificationsScreen({ navigation }) {
  const { user } = useContext(AuthContext);
  const [settings, setSettings] = useState({
    newMember: true,
    newMemberTiming: '1h',
    announcements: true,
    announcementsTiming: '24h',
    eventUpdates: false,
    eventUpdatesTiming: '1w',
  });

  useEffect(() => {
    if (user?.user_id) {
      AsyncStorage.getItem(`tushu_${user.user_id}_fam_notif_prefs`).then(saved => {
        if (saved) setSettings(prev => ({ ...prev, ...JSON.parse(saved) }));
      }).catch(() => {});
    }
  }, [user?.user_id]);

  const savePrefs = async (newSettings) => {
    setSettings(newSettings);
    if (user?.user_id) {
      await AsyncStorage.setItem(`tushu_${user.user_id}_fam_notif_prefs`, JSON.stringify(newSettings));
    }
  };

  const toggleSwitch = (key) => {
    savePrefs({ ...settings, [key]: !settings[key] });
  };

  const setTiming = (key, timing) => {
    savePrefs({ ...settings, [`${key}Timing`]: timing });
  };

  const renderItem = (title, description, key) => (
    <View>
      <View style={s.item}>
        <View style={s.textContainer}>
          <Text style={s.itemTitle}>{title}</Text>
          <Text style={s.itemDesc}>{description}</Text>
        </View>
        <Switch
          value={settings[key]}
          onValueChange={() => toggleSwitch(key)}
          trackColor={{ false: '#333', true: C.gold }}
          thumbColor={settings[key] ? '#000' : '#f4f3f4'}
        />
      </View>
      {settings[key] && (
        <View style={s.timingRow}>
          <Clock size={12} color={C.gold} style={{ marginRight: 4 }} />
          {REMINDER_TIMINGS.map((opt) => {
            const active = (settings[`${key}Timing`] || '24h') === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                style={[s.timingChip, active && s.timingChipActive]}
                onPress={() => setTiming(key, opt.key)}
                activeOpacity={0.75}
              >
                <Text style={[s.timingChipText, active && s.timingChipTextActive]}>{opt.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={s.safeArea}>
      <ParticleBackground />
      <ScrollView contentContainerStyle={s.container}>
        <View style={s.card}>
          {renderItem('New Family Member Joined', 'Get notified when someone joins the family.', 'newMember')}
          <View style={s.divider} />
          {renderItem('Family Announcements', 'Important updates broadcasted by family admins.', 'announcements')}
          <View style={s.divider} />
          {renderItem('Event Updates', 'Changes to events you are participating in.', 'eventUpdates')}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#06080D' },
  container: { padding: 20 },
  card: { backgroundColor: 'rgba(17, 21, 30, 0.85)', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.08)', overflow: 'hidden' },
  item: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  textContainer: { flex: 1, paddingRight: 16 },
  itemTitle: { color: C.white, fontSize: 15.5, fontWeight: '600', marginBottom: 4 },
  itemDesc: { color: '#9CA3AF', fontSize: 12, lineHeight: 18 },
  divider: { height: 1, backgroundColor: 'rgba(255, 255, 255, 0.06)', marginLeft: 16 },
  timingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 14, paddingTop: 2 },
  timingChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: 'rgba(255, 255, 255, 0.05)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.10)' },
  timingChipActive: { backgroundColor: 'rgba(240, 165, 0, 0.16)', borderColor: C.gold },
  timingChipText: { fontSize: 12, fontWeight: '600', color: '#9CA3AF' },
  timingChipTextActive: { color: C.gold, fontWeight: '700' },
});
