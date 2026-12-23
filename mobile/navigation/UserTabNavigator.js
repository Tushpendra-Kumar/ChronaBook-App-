import React, { useContext, useEffect } from 'react';
import { useTheme, useThemeVersion } from '../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import * as notifService from '../services/notificationService';
import * as dataService from '../services/personalDataService';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { AuthContext } from '../context/AuthContext';
import { C } from '../constants/theme';
import { Home, Users, UserRound, Gem } from 'lucide-react-native';

import AppHeader from '../components/AppHeader';

// ─── Home Screen ────────────────────────────────────────────────────────────
import PublicHomeScreen from '../screens/user/PublicHomeScreen';

// ─── Common Screens ──────────────────────────────────────────────────────────
import PrivateWalletDashboardScreen from '../screens/user/common/PrivateWalletDashboardScreen';
import WalletCategoryScreen from '../screens/user/common/WalletCategoryScreen';
import WalletAddEditScreen from '../screens/user/common/WalletAddEditScreen';
import WalletRecycleBinScreen from '../screens/user/common/WalletRecycleBinScreen';
import AppLockSettingsScreen from '../screens/user/common/AppLockSettingsScreen';
import AdvancedBackupSyncScreen from '../screens/user/common/AdvancedBackupSyncScreen';
import ExtraStorageScreen from '../screens/user/common/ExtraStorageScreen';
import AdvancedRemindersScreen from '../screens/user/common/AdvancedRemindersScreen';
import AdvancedCalendarScreen from '../screens/user/common/AdvancedCalendarScreen';
import AdvancedSearchScreen from '../screens/user/common/AdvancedSearchScreen';
import AdvancedHomeDashboardScreen from '../screens/user/common/AdvancedHomeDashboardScreen';
import AdvancedAnalyticsScreen from '../screens/user/common/AdvancedAnalyticsScreen';
import SmartInsightsScreen from '../screens/user/common/SmartInsightsScreen';
import ExportReportsScreen from '../screens/user/common/ExportReportsScreen';
import AdvancedWebsiteManagerScreen from '../screens/user/common/AdvancedWebsiteManagerScreen';
import MyMusicAdvancedScreen from '../screens/user/common/MyMusicAdvancedScreen';
import AdvancedDataManagementScreen from '../screens/user/common/AdvancedDataManagementScreen';
import PremiumPersonalizationScreen from '../screens/user/common/PremiumPersonalizationScreen';
import PremiumUpgradeScreen from '../screens/user/common/PremiumUpgradeScreen';

import TaskManagerScreen from '../screens/user/common/TaskManagerScreen';
import QuickNotesScreen from '../screens/user/common/QuickNotesScreen';
import ProfileScreen from '../screens/user/common/ProfileScreen';
import FamilyScreen from '../screens/user/common/FamilyScreen';
import ComingSoonScreen from '../screens/user/common/ComingSoonScreen';
import FamilyEventsScreen from '../screens/user/common/FamilyEventsScreen';
import FamilyNoticeBoardScreen from '../screens/user/common/FamilyNoticeBoardScreen';
import BirthdayReminderScreen from '../screens/user/common/BirthdayReminderScreen';
import MediaVaultScreen from '../screens/user/common/MediaVaultScreen';
import ImportantDocumentsScreen from '../screens/user/common/ImportantDocumentsScreen';
import SettingsScreen from '../screens/user/common/SettingsScreen';
import WebsiteLinksScreen from '../screens/user/common/WebsiteLinksScreen';
import MyMusicScreen from '../screens/user/common/MyMusicScreen';
import PasswordVaultScreen from '../screens/user/common/PasswordVaultScreen';
import MoviesSeriesScreen from '../screens/user/common/MoviesSeriesScreen';

// ─── Gents Screens ───────────────────────────────────────────────────────────
import ExpenseTrackerScreen from '../screens/user/gents/ExpenseTrackerScreen';
import WorkTasksScreen from '../screens/user/gents/WorkTasksScreen';
import VehicleManagerScreen from '../screens/user/gents/VehicleManagerScreen';
import BillsPaymentsScreen from '../screens/user/gents/BillsPaymentsScreen';
import EMIReminderScreen from '../screens/user/gents/EMIReminderScreen';
import GoalsSavingsScreen from '../screens/user/gents/GoalsSavingsScreen';

// ─── Ladies Screens ──────────────────────────────────────────────────────────
import ShoppingListScreen from '../screens/user/ladies/ShoppingListScreen';
import MonthlyBudgetScreen from '../screens/user/ladies/MonthlyBudgetScreen';
import RecipesScreen from '../screens/user/ladies/RecipesScreen';
import MedicineReminderScreen from '../screens/user/ladies/MedicineReminderScreen';
import SelfCareGoalsScreen from '../screens/user/ladies/SelfCareGoalsScreen';

// ─── Khata Screens ───────────────────────────────────────────────────────────
import KhataScreen from '../screens/user/khata/KhataScreen';
import KhataContactScreen from '../screens/user/khata/KhataContactScreen';
import SharedKhataDetailScreen from '../screens/user/khata/SharedKhataDetailScreen';

// ─── Settings Screens ────────────────────────────────────────────────────────
import PersonalInfoScreen from '../screens/user/settings/PersonalInfoScreen';
import AccountPrivacyScreen from '../screens/user/settings/AccountPrivacyScreen';
import ExpenseCategoriesScreen from '../screens/user/settings/ExpenseCategoriesScreen';
import FamilyNotificationsScreen from '../screens/user/settings/FamilyNotificationsScreen';
import EventRemindersScreen from '../screens/user/settings/EventRemindersScreen';
import RecycleBinScreen from '../screens/user/settings/RecycleBinScreen';
import AppLanguageScreen from '../screens/user/settings/AppLanguageScreen';
import HelpCenterScreen from '../screens/user/settings/HelpCenterScreen';
import ContactAdminScreen from '../screens/user/settings/ContactAdminScreen';
import TermsOfServiceScreen from '../screens/user/settings/TermsOfServiceScreen';
import PrivacyPolicyScreen from '../screens/user/settings/PrivacyPolicyScreen';
import InvoiceRefundScreen from '../screens/user/common/InvoiceRefundScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const stackOpts = {
  header: ({ navigation, route, options, back }) => {
    const title = options.title !== undefined ? options.title : route.name;
    const isMain = !back;
    return <AppHeader navigation={navigation} title={title} isMain={isMain} back={back} />;
  },
  contentStyle: { backgroundColor: '#F5F5F7' },
};

// ─── HOME STACK ──────────────────────────────────────────────────────────────
function HomeStack() {
  return (
    <Stack.Navigator screenOptions={stackOpts}>
      {/* Main Home */}
      <Stack.Screen name="HomeMain" component={PublicHomeScreen} options={{ title: 'Home' }} />


      {/* ── Shared / Common ── */}
      <Stack.Screen name="TaskManager" component={TaskManagerScreen} options={{ title: 'Daily Planner' }} />
      <Stack.Screen name="QuickNotes" component={QuickNotesScreen} options={{ title: 'Quick Notes' }} />
      <Stack.Screen name="MediaVault" component={MediaVaultScreen} options={{ title: 'Media Vault' }} />
      <Stack.Screen name="ImportantDocuments" component={ImportantDocumentsScreen} options={{ title: 'Important Documents' }} />
      <Stack.Screen name="BirthdayReminder" component={BirthdayReminderScreen} options={{ title: 'Birthdays' }} />
      <Stack.Screen name="FamilyEvents" component={FamilyEventsScreen} options={{ title: 'Family Events' }} />
      <Stack.Screen name="FamilyNoticeBoard" component={FamilyNoticeBoardScreen} options={{ title: 'Notice Board' }} />

                  
      <Stack.Screen name="WebsiteLinks" component={WebsiteLinksScreen} options={{ title: 'Website Links' }} />
      <Stack.Screen name="MyMusic" component={MyMusicScreen} options={{ title: 'My Music' }} />
      <Stack.Screen name="PasswordVault" component={PasswordVaultScreen} options={{ title: 'Password Vault' }} />
      <Stack.Screen name="MoviesSeries" component={MoviesSeriesScreen} options={{ headerShown: false }} />

      {/* ── Ladies Modules ── */}
      <Stack.Screen name="ShoppingList" component={ShoppingListScreen} options={{ title: 'Shopping List' }} />
      <Stack.Screen name="MonthlyBudget" component={MonthlyBudgetScreen} options={{ title: 'Monthly Budget' }} />
      <Stack.Screen name="Recipes" component={RecipesScreen} options={{ title: 'Recipes' }} />
      <Stack.Screen name="MedicineReminder" component={MedicineReminderScreen} options={{ title: 'Medicines & Appt.' }} />
      <Stack.Screen name="SelfCareGoals" component={SelfCareGoalsScreen} options={{ title: 'Self-Care Goals' }} />

      {/* ── Gents Modules ── */}
      <Stack.Screen name="ExpenseTracker" component={ExpenseTrackerScreen} options={{ title: 'Expense Tracker' }} />
      <Stack.Screen name="WorkTasks" component={WorkTasksScreen} options={{ title: 'Work Tasks' }} />
      <Stack.Screen name="VehicleManager" component={VehicleManagerScreen} options={{ title: 'Vehicle Manager' }} />
      <Stack.Screen name="BillsPayments" component={BillsPaymentsScreen} options={{ title: 'Bills & Payments' }} />
      <Stack.Screen name="EMIReminder" component={EMIReminderScreen} options={{ title: 'EMI Reminder' }} />
      <Stack.Screen name="GoalsSavings" component={GoalsSavingsScreen} options={{ title: 'Goals & Savings' }} />

      {/* ── Khata ── */}
      <Stack.Screen name="KhataBook" component={KhataScreen} options={{ title: 'Khata Book' }} />
      <Stack.Screen name="KhataContact" component={KhataContactScreen} options={{ title: 'Ledger' }} />
      <Stack.Screen name="SharedKhataDetail" component={SharedKhataDetailScreen} options={{ title: 'Shared Khata' }} />

      {/* ── Utility ── */}
      <Stack.Screen name="ComingSoon" component={ComingSoonScreen} options={({ route }) => ({ title: route.params?.title || 'Coming Soon' })} />
                  

      {/* ── Settings (navigated from AppHeader) ── */}
      <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
      <Stack.Screen name="MyProfileSettings" component={ProfileScreen} options={{ title: 'My Profile' }} />
      <Stack.Screen name="PersonalInfo" component={PersonalInfoScreen} options={{ title: 'Personal Information' }} />
      <Stack.Screen name="AccountPrivacy" component={AccountPrivacyScreen} options={{ title: 'Account Privacy' }} />
      <Stack.Screen name="ExpenseCategories" component={ExpenseCategoriesScreen} options={{ title: 'Expense Categories' }} />
      <Stack.Screen name="FamilyNotifications" component={FamilyNotificationsScreen} options={{ title: 'Family Notifications' }} />
      <Stack.Screen name="EventReminders" component={EventRemindersScreen} options={{ title: 'Event Reminders' }} />
      <Stack.Screen name="RecycleBin" component={RecycleBinScreen} options={{ title: 'Recycle Bin' }} />
      <Stack.Screen name="AppLanguage" component={AppLanguageScreen} options={{ title: 'App Language' }} />
      <Stack.Screen name="HelpCenter" component={HelpCenterScreen} options={{ title: 'Help Center' }} />
      <Stack.Screen name="ContactAdmin" component={ContactAdminScreen} options={{ title: 'Contact Admin' }} />
      <Stack.Screen name="TermsOfService" component={TermsOfServiceScreen} options={{ title: 'Terms of Service' }} />
      <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} options={{ title: 'Privacy Policy' }} />
      <Stack.Screen name="PremiumUpgrade" component={PremiumUpgradeScreen} options={{ headerShown: false }} />
      <Stack.Screen name="InvoiceRefund" component={InvoiceRefundScreen} options={{ title: 'Invoices & Refunds' }} />
    </Stack.Navigator>
  );
}

// ─── FAMILY STACK ─────────────────────────────────────────────────────────────
function FamilyStack() {
  return (
    <Stack.Navigator screenOptions={stackOpts}>
      <Stack.Screen name="FamilyMain" component={FamilyScreen} options={{ title: 'Premium' }} />

      <Stack.Screen name="BirthdayReminder" component={BirthdayReminderScreen} options={{ title: 'Birthdays' }} />
      <Stack.Screen name="FamilyEvents" component={FamilyEventsScreen} options={{ title: 'Family Events' }} />
      <Stack.Screen name="FamilyNoticeBoard" component={FamilyNoticeBoardScreen} options={{ title: 'Notice Board' }} />
      
      <Stack.Screen name="PrivateWalletDashboard" component={PrivateWalletDashboardScreen} options={{ headerShown: false }} />
      <Stack.Screen name="WalletCategory" component={WalletCategoryScreen} options={({ route }) => ({ title: route.params?.title || 'Category' })} />
      <Stack.Screen name="WalletAddEdit" component={WalletAddEditScreen} options={{ headerShown: false }} />
      <Stack.Screen name="WalletRecycleBin" component={WalletRecycleBinScreen} options={{ headerShown: false }} />
      <Stack.Screen name="AppLockSettings" component={AppLockSettingsScreen} options={{ headerShown: false }} />
      <Stack.Screen name="AdvancedBackupSync" component={AdvancedBackupSyncScreen} options={{ headerShown: false }} />
      <Stack.Screen name="ExtraStorage" component={ExtraStorageScreen} options={{ headerShown: false }} />
      <Stack.Screen name="AdvancedReminders" component={AdvancedRemindersScreen} options={{ headerShown: false }} />
      <Stack.Screen name="AdvancedCalendar" component={AdvancedCalendarScreen} options={{ headerShown: false }} />
      <Stack.Screen name="AdvancedSearch" component={AdvancedSearchScreen} options={{ headerShown: false }} />
      <Stack.Screen name="AdvancedHomeDashboard" component={AdvancedHomeDashboardScreen} options={{ headerShown: false }} />
      <Stack.Screen name="AdvancedAnalytics" component={AdvancedAnalyticsScreen} options={{ headerShown: false }} />
      <Stack.Screen name="SmartInsights" component={SmartInsightsScreen} options={{ headerShown: false }} />
      <Stack.Screen name="ExportReports" component={ExportReportsScreen} options={{ headerShown: false }} />
      <Stack.Screen name="AdvancedWebsiteManager" component={AdvancedWebsiteManagerScreen} options={{ headerShown: false }} />
      <Stack.Screen name="MyMusicAdvanced" component={MyMusicAdvancedScreen} options={{ headerShown: false }} />
      <Stack.Screen name="AdvancedDataManagement" component={AdvancedDataManagementScreen} options={{ headerShown: false }} />
      <Stack.Screen name="PremiumPersonalization" component={PremiumPersonalizationScreen} options={{ headerShown: false }} />
      <Stack.Screen name="MoviesSeries" component={MoviesSeriesScreen} options={{ headerShown: false }} />
<Stack.Screen name="ComingSoon" component={ComingSoonScreen} options={({ route }) => ({ title: route.params?.title || 'Coming Soon' })} />
      <Stack.Screen name="PremiumUpgrade" component={PremiumUpgradeScreen} options={{ headerShown: false }} />
      <Stack.Screen name="InvoiceRefund" component={InvoiceRefundScreen} options={{ title: 'Invoices & Refunds' }} />
    </Stack.Navigator>
  );
}

// ─── PROFILE STACK ────────────────────────────────────────────────────────────
function ProfileStack() {
  return (
    <Stack.Navigator screenOptions={stackOpts}>
      <Stack.Screen name="ProfileMain" component={ProfileScreen} options={{ title: 'Profile' }} />
      <Stack.Screen name="MyProfileSettings" component={ProfileScreen} options={{ title: 'My Profile' }} />
      <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
      <Stack.Screen name="PersonalInfo" component={PersonalInfoScreen} options={{ title: 'Personal Information' }} />
      <Stack.Screen name="AccountPrivacy" component={AccountPrivacyScreen} options={{ title: 'Account Privacy' }} />
      <Stack.Screen name="ExpenseCategories" component={ExpenseCategoriesScreen} options={{ title: 'Expense Categories' }} />
      <Stack.Screen name="FamilyNotifications" component={FamilyNotificationsScreen} options={{ title: 'Family Notifications' }} />
      <Stack.Screen name="EventReminders" component={EventRemindersScreen} options={{ title: 'Event Reminders' }} />
      <Stack.Screen name="RecycleBin" component={RecycleBinScreen} options={{ title: 'Recycle Bin' }} />
      <Stack.Screen name="AppLanguage" component={AppLanguageScreen} options={{ title: 'App Language' }} />
      <Stack.Screen name="HelpCenter" component={HelpCenterScreen} options={{ title: 'Help Center' }} />
      <Stack.Screen name="ContactAdmin" component={ContactAdminScreen} options={{ title: 'Contact Admin' }} />
      <Stack.Screen name="TermsOfService" component={TermsOfServiceScreen} options={{ title: 'Terms of Service' }} />
      <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} options={{ title: 'Privacy Policy' }} />
      <Stack.Screen name="PremiumUpgrade" component={PremiumUpgradeScreen} options={{ headerShown: false }} />
      <Stack.Screen name="InvoiceRefund" component={InvoiceRefundScreen} options={{ title: 'Invoices & Refunds' }} />
    </Stack.Navigator>
  );
}

// ─── TAB ICON ─────────────────────────────────────────────────────────────────
const TabIcon = ({ Icon, label, focused, isDark, accent, textScale = 1 }) => {
  const activeColor = accent || (isDark ? '#FFFFFF' : '#111216');
  const inactiveColor = isDark ? '#71717A' : '#8E8E93';
  return (
    <View style={tabStyles.iconWrap}>
      <Icon 
        size={21} 
        color={focused ? activeColor : inactiveColor} 
        strokeWidth={focused ? 2.4 : 1.9}
      />
      <Text 
        style={[
          tabStyles.label, 
          { 
            color: focused ? activeColor : inactiveColor, 
            fontWeight: focused ? '700' : '500',
            fontSize: Math.round(10.5 * textScale * 2) / 2,
          }
        ]}  
        numberOfLines={1}
        ellipsizeMode="clip"
      >
        {label}
      </Text>
      <View 
        style={[
          tabStyles.activeIndicator, 
          focused && { backgroundColor: activeColor }
        ]} 
      />
    </View>
  );
};

// ─── MAIN TAB NAVIGATOR ───────────────────────────────────────────────────────
export default function UserTabNavigator() {
  const { user } = useContext(AuthContext);
  const { isDark, colors, textScale } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomInset = insets.bottom > 0 ? insets.bottom : 8;
  const tabHeight = 58 + bottomInset;
  const tabAccent = colors?.accent || (isDark ? '#FFFFFF' : '#111216');

  // Subscribe to theme version — re-renders tab bar when accent/theme changes
  useThemeVersion();

  useEffect(() => {
    if (user?.user_id) {
      notifService.initializeNotifications(user.user_id, dataService).catch(console.warn);
    }
  }, [user?.user_id]);

  return (
    <Tab.Navigator 
      screenOptions={{ 
        headerShown: false, 
        tabBarStyle: [
          tabStyles.tabBar, 
          { 
            height: tabHeight, 
            paddingBottom: bottomInset,
            backgroundColor: isDark ? 'rgba(14, 14, 18, 0.96)' : 'rgba(255, 255, 255, 0.96)',
            borderTopColor: isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(0, 0, 0, 0.08)',
          }
        ], 
        tabBarShowLabel: false 
      }}
    >
      <Tab.Screen name="HomeTab" component={HomeStack} options={{ tabBarIcon: ({ focused }) => <TabIcon Icon={Home} label="Home" focused={focused} isDark={isDark} accent={tabAccent} textScale={textScale} /> }} />
      <Tab.Screen name="FamilyTab" component={FamilyStack} options={{ tabBarIcon: ({ focused }) => <TabIcon Icon={Gem} label="Premium" focused={focused} isDark={isDark} accent={tabAccent} textScale={textScale} /> }} />
      <Tab.Screen name="ProfileTab" component={ProfileStack} options={{ tabBarIcon: ({ focused }) => <TabIcon Icon={UserRound} label="Profile" focused={focused} isDark={isDark} accent={tabAccent} textScale={textScale} /> }} />
    </Tab.Navigator>
  );
}

const tabStyles = StyleSheet.create({
  tabBar: {
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderTopColor: 'rgba(0, 0, 0, 0.08)',
    borderTopWidth: 0.5,
    paddingTop: 6,
    elevation: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(20px) saturate(180%)',
      WebkitBackdropFilter: 'blur(20px) saturate(180%)',
    } : {}),
  },
  iconWrap: { alignItems: 'center', justifyContent: 'center', minWidth: 70, gap: 2 },
  label: { fontSize: 10.5, letterSpacing: 0.2, marginTop: 1, textAlign: 'center', fontWeight: '500' },
  activeIndicator: { 
    width: 20, 
    height: 3, 
    borderRadius: 1.5, 
    marginTop: 2, 
    backgroundColor: 'transparent' 
  },
  activeIndicatorFocused: {
    backgroundColor: '#111216',
  },
});
