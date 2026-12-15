import React, { useContext, useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, Switch, Alert, Platform } from 'react-native';
import { AuthContext } from '../../../context/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as notifService from '../../../services/notificationService';
import * as dataService from '../../../services/personalDataService';
import { C } from '../../../constants/theme';
import { 
  User, ShieldCheck, Users, Calendar, Database, Languages, 
  HelpCircle, Info, ChevronRight, BookMarked, CreditCard, Gem, Clock
} from 'lucide-react-native';
import { CURRENT_VERSION } from '../../../services/updateService';
import AppUpdatesCard from '../../../components/AppUpdatesCard';
import SecurityFooter from '../../../components/SecurityFooter';
import ParticleBackground from '../../../components/ParticleBackground';
import BrandLogo from '../../../components/BrandLogo';

const SectionTitle = ({ title }) => (
  <Text style={s.sectionTitle}>{title}</Text>
);

const SettingRow = ({ icon: Icon, title, desc, onPress }) => (
  <TouchableOpacity style={s.row} onPress={onPress} activeOpacity={0.7}>
    <View style={s.iconWrap}>
      <Icon size={20} color={C.white} />
    </View>
    <View style={s.rowContent}>
      <Text style={s.rowTitle}>{title}</Text>
      {desc ? <Text style={s.rowDesc}>{desc}</Text> : null}
    </View>
    <ChevronRight size={18} color={C.textMuted} />
  </TouchableOpacity>
);

const SettingToggle = ({ title, desc, value, onValueChange }) => (
  <View style={s.row}>
    <View style={s.rowContent}>
      <Text style={s.rowTitle}>{title}</Text>
      {desc ? <Text style={s.rowDesc}>{desc}</Text> : null}
    </View>
    <Switch 
      value={value} 
      onValueChange={onValueChange} 
      trackColor={{ false: '#333', true: C.gold }}
      thumbColor={C.white}
    />
  </View>
);

const REMINDER_TIMINGS = [
  { key: '1h', label: '1 Hour' },
  { key: '24h', label: '24 Hours' },
  { key: '1w', label: '1 Week' },
];

const ReminderSettingRow = ({ title, desc, value, onValueChange, timing = '24h', onTimingChange }) => (
  <View>
    <View style={s.row}>
      <View style={s.rowContent}>
        <Text style={s.rowTitle}>{title}</Text>
        {desc ? <Text style={s.rowDesc}>{desc}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: '#333', true: C.gold }}
        thumbColor={C.white}
      />
    </View>
    {value && (
      <View style={s.timingRow}>
        <Clock size={12} color={C.gold} style={{ marginRight: 4 }} />
        {REMINDER_TIMINGS.map((opt) => {
          const active = timing === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              style={[s.timingChip, active && s.timingChipActive]}
              onPress={() => onTimingChange(opt.key)}
              activeOpacity={0.75}
            >
              <Text style={[s.timingChipText, active && s.timingChipTextActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    )}
  </View>
);

const Divider = ({ full = false }) => <View style={[s.divider, full && { marginLeft: 16 }]} />;

export default function SettingsScreen({ navigation }) {
  const { user } = useContext(AuthContext);
  const hasKhata = user?.has_khata;

  const [toggles, setToggles] = useState({
    taskReminders: true,
    taskRemindersTiming: '1h',
    bdayReminders: true,
    bdayRemindersTiming: '24h',
    expenseReminders: false,
    expenseRemindersTiming: '24h',
    khataReminders: true,
    khataRemindersTiming: '1w',
  });

  useEffect(() => {
    if (user?.user_id) {
      AsyncStorage.getItem(`tushu_${user.user_id}_notif_settings`).then(saved => {
        if (saved) setToggles(prev => ({ ...prev, ...JSON.parse(saved) }));
      }).catch(() => {});
    }
  }, [user?.user_id]);

  const persistNotifSettings = async (newToggles) => {
    setToggles(newToggles);
    if (user?.user_id) {
      await AsyncStorage.setItem(`tushu_${user.user_id}_notif_settings`, JSON.stringify(newToggles));
      if (Platform.OS !== 'web') {
        notifService.initializeNotifications(user.user_id, dataService);
      }
    }
  };

  const handleToggle = (key) => {
    persistNotifSettings({ ...toggles, [key]: !toggles[key] });
  };

  const handleTimingChange = (key, timing) => {
    persistNotifSettings({ ...toggles, [`${key}Timing`]: timing });
  };

  const navTo = (route) => navigation.navigate(route);

  return (
    <SafeAreaView style={s.safe}>
      <ParticleBackground />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        {/* 1. ACCOUNT */}
        <SectionTitle title="ACCOUNT" />
        <View style={s.card}>
          <SettingRow icon={User} title="Personal Information" desc="View your account details" onPress={() => navTo('PersonalInfo')} />
          <Divider />
          <SettingRow icon={User} title="My Profile" desc="View and manage your profile" onPress={() => navTo('MyProfileSettings')} />
        </View>

        {/* 2. MEMBERSHIP & BILLING */}
        <SectionTitle title="MEMBERSHIP & BILLING" />
        <View style={s.card}>
          <SettingRow
            icon={Gem}
            title={user?.is_premium ? '👑 Lifetime VIP Active' : 'Upgrade to Lifetime VIP (₹5)'}
            desc={user?.is_premium ? 'Lifetime access unlocked across all updates' : 'One-time payment for lifetime access to all 21+ tools'}
            onPress={() => navTo('PremiumUpgrade')}
          />
          <Divider />
          <SettingRow
            icon={CreditCard}
            title="Invoices & 7-Day Refund Request"
            desc="View payment receipts, live refund status & support replies"
            onPress={() => navTo('InvoiceRefund')}
          />
        </View>

        {/* 3. NOTIFICATIONS & REMINDERS (3-way timing: 1 Hour, 24 Hours, 1 Week) */}
        <SectionTitle title="NOTIFICATIONS & REMINDERS" />
        <View style={s.card}>
          <ReminderSettingRow
            title="Task Reminders"
            desc="Get reminded before daily tasks"
            value={toggles.taskReminders}
            onValueChange={() => handleToggle('taskReminders')}
            timing={toggles.taskRemindersTiming}
            onTimingChange={(t) => handleTimingChange('taskReminders', t)}
          />
          <Divider full />
          <ReminderSettingRow
            title="Birthday Reminders"
            desc="Get reminded before birthdays"
            value={toggles.bdayReminders}
            onValueChange={() => handleToggle('bdayReminders')}
            timing={toggles.bdayRemindersTiming}
            onTimingChange={(t) => handleTimingChange('bdayReminders', t)}
          />
          <Divider full />
          <ReminderSettingRow
            title={hasKhata ? 'Expense & Khata Reminders' : 'Expense Reminders'}
            desc={hasKhata ? 'Reminders for pending bills & Khata dues' : 'Reminders for pending bills'}
            value={hasKhata ? (toggles.expenseReminders || toggles.khataReminders) : toggles.expenseReminders}
            onValueChange={() => {
              const nextVal = !(hasKhata ? (toggles.expenseReminders || toggles.khataReminders) : toggles.expenseReminders);
              persistNotifSettings({
                ...toggles,
                expenseReminders: nextVal,
                ...(hasKhata ? { khataReminders: nextVal } : {}),
              });
            }}
            timing={toggles.expenseRemindersTiming}
            onTimingChange={(t) => {
              persistNotifSettings({
                ...toggles,
                expenseRemindersTiming: t,
                ...(hasKhata ? { khataRemindersTiming: t } : {}),
              });
            }}
          />
          <Divider full />
          <SettingRow icon={Users} title="Family Notifications" desc="Preferences for shared events" onPress={() => navTo('FamilyNotifications')} />
          <Divider />
          <SettingRow icon={Calendar} title="Event Reminders" desc="Family gatherings & dates" onPress={() => navTo('EventReminders')} />
        </View>

        {/* 4. PREFERENCES & DATA */}
        <SectionTitle title="PREFERENCES & DATA" />
        <View style={s.card}>
          {hasKhata && (
            <>
              <SettingRow icon={BookMarked} title="Expense Categories" desc="Manage your ledger categories" onPress={() => navTo('ExpenseCategories')} />
              <Divider />
            </>
          )}
          <SettingRow icon={Languages} title="App Language" desc="English" onPress={() => navTo('AppLanguage')} />
          <Divider />
          <SettingRow icon={Database} title="Recycle Bin" desc="Recover deleted files before permanent deletion" onPress={() => navTo('RecycleBin')} />
        </View>

        {/* 5. HELP & APP UPDATES */}
        <SectionTitle title="HELP & APP UPDATES" />
        <View style={[s.card, { marginBottom: 14 }]}>
          <SettingRow icon={HelpCircle} title="Help Center" desc="Guides and FAQ" onPress={() => navTo('HelpCenter')} />
          <Divider />
          <SettingRow icon={User} title="Contact Admin" desc="Reach out to your family admin" onPress={() => navTo('ContactAdmin')} />
        </View>
        <AppUpdatesCard style={{ marginBottom: 4 }} />

        {/* 6. PRIVACY, LEGAL & ABOUT */}
        <SectionTitle title="PRIVACY, LEGAL & ABOUT" />
        <View style={s.card}>
          <SettingRow icon={ShieldCheck} title="Account Privacy" desc="Control your data visibility" onPress={() => navTo('AccountPrivacy')} />
          <Divider />
          <SettingRow icon={ShieldCheck} title="Privacy Policy" onPress={() => navTo('PrivacyPolicy')} />
          <Divider />
          <SettingRow icon={Info} title="Terms of Service" onPress={() => navTo('TermsOfService')} />
          <Divider />
          <View style={s.aboutRow}>
            <BrandLogo size={44} />
            <View style={{ marginLeft: 16 }}>
              <Text style={s.aboutTitle}>ChronaBook</Text>
              <Text style={s.aboutDesc}>Your Time. Your Ledger. Your Life.</Text>
              <Text style={s.aboutPowered}>CodeByTushu • v{CURRENT_VERSION}</Text>
            </View>
          </View>
        </View>

        <SecurityFooter style={{ marginTop: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#06080D' },
  scroll: { padding: 16, paddingBottom: 40 },
  sectionTitle: { fontSize: 11, fontWeight: '600', color: '#636366', letterSpacing: 0.6, textTransform: 'uppercase', marginLeft: 8, marginBottom: 8, marginTop: 24 },
  card: { 
    backgroundColor: 'rgba(17, 21, 30, 0.85)', 
    borderRadius: 18, 
    borderWidth: 1, 
    borderColor: 'rgba(255, 255, 255, 0.08)', 
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 16,
    elevation: 2,
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(20px) saturate(180%)',
      WebkitBackdropFilter: 'blur(20px) saturate(180%)',
    } : {}),
  },
  row: { flexDirection: 'row', alignItems: 'center', padding: 16, minHeight: 44 },
  iconWrap: { width: 36, height: 36, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.06)', justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  rowContent: { flex: 1, paddingRight: 16 },
  rowTitle: { fontSize: 15, fontWeight: '600', color: C.white, marginBottom: 2 },
  rowDesc: { fontSize: 12.5, color: '#636366', fontWeight: '400' },
  divider: { height: 1, backgroundColor: 'rgba(255, 255, 255, 0.06)', marginLeft: 66 },
  aboutRow: { flexDirection: 'row', alignItems: 'center', padding: 20 },
  aboutTitle: { fontSize: 16.5, fontWeight: '700', color: C.gold, marginBottom: 4 },
  aboutDesc: { fontSize: 13.5, color: C.textSecondary, fontWeight: '500', marginBottom: 2 },
  aboutPowered: { fontSize: 11, color: '#636366' },
  timingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 14,
    paddingTop: 2,
  },
  timingChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  timingChipActive: {
    backgroundColor: 'rgba(240, 165, 0, 0.16)',
    borderColor: C.gold,
  },
  timingChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9CA3AF',
  },
  timingChipTextActive: {
    color: C.gold,
    fontWeight: '700',
  },
  adminBanner: { backgroundColor: 'rgba(240, 165, 0, 0.12)', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(240, 165, 0, 0.3)', alignItems: 'center', marginTop: 40, marginBottom: 10 },
  adminBannerText: { color: C.gold, fontSize: 12, fontWeight: '700', letterSpacing: 1.5 }
});



