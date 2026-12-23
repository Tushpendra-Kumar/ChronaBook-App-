import React, { useState, useContext, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Menu, Settings, ChevronLeft } from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthContext } from '../context/AuthContext';
import { C } from '../constants/theme';
import { useTheme, useThemeVersion } from '../context/ThemeContext';
import NavigationDrawer from './NavigationDrawer';

export default function AppHeader({ navigation, title, isMain, back }) {
  useThemeVersion(); // Re-renders on accent/theme changes
  const { isDark, colors, textScale } = useTheme();
  const { user, logout } = useContext(AuthContext);
  const iconColor = colors?.text || (isDark ? '#FFFFFF' : '#111216');
  const titleAccentColor = colors?.accent || iconColor;
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [displayName, setDisplayName] = useState(user?.display_name || user?.full_name || '');
  const [dpUri, setDpUri] = useState(user?.photo || null);

  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0);

  const isLady = user?.gender === 'female';
  const accentColor = isLady ? '#F06292' : '#42A5F5';
  const effectiveName = user?.display_name || displayName || user?.full_name || 'User';
  const effectiveDp = user?.photo || dpUri;
  const initials = effectiveName.split(' ').filter(Boolean).map(w => w[0]).join('').toUpperCase().slice(0, 2) || 'U';

  useEffect(() => {
    const loadData = async () => {
      try {
        if (user?.user_id) {
          const name = await AsyncStorage.getItem(`tushu_${user.user_id}_display_name`);
          const dp = await AsyncStorage.getItem(`tushu_${user.user_id}_dp`);
          setDisplayName(user?.display_name || name || user?.full_name || '');
          setDpUri(user?.photo || dp || null);
        }
      } catch (e) {}
    };
    loadData();
  }, [user, drawerVisible]);

  const handleLogout = () => {
    if (Platform.OS === 'web') {
      if (window.confirm('Are you sure you want to logout?')) logout();
    } else {
      logout();
    }
  };

  return (
    <View style={[
      s.headerWrapper,
      {
        paddingTop: topInset + 4,
        backgroundColor: isDark ? 'rgba(9, 9, 11, 0.94)' : 'rgba(245, 245, 247, 0.94)',
        borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(0, 0, 0, 0.08)',
      }
    ]}>
      <View style={s.header}>
        {isMain ? (
          <TouchableOpacity
            onPress={() => setDrawerVisible(true)}
            style={[s.headerBtn, isDark && { backgroundColor: '#141418', borderColor: '#27272A' }]}
            activeOpacity={0.7}
          >
            <Menu size={21} color={iconColor} strokeWidth={2.2} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 42 }} />
        )}

        <View style={s.titleContainer}>
          <Text style={[s.headerTitle, { color: iconColor, fontSize: Math.round(17 * (textScale || 1) * 2) / 2 }]} numberOfLines={1}>{title}</Text>
          {(isMain || title === 'Home' || title === 'Premium' || title === 'Profile' || title === 'My Profile') && (
            <View style={[s.headerTitleAccent, { backgroundColor: titleAccentColor }]} />
          )}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {(isMain || title === 'Profile' || title === 'My Profile') ? (
            <TouchableOpacity
              onPress={() => {
                const state = navigation?.getState?.();
                if (state?.routeNames?.includes('Settings')) {
                  navigation.navigate('Settings');
                } else {
                  navigation.navigate('HomeTab', { screen: 'Settings' });
                }
              }}
              style={[s.headerBtn, isDark && { backgroundColor: '#141418', borderColor: '#27272A' }]}
              activeOpacity={0.7}
            >
              <Settings size={20} color={iconColor} strokeWidth={2.0} />
            </TouchableOpacity>
          ) : (
            <View style={{ width: 42 }} />
          )}
        </View>
      </View>

      <NavigationDrawer
        visible={drawerVisible}
        onClose={() => setDrawerVisible(false)}
        dpUri={effectiveDp}
        initials={initials}
        displayName={effectiveName}
        userId={user?.user_id}
        accentColor={accentColor}
        onLogout={handleLogout}
        navigation={navigation}
      />
    </View>
  );
}

const s = StyleSheet.create({
  headerWrapper: {
    backgroundColor: 'rgba(245, 245, 247, 0.94)',
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(0, 0, 0, 0.08)',
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(20px) saturate(180%)',
      WebkitBackdropFilter: 'blur(20px) saturate(180%)',
    } : {}),
  },
  header: {
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between',
    paddingHorizontal: 16, 
    paddingVertical: 8, 
    minHeight: 44, // Apple HIG min touch target
  },
  headerBtn: { 
    width: 42, 
    height: 42, 
    alignItems: 'center', 
    justifyContent: 'center', 
    borderRadius: 21, // Apple circular button
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.06)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  titleContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { 
    fontSize: 17, // Apple iOS Headline scale
    fontWeight: '700', // Disciplined executive weight
    color: '#111216', 
    textAlign: 'center', 
    letterSpacing: -0.3,
  },
  headerTitleAccent: { 
    width: 24, 
    height: 2.5, 
    borderRadius: 1.5, 
    backgroundColor: '#111216', 
    marginTop: 3,
  },
  modeToggleBadge: {
    backgroundColor: 'rgba(240, 165, 0, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(240, 165, 0, 0.3)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    marginRight: 6,
  },
  modeToggleText: {
    color: '#F0A500',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
});
