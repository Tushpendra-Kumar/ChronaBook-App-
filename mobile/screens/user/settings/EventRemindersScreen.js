import React, { useState, useEffect, useContext } from 'react';
import { View, Text, StyleSheet, Switch, SafeAreaView } from 'react-native';
import { C } from '../../../constants/theme';
import ParticleBackground from '../../../components/ParticleBackground';
import { AuthContext } from '../../../context/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as notifService from '../../../services/notificationService';
import { useThemedStyles } from '../../../utils/useThemedStyles';

export default function EventRemindersScreen({ navigation }) {
  const s = useThemedStyles(baseStyles);
  const { user } = useContext(AuthContext);
  const [settings, setSettings] = useState({
    sevenDaysBefore: true,
    oneDayBefore: true,
    morningOfEvent: true,
    oneHourBefore: false,
  });

  useEffect(() => {
    if (user?.user_id) {
      AsyncStorage.getItem(`tushu_${user.user_id}_event_reminders`).then(saved => {
        if (saved) setSettings(JSON.parse(saved));
      }).catch(()=>{});
    }
  }, [user?.user_id]);

  const toggleSwitch = async (key) => {
    const newSettings = { ...settings, [key]: !settings[key] };
    setSettings(newSettings);
    if (user?.user_id) {
      await AsyncStorage.setItem(`tushu_${user.user_id}_event_reminders`, JSON.stringify(newSettings));
      notifService.syncFamilyEventsNotifications(user.user_id, newSettings);
    }
  };

  const renderItem = (title, key) => (
    <View style={s.item}>
      <Text style={s.itemTitle}>{title}</Text>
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
      <View style={s.container}>
        <Text style={s.sectionHeader}>WHEN TO NOTIFY?</Text>
        <View style={s.card}>
          {renderItem('Send reminder 1 hour before', 'oneHourBefore')}
          <View style={s.divider} />
          {renderItem('Send reminder 24 hours before', 'oneDayBefore')}
          <View style={s.divider} />
          {renderItem('Send reminder 1 week before', 'sevenDaysBefore')}
          <View style={s.divider} />
          {renderItem('Send morning of event', 'morningOfEvent')}
        </View>
      </View>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F5F5F7' },
  container: { padding: 20 },
  sectionHeader: { color: '#6E6E73', fontSize: 12, fontWeight: '700', marginBottom: 10, marginLeft: 4, letterSpacing: 1.2 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(0, 0, 0, 0.06)', overflow: 'hidden' },
  item: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  itemTitle: { color: '#111216', fontSize: 15.5, fontWeight: '600' },
  divider: { height: 1, backgroundColor: 'rgba(0, 0, 0, 0.06)', marginLeft: 16 }
});
