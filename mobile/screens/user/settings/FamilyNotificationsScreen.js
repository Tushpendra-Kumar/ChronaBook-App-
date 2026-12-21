import React, { useState, useEffect, useContext } from 'react';
import { View, Text, StyleSheet, Switch, SafeAreaView, ScrollView } from 'react-native';
import { C } from '../../../constants/theme';
import ParticleBackground from '../../../components/ParticleBackground';
import { AuthContext } from '../../../context/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useThemedStyles } from '../../../utils/useThemedStyles';

const AUTO_REMINDER_TIMINGS = ['1w', '24h', '1h'];

export default function FamilyNotificationsScreen({ navigation }) {
  const s = useThemedStyles(baseStyles);
  const { user } = useContext(AuthContext);
  const [settings, setSettings] = useState({
    newMember: true,
    announcements: true,
    eventUpdates: false,
    reminderTimings: AUTO_REMINDER_TIMINGS,
  });

  useEffect(() => {
    if (user?.user_id) {
      AsyncStorage.getItem(`tushu_${user.user_id}_fam_notif_prefs`).then(saved => {
        if (saved) setSettings(prev => ({ ...prev, ...JSON.parse(saved), reminderTimings: AUTO_REMINDER_TIMINGS }));
      }).catch(() => {});
    }
  }, [user?.user_id]);

  const toggleSwitch = async (key) => {
    const newSettings = { ...settings, [key]: !settings[key], reminderTimings: AUTO_REMINDER_TIMINGS };
    setSettings(newSettings);
    if (user?.user_id) {
      await AsyncStorage.setItem(`tushu_${user.user_id}_fam_notif_prefs`, JSON.stringify(newSettings));
    }
  };

  const renderItem = (title, description, key) => (
    <View style={s.item}>
      <View style={s.textContainer}>
        <Text style={s.itemTitle}>{title}</Text>
        <Text style={s.itemDesc}>{description}</Text>
      </View>
      <Switch
        value={settings[key]}
        onValueChange={() => toggleSwitch(key)}
        trackColor={{ false: '#D1D5DB', true: '#111216' }}
        thumbColor="#FFFFFF"
      />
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
          {renderItem('Event Updates', 'Auto-notifies 1 week, 24 hours & 1 hour before events.', 'eventUpdates')}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F5F5F7' },
  container: { padding: 20 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(0, 0, 0, 0.06)', overflow: 'hidden' },
  item: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  textContainer: { flex: 1, paddingRight: 16 },
  itemTitle: { color: '#111216', fontSize: 15.5, fontWeight: '600', marginBottom: 4 },
  itemDesc: { color: '#6E6E73', fontSize: 12, lineHeight: 18 },
  divider: { height: 1, backgroundColor: 'rgba(0, 0, 0, 0.06)', marginLeft: 16 },
});
