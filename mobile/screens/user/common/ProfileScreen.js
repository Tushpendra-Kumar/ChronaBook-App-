import React, { useContext, useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, Alert, TextInput, Modal, Image as RNImage, KeyboardAvoidingView, Keyboard, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { AuthContext } from '../../../context/AuthContext';
import SecurityFooter from '../../../components/SecurityFooter';
import ProAvatar from '../../../components/ProAvatar';
import { C } from '../../../constants/theme';
import { useTheme, useThemeVersion } from '../../../context/ThemeContext';

import { Camera, Edit2, ChevronRight, User, Shield, Image as ImageIcon, LogOut, Layers, Award } from 'lucide-react-native';
import ParticleBackground from '../../../components/ParticleBackground';

const MenuItemRow = ({ icon: Icon, title, description, color = C.gold, onPress, isDark, textScale = 1, densityPad = 14 }) => (
  <TouchableOpacity style={[s.menuItemRow, { paddingVertical: densityPad }]} onPress={onPress} activeOpacity={0.75}>
    <View style={[s.menuItemIconWrap, { backgroundColor: isDark ? '#1F1F26' : (color + '18'), borderColor: isDark ? '#27272A' : (color + '30') }]}>
      <Icon size={20} color={isDark && color === '#111216' ? '#FFFFFF' : color} strokeWidth={2} />
    </View>
    <View style={s.menuItemContent}>
      <Text style={[s.menuItemTitle, isDark && { color: '#FFFFFF' }, { fontSize: Math.round(14.5 * textScale * 2) / 2 }]}>{title}</Text>
      {description ? <Text style={[s.menuItemDesc, isDark && { color: '#A1A1AA' }, { fontSize: Math.round(11.5 * textScale * 2) / 2 }]}>{description}</Text> : null}
    </View>
    <ChevronRight size={17} color={isDark ? '#A1A1AA' : '#111216'} strokeWidth={2.3} />
  </TouchableOpacity>
);

export default function ProfileScreen() {
  useThemeVersion(); // Re-renders on accent/theme changes
  const { isDark, colors, textScale = 1, densityPad = 14, prefs } = useTheme();
  const isColoredAccent = (prefs?.accent || 'Monochrome') !== 'Monochrome';
  const accent = colors?.accent || (isDark ? '#FFFFFF' : '#111216');
  const onAccent = colors?.onAccent || (isDark ? '#111216' : '#FFFFFF');
  const { user, logout, updateUserProfile } = useContext(AuthContext);
  const navigation = useNavigation();

  const userId = user?.user_id;
  const isLady = user?.gender === 'female';
  const avatarAccent = isDark ? '#FFFFFF' : '#111216';
  const tBg = isDark ? '#09090B' : '#F5F5F7';
  const tCard = isDark ? '#141418' : '#FFFFFF';
  const tText = isDark ? '#FFFFFF' : '#111216';
  const tMuted = isDark ? '#A1A1AA' : '#6B7280';
  const tBorder = isDark ? '#27272A' : '#E5E7EB';

  const [displayName, setDisplayName] = useState(user?.display_name || user?.full_name || '');
  const [dpUri, setDpUri] = useState(user?.photo || null);
  const [renameModal, setRenameModal] = useState(false);
  const [tempName, setTempName] = useState('');
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      setKeyboardHeight(e?.endCoordinates?.height || 0);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const savedDp = await AsyncStorage.getItem(`tushu_${userId}_dp`);
        const savedName = await AsyncStorage.getItem(`tushu_${userId}_display_name`);
        setDisplayName(user?.display_name || savedName || user?.full_name || '');
        setDpUri(user?.photo || savedDp || null);
      } catch (e) {}
    };
    loadProfile();
  }, [userId, user?.display_name, user?.full_name, user?.photo]);

  const handlePickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return Alert.alert('Permission Required', 'Please allow access to your photo library.');
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      const imageToSave = Platform.OS === 'web' && asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
      setDpUri(imageToSave);
      await AsyncStorage.setItem(`tushu_${userId}_dp`, imageToSave);
      if (updateUserProfile) {
        await updateUserProfile({ photo: imageToSave });
      }
    }
  };

  const handleRemoveImage = async () => {
    setDpUri(null);
    try {
      await AsyncStorage.removeItem(`tushu_${userId}_dp`);
      if (updateUserProfile) {
        await updateUserProfile({ photo: null });
      }
    } catch {}
  };

  const handleAvatarPress = () => {
    if (!dpUri) {
      handlePickImage();
      return;
    }
    if (Platform.OS === 'web') {
      if (window.confirm('Remove your current profile picture? (Click Cancel to choose a new photo.)')) {
        handleRemoveImage();
      } else {
        handlePickImage();
      }
      return;
    }
    Alert.alert('Profile Picture', 'Choose an action for your profile photo:', [
      { text: 'Change Photo', onPress: handlePickImage },
      { text: 'Remove Photo', style: 'destructive', onPress: handleRemoveImage },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleRenameSave = async () => {
    if (!tempName.trim()) return Alert.alert('Error', 'Name cannot be empty.');
    const newName = tempName.trim();
    setDisplayName(newName);
    await AsyncStorage.setItem(`tushu_${userId}_display_name`, newName);
    if (updateUserProfile) {
      await updateUserProfile({ display_name: newName });
    }
    setRenameModal(false);
  };

  const handleLogout = () => {
    if (Platform.OS === 'web') {
      if (window.confirm('Are you sure you want to logout?')) logout();
    } else {
      Alert.alert('Log Out', 'Are you sure you want to logout?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Log Out', style: 'destructive', onPress: logout },
      ]);
    }
  };

  const initials = displayName.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: tBg }]}>
      <ParticleBackground />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        {/* ────────── PROFILE HERO SECTION ────────── */}
        <View style={[s.profileSection, isDark && { backgroundColor: tCard, borderColor: tBorder }]}>
          <View style={s.profileTopRow}>
            <TouchableOpacity onPress={handleAvatarPress} activeOpacity={0.85} style={[s.avatarWrap, Boolean(user?.is_premium) && { marginTop: 10 }]}>
              <ProAvatar
                uri={dpUri}
                initials={initials}
                size={76}
                isPro={Boolean(user?.is_premium)}
                isDark={isDark}
                borderColor={avatarAccent + '80'}
                bgColor={isDark ? '#1F1F26' : (avatarAccent + '18')}
                textColor={avatarAccent}
              />
              <View style={s.cameraOverlay}>
                <Camera size={13} color="#FFFFFF" strokeWidth={2.2} />
              </View>
            </TouchableOpacity>

            <View style={s.profileDetails}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <Text style={[s.displayName, { color: tText }]} numberOfLines={1}>{displayName}</Text>
                {Boolean(user?.is_premium) && (
                  <View style={s.proNameBadge}>
                    <Award size={12} color="#FFFFFF" strokeWidth={2.4} />
                    <Text style={s.proNameBadgeText}>PRO</Text>
                  </View>
                )}
              </View>
              <Text style={[s.userId, { color: tMuted }]}>@{((user?.user_id || 'user').includes('privaterelay') || (user?.user_id || '').includes('@')) ? ((user?.full_name || displayName || user?.user_id || 'user').toLowerCase().replace(/[^a-z0-9]/g, '')) : (user?.user_id || 'user').replace(/^@+/, '')}</Text>
              <TouchableOpacity
                onPress={() => { setTempName(displayName); setRenameModal(true); }}
                style={[
                  s.editProfileBtn,
                  isColoredAccent
                    ? { backgroundColor: accent }
                    : (isDark && { backgroundColor: '#FFFFFF' }),
                ]}
                activeOpacity={0.75}
              >
                <Edit2 size={13} color={isColoredAccent ? onAccent : (isDark ? '#111216' : '#FFFFFF')} strokeWidth={2.2} />
                <Text style={[s.editProfileBtnText, { color: isColoredAccent ? onAccent : (isDark ? '#111216' : '#FFFFFF'), fontSize: Math.round(12.5 * textScale * 2) / 2 }]}>Edit Profile</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* ── Badges ── */}
          <View style={s.badgesRow}>
            <View style={[s.badge, isLady ? s.badgeLadies : s.badgeGents, isDark && { backgroundColor: '#1F1F26', borderColor: '#27272A' }]}>
              <Layers size={13} color={tText} strokeWidth={2.2} />
              <Text style={[s.badgeText, isLady ? s.badgeTextLadies : s.badgeTextGents, isDark && { color: '#FFFFFF' }]}>
                {isLady ? 'Ladies Interface' : 'Gents Interface'}
              </Text>
            </View>
            <View style={[s.badge, s.badgeRole, isDark && { backgroundColor: '#FFFFFF' }]}>
              <Text style={[s.badgeText, s.badgeTextRole, isDark && { color: '#111216' }]}>
                {user?.is_premium ? 'LIFETIME VIP' : 'MEMBER'}
              </Text>
            </View>
          </View>
        </View>

        {/* ────────── ACCOUNT SECTION ────────── */}
        <View style={s.menuGroup}>
          <View style={s.sectionTitleRow}>
            <View style={[s.sectionBar, isColoredAccent ? { backgroundColor: accent } : (isDark && { backgroundColor: '#FFFFFF' })]} />
            <Text style={[s.sectionTitle, { color: tMuted, fontSize: Math.round(12 * textScale * 2) / 2 }]}>ACCOUNT</Text>
          </View>
          <View style={[s.menuCard, isDark && { backgroundColor: tCard, borderColor: tBorder }]}>
            <MenuItemRow
              icon={Edit2}
              title="Rename Display Name"
              description="Change how your name appears"
              color={isColoredAccent ? accent : '#111216'}
              isDark={isDark}
              textScale={textScale}
              densityPad={densityPad}
              onPress={() => { setTempName(displayName); setRenameModal(true); }}
            />
            <View style={[s.menuDivider, isDark && { backgroundColor: tBorder }]} />
            <MenuItemRow
              icon={ImageIcon}
              title="Profile Picture"
              description={dpUri ? 'Change or remove your photo' : 'Upload from your gallery'}
              color={isColoredAccent ? accent : '#111216'}
              isDark={isDark}
              textScale={textScale}
              densityPad={densityPad}
              onPress={handleAvatarPress}
            />
          </View>
        </View>

        {/* ────────── ACCOUNT DETAILS SECTION (Merged from Personal Info) ────────── */}
        <View style={s.menuGroup}>
          <View style={s.sectionTitleRow}>
            <View style={[s.sectionBar, isDark && { backgroundColor: '#FFFFFF' }]} />
            <Text style={[s.sectionTitle, { color: tMuted }]}>ACCOUNT DETAILS</Text>
          </View>
          <View style={[s.menuCard, isDark && { backgroundColor: tCard, borderColor: tBorder }]}>
            <View style={{ paddingHorizontal: 18, paddingVertical: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 13.5, color: tMuted, fontWeight: '600' }}>Original Name</Text>
              <Text style={{ fontSize: 14.5, color: tText, fontWeight: '700' }}>{user?.full_name || 'N/A'}</Text>
            </View>
            <View style={[s.menuDivider, isDark && { backgroundColor: tBorder }]} />
            <View style={{ paddingHorizontal: 18, paddingVertical: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 13.5, color: tMuted, fontWeight: '600' }}>Email</Text>
              <Text style={{ fontSize: 14, color: tText, fontWeight: '600', maxWidth: '62%' }} numberOfLines={1}>{user?.email || 'N/A'}</Text>
            </View>
            <View style={[s.menuDivider, isDark && { backgroundColor: tBorder }]} />
            <View style={{ paddingHorizontal: 18, paddingVertical: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 13.5, color: tMuted, fontWeight: '600' }}>Account Type</Text>
              <Text style={{ fontSize: 14.5, color: tText, fontWeight: '700' }}>{user?.is_premium ? 'Lifetime VIP' : (user?.account_type || 'Standard')}</Text>
            </View>
            <View style={[s.menuDivider, isDark && { backgroundColor: tBorder }]} />
            <View style={{ paddingHorizontal: 18, paddingVertical: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 13.5, color: tMuted, fontWeight: '600' }}>Role &amp; Relation</Text>
              <Text style={{ fontSize: 14.5, color: tText, fontWeight: '700' }}>
                {user?.family_relation || (user?.role === 'GENTS' ? 'Father / Husband' : user?.role === 'LADIES' ? 'Mother / Wife' : user?.role === 'KIDS' ? 'Child' : 'Member')} ({user?.role || 'USER'})
              </Text>
            </View>
          </View>
        </View>

        {/* ────────── SECURITY SECTION ────────── */}
        <View style={s.menuGroup}>
          <View style={s.sectionTitleRow}>
            <View style={[s.sectionBar, isDark && { backgroundColor: '#FFFFFF' }]} />
            <Text style={[s.sectionTitle, { color: tMuted }]}>SECURITY</Text>
          </View>
          <View style={[s.menuCard, isDark && { backgroundColor: tCard, borderColor: tBorder }]}>
            <MenuItemRow
              icon={LogOut}
              title="Logout"
              isDark={isDark}
              description="Sign out of your account"
              color="#DC2626"
              onPress={handleLogout}
            />
          </View>
        </View>

        <SecurityFooter style={{ marginTop: 28 }} />
      </ScrollView>

      {/* ────────── RENAME MODAL ────────── */}
      <Modal
        visible={renameModal}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setRenameModal(false)}
      >
        <View style={[s.overlay, Platform.OS === 'android' && keyboardHeight > 0 && { paddingBottom: keyboardHeight }]}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ width: '100%' }}>
            <View style={s.modal}>
              <View style={s.modalHeaderRow}>
                <Text style={s.modalTitle}>Rename Display Name</Text>
                <Edit2 size={20} color={C.white} />
              </View>
              <Text style={s.modalSub}>This will change how your name appears on the dashboard.</Text>
              <Text style={s.label}>YOUR NAME</Text>
              <TextInput
                style={s.input}
                value={tempName}
                onChangeText={setTempName}
                placeholderTextColor={C.textMuted}
                underlineColorAndroid="transparent"
                autoFocus
              />
              <View style={s.modalBtns}>
                <TouchableOpacity style={s.cancelBtn} onPress={() => setRenameModal(false)}>
                  <Text style={s.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.saveBtn} onPress={handleRenameSave}>
                  <Text style={s.saveText}>Save Name</Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F5F7' },
  scroll: { paddingBottom: 32 },

  // ── Profile Hero Section ──
  profileSection: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20,
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatarWrap: {
    position: 'relative',
    width: 90,
    height: 90,
  },
  avatarContainer: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 2,
    borderColor: '#111216',
    backgroundColor: '#111216',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 6,
  },
  dpImage: {
    width: '100%',
    height: '100%',
    borderRadius: 45,
  },
  avatarCircle: {
    width: '100%',
    height: '100%',
    borderRadius: 45,
    backgroundColor: '#111216',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  cameraOverlay: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#111216',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  profileDetails: {
    flex: 1,
  },
  displayName: {
    fontSize: 24,
    fontWeight: '800',
    color: '#111216',
    letterSpacing: 0.2,
    marginBottom: 2,
  },
  userId: {
    fontSize: 13.5,
    color: '#6E6E73',
    fontWeight: '500',
    marginBottom: 12,
  },
  editProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#111216',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  editProfileBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.2,
  },

  // ── Badges ──
  badgesRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  badgeGents: {
    backgroundColor: '#FFFFFF',
    borderColor: 'rgba(0, 0, 0, 0.08)',
  },
  badgeTextGents: {
    color: '#111216',
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  badgeLadies: {
    backgroundColor: '#FFFFFF',
    borderColor: 'rgba(0, 0, 0, 0.08)',
  },
  badgeTextLadies: {
    color: '#111216',
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  badgeRole: {
    backgroundColor: '#111216',
    borderColor: '#111216',
  },
  badgeTextRole: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  badgeText: {},

  // ── Menu Groups ──
  menuGroup: {
    marginBottom: 22,
    paddingHorizontal: 20,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    marginLeft: 2,
  },
  sectionBar: {
    width: 3,
    height: 14,
    borderRadius: 2,
    backgroundColor: '#111216',
    marginRight: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#4B5563',
    letterSpacing: 2.0,
    textTransform: 'uppercase',
  },

  // ── Card Containers ──
  menuCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.06)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
    overflow: 'hidden',
  },
  menuItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  menuItemIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 13,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  menuItemContent: {
    flex: 1,
  },
  menuItemTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#111216',
    letterSpacing: 0.1,
    marginBottom: 2,
  },
  menuItemDesc: {
    fontSize: 11.5,
    color: '#6E6E73',
    lineHeight: 15,
    fontWeight: '500',
  },
  menuDivider: {
    height: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.06)',
    marginHorizontal: 16,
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

  // ── Modal ──
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  modal: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.08)',
    borderBottomWidth: 0,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 10,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#111216',
    letterSpacing: 0.2,
  },
  modalSub: {
    fontSize: 13,
    color: '#6E6E73',
    marginBottom: 20,
    lineHeight: 18,
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    color: '#111216',
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#F2F2F7',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.10)',
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    color: '#111216',
    outlineStyle: 'none',
  },
  modalBtns: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  cancelBtn: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.10)',
    backgroundColor: '#F2F2F7',
    alignItems: 'center',
  },
  cancelText: {
    color: '#4B5563',
    fontWeight: '700',
    fontSize: 14,
  },
  saveBtn: {
    flex: 1,
    backgroundColor: '#111216',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14.5,
  },
});
