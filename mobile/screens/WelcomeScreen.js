import React, { useContext, useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  StatusBar,
  ActivityIndicator,
  Linking,
  Alert,
  AppState,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BookOpen, CheckSquare, ShieldCheck, Sparkles } from 'lucide-react-native';
import { C } from '../constants/theme';
import { PAYMENT_CONFIG } from '../config/paymentConfig';
import SecurityFooter from '../components/SecurityFooter';
import ParticleBackground from '../components/ParticleBackground';
import BrandLogo from '../components/BrandLogo';
import { GoogleIcon } from '../components/SocialIcons';
import { AuthContext } from '../context/AuthContext';
import { performSocialAuth } from '../services/socialAuthService';

const HIGHLIGHTS = [
  {
    icon: BookOpen,
    color: '#F0A500',
    title: 'Khata Book & Expense Ledger',
    desc: 'Track party balances, daily spends, budgets & EMIs offline-first.',
  },
  {
    icon: CheckSquare,
    color: '#34C759',
    title: 'Daily Planner & Family Hub',
    desc: 'Manage daily tasks, bills, medicines, birthdays & notices.',
  },
  {
    icon: ShieldCheck,
    color: '#007AFF',
    title: 'Encrypted Vault & Cloud Sync',
    desc: 'Biometric App Lock, private wallet & instant ₹5 Lifetime Pro sync.',
  },
];

function parseAuthDeepLink(url) {
  if (!url || typeof url !== 'string' || !url.startsWith('chronabook://auth')) return null;
  try {
    const queryIndex = url.indexOf('?');
    if (queryIndex === -1) return null;
    const params = new URLSearchParams(url.slice(queryIndex + 1));
    const email = (params.get('email') || '').trim().toLowerCase();
    if (!email) return null;
    return {
      idToken: params.get('idToken') || null,
      profile: {
        email,
        full_name: (params.get('name') || email.split('@')[0] || 'User').trim(),
        uid: params.get('uid') || '',
        photo: params.get('photo') || '',
        provider: 'google',
      },
    };
  } catch {
    return null;
  }
}

export default function WelcomeScreen() {
  const { socialLogin } = useContext(AuthContext);
  const [socialLoading, setSocialLoading] = useState(false);

  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0);
  const bottomInset = Math.max(insets.bottom, 16);

  const completeDeepLinkAuth = useCallback(async (url) => {
    const parsed = parseAuthDeepLink(url);
    if (!parsed) return;
    setSocialLoading(true);
    try {
      await socialLogin(parsed.idToken, parsed.profile);
    } catch (e) {
      Alert.alert('Sign-In Error', e?.message || 'Unable to complete Google Sign-In.');
    } finally {
      setSocialLoading(false);
    }
  }, [socialLogin]);

  useEffect(() => {
    Linking.getInitialURL().then((initialUrl) => {
      if (initialUrl) completeDeepLinkAuth(initialUrl);
    }).catch(() => {});

    const linkSub = Linking.addEventListener('url', ({ url }) => {
      completeDeepLinkAuth(url);
    });

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        setSocialLoading(false);
      }
    });

    return () => {
      linkSub?.remove();
      appStateSub?.remove();
    };
  }, [completeDeepLinkAuth]);

  const handleContinueWithGoogle = async () => {
    if (socialLoading) return;
    setSocialLoading(true);
    try {
      if (Platform.OS === 'web') {
        await performSocialAuth('Google', socialLogin);
        return;
      }

      const authPortalUrl = `${PAYMENT_CONFIG.vercelBaseUrl}/app-auth?auto=1`;
      await Linking.openURL(authPortalUrl);
    } catch (err) {
      setSocialLoading(false);
      Alert.alert(
        'Google Sign-In Unavailable',
        err?.message || 'Could not open Google account chooser. Please check your internet connection and Chrome browser.'
      );
    }
  };

  return (
    <View style={styles.safeArea}>
      <ParticleBackground />
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingTop: topInset + 22, paddingBottom: bottomInset + 10 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Hero Promotion */}
        <View style={styles.hero}>
          <BrandLogo size={92} isPro={false} style={{ marginBottom: 16 }} />
          <View style={styles.welcomeBadge}>
            <Sparkles size={13} color={C.gold} />
            <Text style={styles.welcomeBadgeText}>WELCOME TO CHRONABOOK</Text>
          </View>
          <Text style={styles.title}>ChronaBook</Text>
          <Text style={styles.tagline}>Your Time. Your Ledger. Your Life.</Text>
          <Text style={styles.promoSub}>
            One unified workspace for your daily Khata, expenses, tasks, family reminders &amp; private vault.
          </Text>
        </View>

        {/* App Value Promotion Cards */}
        <View style={styles.featureList}>
          {HIGHLIGHTS.map((item, idx) => (
            <View key={idx} style={styles.featureCard}>
              <View
                style={[
                  styles.featureIconWrap,
                  { backgroundColor: item.color + '18', borderColor: item.color + '40' },
                ]}
              >
                <item.icon size={20} color={item.color} strokeWidth={2.1} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.featureTitle}>{item.title}</Text>
                <Text style={styles.featureDesc}>{item.desc}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Single Clean Action: Continue with Google */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.googleBtn, socialLoading && { opacity: 0.72 }]}
            activeOpacity={0.86}
            disabled={socialLoading}
            onPress={handleContinueWithGoogle}
          >
            <View style={styles.googleBtnContent}>
              {socialLoading ? (
                <ActivityIndicator size="small" color="#000000" style={{ marginRight: 10 }} />
              ) : (
                <View style={styles.googleIconBox}>
                  <GoogleIcon size={22} />
                </View>
              )}
              <Text style={styles.googleBtnText}>
                {socialLoading ? 'Opening Google Accounts...' : 'Continue with Google'}
              </Text>
            </View>
          </TouchableOpacity>
          <Text style={styles.helperCaption}>
            Automatically detects Google accounts on your device — no password needed
          </Text>
        </View>

        <SecurityFooter style={{ marginTop: 14 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#06080D',
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 22,
    justifyContent: 'space-between',
  },
  hero: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 18,
  },
  welcomeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(240, 165, 0, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(240, 165, 0, 0.35)',
    marginBottom: 12,
  },
  welcomeBadgeText: {
    color: C.gold,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  tagline: {
    fontSize: 15,
    color: C.gold,
    textAlign: 'center',
    fontWeight: '600',
    marginBottom: 8,
  },
  promoSub: {
    fontSize: 13.5,
    color: '#D0D0D0',
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 310,
  },
  featureList: {
    gap: 10,
    marginVertical: 14,
  },
  featureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: 'rgba(17, 21, 30, 0.85)',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  featureIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTitle: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
    marginBottom: 2,
  },
  featureDesc: {
    color: '#8E8E93',
    fontSize: 12.5,
    lineHeight: 17,
  },
  actions: {
    width: '100%',
    paddingTop: 10,
    paddingBottom: 6,
  },
  googleBtn: {
    width: '100%',
    minHeight: 54,
    borderRadius: 18,
    backgroundColor: C.gold,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: C.gold,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 5,
    paddingHorizontal: 18,
  },
  googleBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleIconBox: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  googleBtnText: {
    color: '#000000',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  helperCaption: {
    color: '#8E8E93',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 10,
  },
});
