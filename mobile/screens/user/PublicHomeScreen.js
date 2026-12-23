import React, { useContext, useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, Image, TextInput, Platform, Alert, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthContext } from '../../context/AuthContext';
import SecurityFooter from '../../components/SecurityFooter';
import ProAvatar from '../../components/ProAvatar';
import { C } from '../../constants/theme';
import { useTheme, useThemeVersion } from '../../context/ThemeContext';
import Svg, { Defs, LinearGradient, Stop, Rect, Path } from 'react-native-svg';

// ── Solid Gold 3D Book Icon Matching Screenshot 2 ──
const SolidGoldBookIcon = ({ size = 32 }) => (
  <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
    <Defs>
      <LinearGradient id="pubSolidBookGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <Stop offset="0%" stopColor="#FFE082" />
        <Stop offset="45%" stopColor="#FBBF24" />
        <Stop offset="100%" stopColor="#E59B15" />
      </LinearGradient>
    </Defs>
    <Path
      d="M 5 3.5 C 5 2.67 5.67 2 6.5 2 L 20.5 2 C 21.33 2 22 2.67 22 3.5 L 22 18.5 C 22 19.05 21.55 19.5 21 19.5 L 6 19.5 C 5.45 19.5 5 19.05 5 18.5 Z"
      fill="url(#pubSolidBookGrad)"
    />
    <Path
      d="M 14 2 L 14 11.5 L 17 9 L 20 11.5 L 20 2 Z"
      fill="#1C1304"
    />
    <Path
      d="M 5 21.2 C 5 20.7 5.4 20.3 5.9 20.3 L 21.1 20.3 C 21.6 20.3 22 20.7 22 21.2 L 22 22.5 C 22 23.9 20.9 25 19.5 25 L 7.5 25 C 6.1 25 5 23.9 5 22.5 Z"
      fill="url(#pubSolidBookGrad)"
    />
  </Svg>
);

import { 
  CheckSquare, Briefcase, Wallet, PieChart, ShoppingCart, Car, 
  ReceiptText, PiggyBank, Target, Heart, BookOpen, Pill, 
  PartyPopper, Gift, Bell, Edit3, FileText, BookMarked, ChevronRight, Search, X, Award
} from 'lucide-react-native';
import ParticleBackground from '../../components/ParticleBackground';

const getGreeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good Morning';
  if (h < 17) return 'Good Afternoon';
  return 'Good Evening';
};

import { APP_MODULES as modules } from '../../config/modulesConfig';

export default function PublicHomeScreen({ navigation }) {
  const { user } = useContext(AuthContext);
  const userId = user?.user_id;
  const [displayName, setDisplayName] = useState(user?.display_name || user?.full_name || '');
  const [dpUri, setDpUri] = useState(user?.photo || null);

  // Subscribe to theme version — re-renders when accent/theme/density changes
  useThemeVersion();
  const themeCtx = useTheme();
  const isDark = Boolean(themeCtx?.isDark);
  const prefs = themeCtx?.prefs;
  const isCompactHome = prefs?.homeView === 'Compact';
  const textScale = themeCtx?.textScale ?? 1.0;
  const density = prefs?.density || 'Comfortable';
  const densityScale = density === 'Compact' ? 0.78 : density === 'Spacious' ? 1.24 : 1.0;
  const accentName = prefs?.accent || 'Monochrome';
  const isColoredAccent = accentName !== 'Monochrome';
  const accent = themeCtx?.colors?.accent || (isDark ? '#FFFFFF' : '#111216');
  const onAccent = themeCtx?.colors?.onAccent || (isDark ? '#111216' : '#FFFFFF');

  const tBg = isDark ? '#09090B' : '#F5F5F7';
  const tCard = isDark ? '#141418' : '#FFFFFF';
  const tSurface = isDark ? '#1F1F26' : '#F2F2F7';
  const tText = isDark ? '#FFFFFF' : '#111216';
  const tMuted = isDark ? '#A1A1AA' : '#6B7280';
  const tBorder = isDark ? '#27272A' : 'rgba(0,0,0,0.06)';

  const syncProfileFromStorage = useCallback(async () => {
    if (!userId) return;
    try {
      const savedName = await AsyncStorage.getItem(`tushu_${userId}_display_name`);
      const savedDp = await AsyncStorage.getItem(`tushu_${userId}_dp`);
      setDisplayName(user?.display_name || savedName || user?.full_name || '');
      setDpUri(user?.photo || savedDp || null);
    } catch (e) {
      console.warn(e);
    }
  }, [userId, user?.display_name, user?.full_name, user?.photo]);

  useEffect(() => {
    syncProfileFromStorage();
  }, [syncProfileFromStorage]);

  useFocusEffect(
    useCallback(() => {
      syncProfileFromStorage();
    }, [syncProfileFromStorage])
  );

  const name = user?.display_name || displayName || user?.full_name || 'User';
  const effectiveDp = user?.photo || dpUri;

  const { width: screenWidth } = useWindowDimensions();
  const GRID_H_PADDING = 16;
  const CARD_GAP = 12;
  const cardWidth = Math.max(140, (screenWidth - (GRID_H_PADDING * 2) - CARD_GAP) / 2);

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  
  const filteredModules = modules.filter(m => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return m.label.toLowerCase().includes(q) || m.sub.toLowerCase().includes(q);
  });

  // Compact home: list-style cards. Standard: 2-column grid.
  const cardStyle = isCompactHome
    ? [s.card, { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 14, padding: Math.round(12 * densityScale), marginBottom: 8, backgroundColor: tCard, borderColor: tBorder }]
    : [s.card, { padding: Math.round(14 * densityScale), backgroundColor: tCard, borderColor: tBorder }];
  const cardIconBgStyle = isCompactHome
    ? [s.cardIconBg, { width: 38, height: 38, borderRadius: 10 }]
    : s.cardIconBg;

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: tBg }]}>
      <ParticleBackground />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>


        <View style={[s.greetingSection, Boolean(user?.is_premium) && { paddingTop: 14 }]}>
          <ProAvatar
            uri={effectiveDp}
            initials={name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)}
            size={60}
            isPro={Boolean(user?.is_premium)}
            isDark={isDark}
            borderColor={tBorder}
            bgColor={tCard}
            textColor={tText}
          />
          <View style={{ flex: 1, marginLeft: 14 }}>
            <Text style={[s.greeting, { color: tMuted, fontSize: Math.round(11.5 * textScale * 2) / 2 }]}>{getGreeting()}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <Text style={[s.name, { color: tText, fontSize: Math.round(22 * textScale * 2) / 2 }]} numberOfLines={1}>{name}</Text>
              {Boolean(user?.is_premium) && (
                <View style={s.proNameBadge}>
                  <Award size={12} color="#FFFFFF" strokeWidth={2.4} />
                  <Text style={s.proNameBadgeText}>PRO</Text>
                </View>
              )}
            </View>
            <Text style={[s.sub, { color: tMuted, fontSize: Math.round(12.5 * textScale * 2) / 2 }]}>@{((user?.user_id || 'user').includes('privaterelay') || (user?.user_id || '').includes('@')) ? ((user?.full_name || user?.user_id || 'user').toLowerCase().replace(/[^a-z0-9]/g, '')) : (user?.user_id || 'user').replace(/^@+/, '')}</Text>
          </View>
        </View>

        {/* Khata is always accessible to public users — Apple Obsidian / Accent Hero Card */}
        <TouchableOpacity
          style={[
            s.khataCard,
            isColoredAccent
              ? { backgroundColor: accent, borderWidth: 0 }
              : (isDark && { backgroundColor: '#141418', borderWidth: 1, borderColor: '#27272A' }),
            { paddingVertical: Math.round(18 * densityScale) },
          ]}
          onPress={() => navigation.navigate('KhataBook')}
          activeOpacity={0.85}
        >
          <View style={[s.khataIconWrap, isColoredAccent && { backgroundColor: 'rgba(255,255,255,0.22)' }]}>
            <BookOpen size={26} color="#FFFFFF" strokeWidth={2.0} />
          </View>
          <View style={s.khataContent}>
            <Text style={[s.khataTitle, { fontSize: Math.round(19 * textScale * 2) / 2 }]}>Khata Book</Text>
            <Text style={[s.khataSub, isColoredAccent && { color: 'rgba(255,255,255,0.88)' }, { fontSize: Math.round(13 * textScale * 2) / 2 }]}>Personal Ledger & Transactions</Text>
          </View>
          <View style={s.khataArrowBadge}>
            <ChevronRight size={18} color={isColoredAccent ? accent : '#111216'} strokeWidth={2.6} />
          </View>
        </TouchableOpacity>

        <View style={[s.searchContainer, { backgroundColor: tCard, borderColor: isSearchFocused ? accent : tBorder }, isSearchFocused && { borderColor: accent }]}>
          <Search size={18} color={isSearchFocused ? accent : tMuted} />
          <TextInput
            style={[s.searchInput, { color: tText }]}
            placeholder="Search your stuff..."
            placeholderTextColor={tMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setIsSearchFocused(false)}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: 4 }}>
              <X size={18} color={tMuted} />
            </TouchableOpacity>
          )}
        </View>

        <View style={s.sectionHeaderRow}>
          <Text style={[s.sectionHeader, { color: tMuted }]}>PERSONAL WORKSPACE</Text>
          <View style={[s.sectionLine, { backgroundColor: tBorder }]} />
        </View>

        {filteredModules.length === 0 ? (
          <View style={s.emptyState}>
            <Text style={[s.emptyTitle, { color: tText }]}>No modules found</Text>
            <Text style={[s.emptySub, { color: tMuted }]}>We couldn't find any modules matching "{searchQuery}"</Text>
          </View>
        ) : (
          <View style={isCompactHome ? s.list : s.grid}>
            {filteredModules.map((m, i) => (
              <TouchableOpacity 
                key={i} 
                style={[
                  cardStyle,
                  !isCompactHome && { width: cardWidth }
                ]} 
                onPress={() => navigation.navigate(m.route)} 
                activeOpacity={0.78}
              >
                {isCompactHome ? (
                  <>
                    <View style={[cardIconBgStyle, { backgroundColor: tSurface, borderColor: tBorder }]}>
                      <m.icon size={18} color={tText} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.moduleTitle, { color: tText, fontSize: Math.round(14 * textScale) }]} numberOfLines={1}>{m.label}</Text>
                      <Text style={[s.moduleSub, { color: tMuted, fontSize: Math.round(11 * textScale) }]} numberOfLines={1}>{m.sub}</Text>
                    </View>
                    <ChevronRight size={16} color={tMuted} />
                  </>
                ) : (
                  <View style={s.cardInner}>
                    <View style={s.cardTopRow}>
                      <View style={[cardIconBgStyle, { backgroundColor: tSurface, borderColor: tBorder }]}>
                        <m.icon size={21} color={tText} strokeWidth={2.0} />
                      </View>
                      <View style={[s.chevronBadge, { backgroundColor: tSurface }]}>
                        <ChevronRight size={14} color={tMuted} strokeWidth={2.4} />
                      </View>
                    </View>
                    <View style={s.cardBottom}>
                      <Text style={[s.moduleTitle, { color: tText, fontSize: Math.round(14.5 * textScale) }]} numberOfLines={1}>{m.label}</Text>
                      <Text style={[s.moduleSub, { color: tMuted, fontSize: Math.round(11.5 * textScale) }]} numberOfLines={1}>{m.sub}</Text>
                    </View>
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}


        <SecurityFooter style={{ marginTop: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F5F7' },
  superAdminCard: {
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
    borderWidth: 1.5,
    borderColor: 'rgba(251, 191, 36, 0.45)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  superAdminLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  superAdminIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(251, 191, 36, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  superAdminTitle: { color: '#FBBF24', fontSize: 14, fontWeight: '700' },
  superAdminSub: { color: 'rgba(255, 255, 255, 0.65)', fontSize: 11, marginTop: 1 },
  superAdminActionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FBBF24',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
    gap: 4,
  },
  superAdminActionText: { color: '#000000', fontSize: 12, fontWeight: '800' },
  scroll: { paddingBottom: 32 },
  greetingSection: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 20, paddingTop: 20, paddingBottom: 20,
  },
  avatarWrap: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: '#111216',
    borderWidth: 2, borderColor: '#111216',
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.10, shadowRadius: 8, elevation: 3,
  },
  avatarText: { fontSize: 22, fontWeight: '800', color: '#FFFFFF' },
  dpImage: { width: 56, height: 56, borderRadius: 28, borderWidth: 2, borderColor: '#111216' },
  greeting: { fontSize: 11, color: '#6E6E73', fontWeight: '700', letterSpacing: 1.4, textTransform: 'uppercase', marginBottom: 2 },
  name: { fontSize: 22, fontWeight: '800', color: '#111216', letterSpacing: -0.2, lineHeight: 28 },
  sub: { fontSize: 12.5, fontWeight: '500', color: '#6E6E73', marginTop: 1 },
  khataCard: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    marginHorizontal: 16, 
    marginBottom: 14,
    paddingVertical: 18, 
    paddingHorizontal: 18, 
    borderRadius: 22, 
    borderWidth: 1, 
    borderColor: '#111216', 
    backgroundColor: '#111216',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 6,
  },
  khataCardBg: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  khataIconWrap: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  khataContent: {
    flex: 1,
    marginLeft: 16,
    marginRight: 10,
  },
  khataTitle: { 
    fontSize: 20, 
    fontWeight: '800', 
    color: '#FFFFFF', 
    letterSpacing: -0.3,
    marginBottom: 2,
  },
  khataSub: { 
    fontSize: 13, 
    color: '#9CA3AF', 
    marginTop: 2, 
    fontWeight: '500',
    letterSpacing: 0.1,
  },
  khataArrowBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // ── Section Header ──
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginTop: 22,
    marginBottom: 14,
  },
  sectionHeader: { 
    color: '#6E6E73', 
    fontSize: 11, 
    fontWeight: '700', 
    letterSpacing: 1.8, 
    textTransform: 'uppercase',
    marginRight: 12,
  },
  sectionLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.08)',
  },
  searchContainer: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16, marginTop: 6, marginBottom: 6,
    borderRadius: 14, paddingHorizontal: 16, height: 48,
    borderWidth: 1, borderColor: 'rgba(0, 0, 0, 0.06)',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.03, shadowRadius: 6, elevation: 1,
  },
  searchContainerFocused: {
    borderColor: '#111216',
    backgroundColor: '#FFFFFF',
  },
  searchInput: {
    flex: 1, marginLeft: 12, color: '#111216', fontSize: 14, fontWeight: '500',
    outlineStyle: 'none',
  },
  proNameBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F59E0B',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  proNameBadgeText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  emptyState: {
    alignItems: 'center', justifyContent: 'center',
    paddingVertical: 40, marginHorizontal: 16,
    backgroundColor: '#FFFFFF', borderRadius: 18,
    borderWidth: 1, borderColor: 'rgba(0, 0, 0, 0.06)',
  },
  emptyTitle: { color: '#111216', fontSize: 16, fontWeight: '700', marginBottom: 6 },
  emptySub: { color: '#6E6E73', fontSize: 13, textAlign: 'center', paddingHorizontal: 20 },
  grid: {
    flexDirection: 'row', flexWrap: 'wrap',
    justifyContent: 'space-between', paddingHorizontal: 16,
    rowGap: 12,
  },
  list: { flexDirection: 'column', paddingHorizontal: 16, gap: 10 },
  card: {
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.06)',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  cardInner: { flex: 1, justifyContent: 'space-between' },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardIconBg: {
    width: 44, height: 44, borderRadius: 12, borderWidth: 1,
    justifyContent: 'center', alignItems: 'center',
  },
  chevronBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F2F2F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBottom: {
    marginTop: 12,
  },
  moduleTitle: { 
    color: '#111216', 
    fontSize: 14.5, 
    fontWeight: '700', 
    letterSpacing: -0.1,
    marginBottom: 2,
    textAlign: 'left',
  },
  moduleSub: { 
    color: '#6E6E73', 
    fontSize: 11.5, 
    fontWeight: '500',
    textAlign: 'left',
  },
});
