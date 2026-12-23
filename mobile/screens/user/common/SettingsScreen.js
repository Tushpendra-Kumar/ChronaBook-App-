import React, { useContext, useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, Switch, Alert, Platform, Linking } from 'react-native';
import { AuthContext } from '../../../context/AuthContext';
import { useTheme, useThemeVersion } from '../../../context/ThemeContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as notifService from '../../../services/notificationService';
import * as dataService from '../../../services/personalDataService';
import { C } from '../../../constants/theme';
import { 
  User, ShieldCheck, Users, Calendar, Database, Languages, 
  HelpCircle, Info, ChevronRight, BookMarked, CreditCard, Gem, Clock, FileText
} from 'lucide-react-native';
import { CURRENT_VERSION } from '../../../services/updateService';
import AppUpdatesCard from '../../../components/AppUpdatesCard';
import SecurityFooter from '../../../components/SecurityFooter';
import ParticleBackground from '../../../components/ParticleBackground';
import BrandLogo from '../../../components/BrandLogo';

const SectionTitle = ({ title, isDark }) => {
  const { textScale = 1 } = useTheme();
  return (
    <Text style={[s.sectionTitle, isDark && { color: '#A1A1AA' }, { fontSize: Math.round(11 * textScale * 2) / 2 }]}>{title}</Text>
  );
};

const SettingRow = ({ icon: Icon, title, desc, onPress, isDark }) => {
  const { colors, textScale = 1, densityPad = 14, prefs } = useTheme();
  const isColoredAccent = (prefs?.accent || 'Monochrome') !== 'Monochrome';
  const accent = colors?.accent || (isDark ? '#FFFFFF' : '#111216');
  return (
    <TouchableOpacity style={[s.row, { paddingVertical: densityPad + 1 }]} onPress={onPress} activeOpacity={0.7}>
      <View style={[s.iconWrap, isDark && { backgroundColor: '#1F1F26' }, isColoredAccent && { backgroundColor: accent + '1A' }]}>
        <Icon size={20} color={isColoredAccent ? accent : (isDark ? '#FFFFFF' : '#111216')} />
      </View>
      <View style={s.rowContent}>
        <Text style={[s.rowTitle, isDark && { color: '#FFFFFF' }, { fontSize: Math.round(15 * textScale * 2) / 2 }]}>{title}</Text>
        {desc ? <Text style={[s.rowDesc, isDark && { color: '#A1A1AA' }, { fontSize: Math.round(12.5 * textScale * 2) / 2 }]}>{desc}</Text> : null}
      </View>
      <ChevronRight size={18} color={isDark ? '#71717A' : '#9CA3AF'} />
    </TouchableOpacity>
  );
};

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

const AUTO_REMINDER_TIMINGS = ['1w', '24h', '1h'];

const ReminderSettingRow = ({ title, desc, value, onValueChange, isDark }) => {
  const { colors, textScale = 1, densityPad = 14, prefs } = useTheme();
  const isColoredAccent = (prefs?.accent || 'Monochrome') !== 'Monochrome';
  const accent = colors?.accent || (isDark ? '#FFFFFF' : '#111216');
  return (
    <View style={[s.row, { paddingVertical: densityPad + 1 }]}>
      <View style={s.rowContent}>
        <Text style={[s.rowTitle, isDark && { color: '#FFFFFF' }, { fontSize: Math.round(15 * textScale * 2) / 2 }]}>{title}</Text>
        {desc ? <Text style={[s.rowDesc, isDark && { color: '#A1A1AA' }, { fontSize: Math.round(12.5 * textScale * 2) / 2 }]}>{desc}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: isDark ? '#3F3F46' : '#D1D5DB', true: accent }}
        thumbColor={isDark && value && !isColoredAccent ? '#111216' : '#FFFFFF'}
      />
    </View>
  );
};

const Divider = ({ full = false, isDark = false }) => <View style={[s.divider, full && { marginLeft: 16 }, isDark && { backgroundColor: '#27272A' }]} />;

export default function SettingsScreen({ navigation }) {
  useThemeVersion();
  const { isDark } = useTheme();
  const { user } = useContext(AuthContext);
  const hasKhata = user?.has_khata;

  const [toggles, setToggles] = useState({
    taskReminders: true,
    bdayReminders: true,
    expenseReminders: false,
    khataReminders: true,
    reminderTimings: AUTO_REMINDER_TIMINGS,
  });

  useEffect(() => {
    if (user?.user_id) {
      AsyncStorage.getItem(`tushu_${user.user_id}_notif_settings`).then(saved => {
        if (saved) setToggles(prev => ({ ...prev, ...JSON.parse(saved), reminderTimings: AUTO_REMINDER_TIMINGS }));
      }).catch(() => {});
    }
  }, [user?.user_id]);

  const persistNotifSettings = async (newToggles) => {
    const payload = { ...newToggles, reminderTimings: AUTO_REMINDER_TIMINGS };
    setToggles(payload);
    if (user?.user_id) {
      await AsyncStorage.setItem(`tushu_${user.user_id}_notif_settings`, JSON.stringify(payload));
      if (Platform.OS !== 'web') {
        notifService.initializeNotifications(user.user_id, dataService);
      }
    }
  };

  const handleToggle = (key) => {
    persistNotifSettings({ ...toggles, [key]: !toggles[key] });
  };

  const navTo = (route) => navigation.navigate(route);

  return (
    <SafeAreaView style={[s.safe, isDark && { backgroundColor: '#09090B' }]}>
      <ParticleBackground />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        {/* 1. ACCOUNT */}
        <SectionTitle title="ACCOUNT" isDark={isDark} />
        <View style={[s.card, isDark && { backgroundColor: '#141418', borderColor: '#27272A' }]}>
          <SettingRow isDark={isDark} icon={User} title="My Profile" desc="View and manage your account & profile details" onPress={() => navTo('MyProfileSettings')} />
        </View>

        {/* 2. MEMBERSHIP & BILLING */}
        <SectionTitle title="MEMBERSHIP & BILLING" isDark={isDark} />
        <View style={[s.card, isDark && { backgroundColor: '#141418', borderColor: '#27272A' }]}>
          <SettingRow
            isDark={isDark}
            icon={Gem}
            title={user?.is_premium ? '👑 ChronaBook Pro Active' : 'Upgrade to ChronaBook Pro'}
            desc={user?.is_premium ? 'All 21+ tools & Pro logo unlocked' : 'Plans from ₹49/mo or redeem a Lifetime coupon'}
            onPress={() => navTo('PremiumUpgrade')}
          />
          <Divider isDark={isDark} />
          <SettingRow
            isDark={isDark}
            icon={CreditCard}
            title="Invoices & 7-Day Refund Request"
            desc="View payment receipts, live refund status & support replies"
            onPress={() => navTo('InvoiceRefund')}
          />
        </View>

        {/* 3. NOTIFICATIONS & REMINDERS (ON/OFF automatically schedules 1w, 24h, 1h) */}
        <SectionTitle title="NOTIFICATIONS & REMINDERS" isDark={isDark} />
        <View style={[s.card, isDark && { backgroundColor: '#141418', borderColor: '#27272A' }]}>
          <ReminderSettingRow
            isDark={isDark}
            title="Task Reminders"
            desc="Auto-notifies 1 week, 24 hours & 1 hour before"
            value={toggles.taskReminders}
            onValueChange={() => handleToggle('taskReminders')}
          />
          <Divider full isDark={isDark} />
          <ReminderSettingRow
            isDark={isDark}
            title="Birthday Reminders"
            desc="Auto-notifies 1 week, 24 hours & 1 hour before"
            value={toggles.bdayReminders}
            onValueChange={() => handleToggle('bdayReminders')}
          />
          <Divider full isDark={isDark} />
          <ReminderSettingRow
            isDark={isDark}
            title={hasKhata ? 'Expense & Khata Reminders' : 'Expense Reminders'}
            desc={hasKhata ? 'Auto-notifies 1 week, 24h & 1h before dues' : 'Auto-notifies 1 week, 24h & 1h before bills'}
            value={hasKhata ? (toggles.expenseReminders || toggles.khataReminders) : toggles.expenseReminders}
            onValueChange={() => {
              const nextVal = !(hasKhata ? (toggles.expenseReminders || toggles.khataReminders) : toggles.expenseReminders);
              persistNotifSettings({
                ...toggles,
                expenseReminders: nextVal,
                ...(hasKhata ? { khataReminders: nextVal } : {}),
              });
            }}
          />
          <Divider full isDark={isDark} />
          <SettingRow isDark={isDark} icon={Users} title="Family Notifications" desc="Preferences for shared events" onPress={() => navTo('FamilyNotifications')} />
          <Divider isDark={isDark} />
          <SettingRow isDark={isDark} icon={Calendar} title="Event Reminders" desc="Family gatherings & dates" onPress={() => navTo('EventReminders')} />
        </View>

        {/* 4. PREFERENCES & DATA */}
        <SectionTitle title="PREFERENCES & DATA" isDark={isDark} />
        <View style={[s.card, isDark && { backgroundColor: '#141418', borderColor: '#27272A' }]}>
          {hasKhata && (
            <>
              <SettingRow isDark={isDark} icon={BookMarked} title="Expense Categories" desc="Manage your ledger categories" onPress={() => navTo('ExpenseCategories')} />
              <Divider isDark={isDark} />
            </>
          )}
          <SettingRow isDark={isDark} icon={Languages} title="App Language" desc="English" onPress={() => navTo('AppLanguage')} />
          <Divider isDark={isDark} />
          <SettingRow isDark={isDark} icon={Database} title="Recycle Bin" desc="Recover deleted files before permanent deletion" onPress={() => navTo('RecycleBin')} />
        </View>

        {/* 5. HELP & APP UPDATES */}
        <SectionTitle title="HELP & APP UPDATES" isDark={isDark} />
        <View style={[s.card, { marginBottom: 14 }, isDark && { backgroundColor: '#141418', borderColor: '#27272A' }]}>
          <SettingRow isDark={isDark} icon={HelpCircle} title="Help Center" desc="Guides and FAQ" onPress={() => navTo('HelpCenter')} />
          <Divider isDark={isDark} />
          <SettingRow
            isDark={isDark}
            icon={FileText}
            title="Official Guide & Documentary (PDF)"
            desc="Why ChronaBook, complete manual & FAQ"
            onPress={() => Linking.openURL('https://chronabook-app-vercel-web.vercel.app/ChronaBook_Official_Documentary.pdf').catch(() => {})}
          />
          <Divider isDark={isDark} />
          <SettingRow isDark={isDark} icon={User} title="Contact Admin" desc="Reach out to your family admin" onPress={() => navTo('ContactAdmin')} />
        </View>
        <AppUpdatesCard style={{ marginBottom: 4 }} />

        {/* 6. PRIVACY, LEGAL & ABOUT */}
        <SectionTitle title="PRIVACY, LEGAL & ABOUT" isDark={isDark} />
        <View style={[s.card, isDark && { backgroundColor: '#141418', borderColor: '#27272A' }]}>
          <SettingRow isDark={isDark} icon={ShieldCheck} title="Account Privacy" desc="Control your data visibility" onPress={() => navTo('AccountPrivacy')} />
          <Divider isDark={isDark} />
          <SettingRow isDark={isDark} icon={ShieldCheck} title="Privacy Policy" onPress={() => navTo('PrivacyPolicy')} />
          <Divider isDark={isDark} />
          <SettingRow isDark={isDark} icon={Info} title="Terms of Service" onPress={() => navTo('TermsOfService')} />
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
  safe: { flex: 1, backgroundColor: '#F5F5F7' },
  scroll: { padding: 16, paddingBottom: 40 },
  sectionTitle: { fontSize: 11, fontWeight: '700', color: '#6E6E73', letterSpacing: 0.8, textTransform: 'uppercase', marginLeft: 8, marginBottom: 8, marginTop: 22 },
  card: { 
    backgroundColor: '#FFFFFF', 
    borderRadius: 18, 
    borderWidth: 1, 
    borderColor: 'rgba(0, 0, 0, 0.06)', 
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  row: { flexDirection: 'row', alignItems: 'center', padding: 16, minHeight: 44 },
  iconWrap: { width: 36, height: 36, borderRadius: 11, backgroundColor: '#F2F2F7', justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  rowContent: { flex: 1, paddingRight: 16 },
  rowTitle: { fontSize: 15, fontWeight: '600', color: '#111216', marginBottom: 2 },
  rowDesc: { fontSize: 12.5, color: '#6E6E73', fontWeight: '400' },
  divider: { height: 1, backgroundColor: 'rgba(0, 0, 0, 0.06)', marginLeft: 66 },
  aboutRow: { flexDirection: 'row', alignItems: 'center', padding: 20 },
  aboutTitle: { fontSize: 16.5, fontWeight: '800', color: '#111216', marginBottom: 4 },
  aboutDesc: { fontSize: 13.5, color: '#4B5563', fontWeight: '500', marginBottom: 2 },
  aboutPowered: { fontSize: 11, color: '#6E6E73' },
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
    backgroundColor: '#F2F2F7',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.08)',
  },
  timingChipActive: {
    backgroundColor: '#111216',
    borderColor: '#111216',
  },
  timingChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4B5563',
  },
  timingChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  adminBanner: { backgroundColor: 'rgba(240, 165, 0, 0.12)', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(240, 165, 0, 0.3)', alignItems: 'center', marginTop: 40, marginBottom: 10 },
  adminBannerText: { color: C.gold, fontSize: 12, fontWeight: '700', letterSpacing: 1.5 }
});



