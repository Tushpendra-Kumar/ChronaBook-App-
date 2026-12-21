import React, { useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, Modal, Animated, Dimensions,
  TouchableWithoutFeedback, TouchableOpacity, Image as RNImage,
  ScrollView, Platform, StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  X, Home, Users, CheckSquare, Wallet, Calendar, BookOpen,
  User, Settings, LogOut, ChevronRight, Shield, LayoutDashboard, UserCog, Sparkles, RefreshCw, DownloadCloud
} from 'lucide-react-native';
import { checkForAppUpdates } from '../services/updateService';
import { C } from '../constants/theme';
import { useThemedStyles, useDarkColors } from '../utils/useThemedStyles';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DRAWER_WIDTH = Math.min(SCREEN_WIDTH * 0.80, 340);

const ROUTE_MAP = {
  HomeTab: 'Home',
  FamilyTab: 'Family',
  TaskManager: 'Tasks',
  ExpenseTracker: 'Expenses',
  FamilyEvents: 'Calendar',
  QuickNotes: 'Memories',
  ProfileTab: 'Profile',
  Settings: 'Settings',
};

function DrawerItem({ icon: Icon, label, onPress, isActive, color = '#111216' }) {
  const s = useThemedStyles(baseStyles);
  const dc = useDarkColors();
  const iconColor = isActive ? '#FFFFFF' : dc.icon('#111216');
  return (
    <TouchableOpacity
      style={[s.itemCard, isActive && s.itemCardActive]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <View style={[
        s.iconWrap,
        {
          backgroundColor: isActive ? 'rgba(255, 255, 255, 0.14)' : (dc.isDark ? '#1F1F26' : '#F2F2F7'),
          borderColor: isActive ? 'rgba(255, 255, 255, 0.20)' : (dc.isDark ? '#27272A' : 'rgba(0, 0, 0, 0.06)'),
        }
      ]}>
        <Icon
          size={19}
          color={iconColor}
          strokeWidth={isActive ? 2.2 : 2.0}
        />
      </View>
      <Text style={[s.itemLabel, isActive && s.itemLabelActive]}>{label}</Text>
      <ChevronRight
        size={15}
        color={isActive ? '#FFFFFF' : '#9CA3AF'}
        strokeWidth={2}
        style={s.chevron}
      />
    </TouchableOpacity>
  );
}

function LogoutCard({ onPress }) {
  const s = useThemedStyles(baseStyles);
  return (
    <TouchableOpacity style={s.logoutCard} onPress={onPress} activeOpacity={0.75}>
      <View style={s.logoutIconWrap}>
        <LogOut size={19} color="#F87171" strokeWidth={2} />
      </View>
      <Text style={s.logoutLabel}>Logout</Text>
      <ChevronRight size={15} color="#F87171" strokeWidth={2} style={s.chevron} />
    </TouchableOpacity>
  );
}

export default function NavigationDrawer({
  visible, onClose, dpUri, initials, displayName, userId,
  accentColor, onLogout, navigation,
}) {
  const s = useThemedStyles(baseStyles);
  const dc = useDarkColors();
  const slideAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const backdropAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(slideAnim, { toValue: 0, duration: 280, useNativeDriver: false }),
        Animated.timing(backdropAnim, { toValue: 1, duration: 260, useNativeDriver: false }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, { toValue: -DRAWER_WIDTH, duration: 240, useNativeDriver: false }),
        Animated.timing(backdropAnim, { toValue: 0, duration: 220, useNativeDriver: false }),
      ]).start();
    }
  }, [visible]);

  if (!visible) return null;

  const currentState = navigation?.getState ? navigation.getState() : null;
  const currentRoute = currentState?.routes?.[currentState?.index]?.name || null;
  const canOpenSettingsInCurrentStack = Array.isArray(currentState?.routeNames)
    && currentState.routeNames.includes('Settings');
  const activeLabel = ROUTE_MAP[currentRoute] || null;
  const isItemActive = (label) => activeLabel === label;

  const go = (routeArgs) => {
    onClose();
    if (Array.isArray(routeArgs)) {
      navigation.navigate(...routeArgs);
    } else {
      navigation.navigate(routeArgs);
    }
  };

  const insets = useSafeAreaInsets();
  // Robust Safe Area top inset for Android status bar & punch-hole cameras (avoids overlapping clock/icons)
  const statusBarHeight = Platform.OS === 'android' ? Math.max(StatusBar.currentHeight || 0, 42) : (insets.top || 20);
  const topInset = Math.max(insets.top || 0, statusBarHeight) + 16;
  const bottomInset = Math.max(insets.bottom || 0, 16);

  const ringColor = dc.isDark ? '#FFFFFF' : '#111216';

  const backdropOpacity = backdropAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.65],
  });

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={StyleSheet.absoluteFill}>
        <TouchableWithoutFeedback onPress={onClose}>
          <Animated.View
            style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: backdropOpacity }]}
          />
        </TouchableWithoutFeedback>

        <Animated.View style={[s.panel, { transform: [{ translateX: slideAnim }] }]}>
          <View style={s.glowEdge} />

          <View style={{ flex: 1 }}>
            <View style={[s.header, { paddingTop: topInset, paddingBottom: 16 }]}>
              <TouchableOpacity
                style={s.avatarRow}
                onPress={() => go('ProfileTab')}
                activeOpacity={0.75}
              >
                {dpUri ? (
                  <RNImage source={{ uri: dpUri }} style={[s.avatarImage, { borderColor: ringColor }]} />
                ) : (
                  <View style={[s.avatarCircle, { borderColor: ringColor }]}>
                    <Text style={s.avatarInitials}>{initials}</Text>
                  </View>
                )}
                <View style={s.userInfo}>
                  <Text style={s.userName} numberOfLines={1}>{displayName}</Text>
                  <Text style={s.userId} numberOfLines={1}>@{userId || 'user'}</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} style={s.closeBtn} activeOpacity={0.75}>
                <X size={18} color={dc.icon('#111216')} strokeWidth={2.2} />
              </TouchableOpacity>
            </View>

            <View style={s.headerDivider} />

            <ScrollView
              style={s.scrollArea}
              contentContainerStyle={s.scrollContent}
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              <DrawerItem icon={Home}        label="Home"     color="#F0A500" isActive={isItemActive('Home')}     onPress={() => go('HomeTab')} />
              <DrawerItem icon={Users}       label="Family"   color="#34D399" isActive={isItemActive('Family')}   onPress={() => go('FamilyTab')} />
              <DrawerItem icon={CheckSquare} label="Tasks"    color="#F472B6" isActive={isItemActive('Tasks')}    onPress={() => go('TaskManager')} />
              <DrawerItem icon={Wallet}      label="Expenses" color="#38BDF8" isActive={isItemActive('Expenses')} onPress={() => go('ExpenseTracker')} />
              <DrawerItem icon={Calendar}    label="Calendar" color="#FBBF24" isActive={isItemActive('Calendar')} onPress={() => go('FamilyEvents')} />
              <DrawerItem icon={BookOpen}      label="Memories"      color="#A78BFA" isActive={isItemActive('Memories')} onPress={() => go('QuickNotes')} />
              <DrawerItem icon={User}          label="Profile"       color="#60A5FA" isActive={isItemActive('Profile')}  onPress={() => go('ProfileTab')} />
              <DrawerItem icon={DownloadCloud} label="Check Updates" color="#38BDF8" isActive={false} onPress={() => { onClose(); setTimeout(() => checkForAppUpdates({ showAlert: true }), 350); }} />
              <DrawerItem icon={Settings}      label="Settings"      color="#94A3B8" isActive={isItemActive('Settings')} onPress={() => go(canOpenSettingsInCurrentStack ? 'Settings' : ['HomeTab', { screen: 'Settings' }])} />
            </ScrollView>

            <View style={[s.logoutArea, { paddingBottom: bottomInset }]}>
              <View style={s.logoutDivider} />
              <LogoutCard onPress={onLogout} />
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const baseStyles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: DRAWER_WIDTH,
    backgroundColor: '#F5F5F7',
    elevation: 20,
    shadowColor: '#000',
    shadowOffset: { width: 8, height: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    borderRightWidth: 1,
    borderRightColor: 'rgba(0, 0, 0, 0.08)',
  },
  glowEdge: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.08)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 16,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  avatarCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#111216',
    overflow: 'hidden',
  },
  avatarInitials: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  avatarImage: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#111216',
    letterSpacing: 0.2,
  },
  userId: {
    fontSize: 12.5,
    color: '#6E6E73',
    marginTop: 2,
    fontWeight: '500',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerDivider: {
    height: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.06)',
    marginHorizontal: 16,
    marginBottom: 10,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 12,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 13,
    borderRadius: 16,
    minHeight: 44, // Apple HIG min touch target
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.06)',
    marginBottom: 8,
  },
  itemCardActive: {
    backgroundColor: '#111216',
    borderColor: '#111216',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemLabel: {
    flex: 1,
    marginLeft: 12,
    fontSize: 14.5,
    fontWeight: '600',
    color: '#111216',
    letterSpacing: 0.1,
  },
  itemLabelActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  chevron: {
    marginLeft: 4,
  },
  adminSection: {
    marginTop: 8,
  },
  adminSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    marginTop: 8,
    paddingHorizontal: 4,
    gap: 8,
  },
  adminSectionLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  adminSectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#636366',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  logoutArea: {
    paddingHorizontal: 14,
    paddingBottom: 16,
  },
  logoutDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    marginBottom: 12,
  },
  logoutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 13,
    borderRadius: 16,
    minHeight: 44, // Apple HIG min touch target
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.25)',
  },
  logoutIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.28)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoutLabel: {
    flex: 1,
    marginLeft: 12,
    fontSize: 14.5,
    fontWeight: '700',
    color: '#F87171',
    letterSpacing: 0.1,
  },
});
