import React, { useState, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
  Modal,
  Linking,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Crown,
  CheckCircle2,
  ShieldCheck,
  RefreshCw,
  ReceiptText,
  ExternalLink,
  X,
  Lock,
  ChevronLeft,
} from 'lucide-react-native';
import ParticleBackground from '../../../components/ParticleBackground';
import SecurityFooter from '../../../components/SecurityFooter';
import BrandLogo from '../../../components/BrandLogo';
import { C } from '../../../constants/theme';
import { AuthContext } from '../../../context/AuthContext';
import { PAYMENT_CONFIG } from '../../../config/paymentConfig';
import {
  verifyCashfreeOrder,
  openUpiDeepLinkSafely,
} from '../../../services/paymentService';

let NativeWebView = null;
if (Platform.OS !== 'web') {
  try {
    NativeWebView = require('react-native-webview').WebView;
  } catch (e) {
    NativeWebView = null;
  }
}

// Clean Mobile Chrome User-Agent with "; wv" explicitly stripped so UPI / NetBanking gateways function reliably
const CLEAN_MOBILE_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

export default function PremiumUpgradeScreen({ navigation }) {
  const { user, activateLifetimePremium, refreshEntitlement } = useContext(AuthContext);

  const [phone, setPhone] = useState(user?.phone || '');
  const [loading, setLoading] = useState(false);
  const [checkoutUrl, setCheckoutUrl] = useState(null);

  const isAlreadyPremium = Boolean(user?.is_premium);
  const amount = PAYMENT_CONFIG.amount || 5;

  const buildCheckoutUrl = () => {
    const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
    const qs = new URLSearchParams({
      email: (user?.email || '').trim().toLowerCase(),
      name: user?.full_name || 'ChronaBook User',
      uid: user?.user_id || user?.email || 'user',
      source: 'app',
      ...(cleanPhone.length === 10 ? { phone: cleanPhone } : {}),
    });
    return `${PAYMENT_CONFIG.vercelBaseUrl}/?${qs.toString()}#pro-plan`;
  };

  const handleOpenCashfreeCheckout = () => {
    const url = buildCheckoutUrl();
    if (Platform.OS === 'web' || !NativeWebView) {
      Linking.openURL(url).catch(() => {
        Alert.alert('Checkout URL', `Open in browser:\n${url}`);
      });
      return;
    }
    setCheckoutUrl(url);
  };

  const handleRestore = async () => {
    setLoading(true);
    try {
      const synced = await refreshEntitlement();
      if (synced?.isPremium) {
        Alert.alert('Restored!', 'Your Lifetime Premium access is active and synced from Cloud Firestore.');
      } else {
        Alert.alert(
          'No Active Plan Found',
          'We could not find an active Lifetime VIP entitlement for this email. If you recently completed payment, pull down to refresh inside Invoices & Refunds.'
        );
      }
    } catch {
      Alert.alert('Sync Error', 'Unable to reach verification server. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleWebViewNavigation = (request) => {
    const url = request?.url || '';
    const lower = url.toLowerCase();

    // Route upi:// & intent:// deep links directly to native UPI apps, blocking Play Store fallbacks
    if (
      lower.startsWith('upi://') ||
      lower.startsWith('tez://') ||
      lower.startsWith('phonepe://') ||
      lower.startsWith('paytmmp://') ||
      lower.startsWith('bhim://') ||
      lower.startsWith('intent://') ||
      lower.startsWith('market://') ||
      lower.includes('play.google.com/store')
    ) {
      openUpiDeepLinkSafely(url);
      return false;
    }

    // Detect Cashfree return_url with order_id
    if (url.includes('order_id=')) {
      try {
        const parsed = new URL(url);
        const orderId = parsed.searchParams.get('order_id');
        if (orderId) {
          verifyCashfreeOrder(orderId, user?.email)
            .then((res) => {
              if (res?.status === 'PAID') {
                activateLifetimePremium({ orderId, activatedAt: new Date().toISOString() });
                setCheckoutUrl(null);
                Alert.alert('🎉 Lifetime VIP Activated!', `Order ${orderId} verified via Cashfree PG.`);
              }
            })
            .catch(() => {});
        }
      } catch {}
    }
    return true;
  };

  const handleWebViewMessage = async (event) => {
    try {
      const data = JSON.parse(event?.nativeEvent?.data || '{}');
      if (data.type === 'CASHFREE_PAID' && data.orderId) {
        await activateLifetimePremium({ orderId: data.orderId, activatedAt: new Date().toISOString() });
        setCheckoutUrl(null);
        Alert.alert('🎉 Lifetime VIP Activated!', 'Your payment is verified and synced across devices.');
      }
    } catch {}
  };

  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0);

  return (
    <View style={s.safe}>
      <ParticleBackground />

      <View style={[s.topBar, { paddingTop: topInset + 10 }]}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={s.backBtn}
          activeOpacity={0.75}
        >
          <ChevronLeft size={22} color="#FFFFFF" strokeWidth={2.2} />
        </TouchableOpacity>
        <View style={s.topBarTitles}>
          <Text style={s.headerTitle}>Lifetime Premium</Text>
          <Text style={s.headerSubtitle}>Cashfree PG • ₹{amount} One-Time</Text>
        </View>
        <TouchableOpacity style={s.restoreBtn} onPress={handleRestore} disabled={loading} activeOpacity={0.75}>
          {loading ? (
            <ActivityIndicator size="small" color={C.gold} />
          ) : (
            <>
              <RefreshCw size={15} color={C.gold} />
              <Text style={s.restoreBtnText}>Sync</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        {isAlreadyPremium ? (
          <View style={s.activePremCard}>
            <BrandLogo size={64} isPro style={{ marginBottom: 12 }} />
            <Text style={s.activePremTitle}>👑 Lifetime VIP Active</Text>
            <Text style={s.activePremSub}>
              All 22+ modules, AES-256 Private Wallet, Biometric App Lock, Cloud Sync & Export Reports are permanently unlocked.
            </Text>
            <View style={s.activePremBadge}>
              <CheckCircle2 size={15} color="#34C759" />
              <Text style={s.activePremBadgeText}>VERIFIED LIFETIME ENTITLEMENT</Text>
            </View>
          </View>
        ) : (
          <>
            <View style={s.heroCard}>
              <BrandLogo size={60} isPro style={{ marginBottom: 12 }} />
              <Text style={s.heroPlanName}>{PAYMENT_CONFIG.planName}</Text>
              <View style={s.priceRow}>
                <Text style={s.priceSymbol}>₹</Text>
                <Text style={s.priceAmount}>{amount}</Text>
                <View style={s.oneTimePill}>
                  <Text style={s.oneTimePillText}>ONE-TIME ONLY</Text>
                </View>
              </View>
              <Text style={s.heroTagline}>
                Pay once via Cashfree PG (UPI, GPay, PhonePe, Paytm, Cards). 7-day satisfaction refund policy included.
              </Text>
            </View>

            <View style={s.checkoutCard}>
              <Text style={s.checkoutTitle}>Instant Cashfree Checkout</Text>
              <Text style={s.checkoutSub}>
                Linked Email: {user?.email || 'Sign in to link account'}
              </Text>
              <TextInput
                style={s.phoneInput}
                placeholder="10-digit Mobile Number (optional pre-fill)"
                placeholderTextColor="#636366"
                keyboardType="phone-pad"
                maxLength={10}
                value={phone}
                onChangeText={setPhone}
              />
              <TouchableOpacity
                style={s.payBtn}
                onPress={handleOpenCashfreeCheckout}
                activeOpacity={0.85}
              >
                <Lock size={16} color="#000000" />
                <Text style={s.payBtnText}>Pay ₹{amount} via Cashfree PG</Text>
                <ExternalLink size={15} color="#000000" />
              </TouchableOpacity>
              <View style={s.shieldRow}>
                <ShieldCheck size={14} color="#34C759" />
                <Text style={s.shieldText}>Secured by Cashfree PG 2023-08-01 & Cloud Firestore</Text>
              </View>
            </View>
          </>
        )}

        {/* Included Features */}
        <View style={s.featuresBlock}>
          <Text style={s.sectionHeader}>WHAT'S INCLUDED IN LIFETIME PREMIUM</Text>
          <View style={s.featuresCard}>
            {PAYMENT_CONFIG.features.map((item, idx) => (
              <View key={item.id || idx} style={s.featureRow}>
                <CheckCircle2 size={18} color={C.gold} />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={s.featureTitle}>{item.title}</Text>
                  <Text style={s.featureDesc}>{item.desc}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* In-App Invoice & 7-Day Refund Navigation */}
        <TouchableOpacity
          style={s.invoiceLinkCard}
          onPress={() => navigation.navigate('InvoiceRefund')}
          activeOpacity={0.82}
        >
          <View style={s.invoiceIcon}>
            <ReceiptText size={20} color={C.gold} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={s.invoiceTitle}>Invoices & 7-Day Refund Support</Text>
            <Text style={s.invoiceSub}>View receipts, submit refund tickets & read live admin replies</Text>
          </View>
        </TouchableOpacity>

        <SecurityFooter style={{ marginTop: 24 }} />
      </ScrollView>

      {/* Cashfree WebView Checkout Modal (with "; wv" stripped & safe UPI routing) */}
      <Modal
        visible={Boolean(checkoutUrl)}
        animationType="slide"
        onRequestClose={() => setCheckoutUrl(null)}
      >
        <View style={{ flex: 1, backgroundColor: '#06080D' }}>
          <View style={[s.webHeader, { paddingTop: topInset + 10 }]}>
            <Text style={s.webTitle}>Cashfree Secure Checkout</Text>
            <TouchableOpacity
              onPress={() => {
                setCheckoutUrl(null);
                refreshEntitlement();
              }}
              style={s.webCloseBtn}
            >
              <X size={18} color="#FFFFFF" />
              <Text style={s.webCloseText}>Close</Text>
            </TouchableOpacity>
          </View>
          {checkoutUrl && NativeWebView && (
            <NativeWebView
              source={{ uri: checkoutUrl }}
              userAgent={CLEAN_MOBILE_USER_AGENT}
              originWhitelist={['*']}
              javaScriptEnabled
              domStorageEnabled
              thirdPartyCookiesEnabled
              sharedCookiesEnabled
              setSupportMultipleWindows={false}
              mixedContentMode="compatibility"
              onShouldStartLoadWithRequest={handleWebViewNavigation}
              onMessage={handleWebViewMessage}
              style={{ flex: 1, backgroundColor: '#06080D' }}
            />
          )}
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#06080D' },
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center', justifyContent: 'center',
  },
  topBarTitles: { alignItems: 'center' },
  headerTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  headerSubtitle: { color: '#636366', fontSize: 12 },
  restoreBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: 'rgba(240,165,0,0.12)', borderWidth: 1, borderColor: 'rgba(240,165,0,0.3)',
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, minHeight: 34,
  },
  restoreBtnText: { color: C.gold, fontSize: 12, fontWeight: '700' },
  scroll: { padding: 16, paddingBottom: 40 },
  activePremCard: {
    backgroundColor: 'rgba(17, 21, 30, 0.85)', borderRadius: 18, padding: 22, alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(52, 199, 89, 0.35)', marginBottom: 18,
  },
  activePremIconWrap: {
    width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(240,165,0,0.14)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  activePremTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '700', marginBottom: 6 },
  activePremSub: { color: '#D0D0D0', fontSize: 13.5, textAlign: 'center', lineHeight: 20, marginBottom: 14 },
  activePremBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(52,199,89,0.15)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999,
  },
  activePremBadgeText: { color: '#34C759', fontSize: 11, fontWeight: '700' },
  heroCard: {
    backgroundColor: 'rgba(17, 21, 30, 0.85)', borderRadius: 18, padding: 20,
    borderWidth: 1, borderColor: 'rgba(240, 165, 0, 0.35)', marginBottom: 16, alignItems: 'center',
  },
  heroCrownBadge: {
    width: 52, height: 52, borderRadius: 16, backgroundColor: 'rgba(240,165,0,0.14)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 10,
  },
  heroPlanName: { color: '#FFFFFF', fontSize: 20, fontWeight: '700', marginBottom: 8 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 8 },
  priceSymbol: { color: C.gold, fontSize: 22, fontWeight: '700', marginRight: 2 },
  priceAmount: { color: '#FFFFFF', fontSize: 38, fontWeight: '700', letterSpacing: -1 },
  oneTimePill: {
    backgroundColor: 'rgba(52,199,89,0.16)', borderWidth: 1, borderColor: 'rgba(52,199,89,0.35)',
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, marginLeft: 10,
  },
  oneTimePillText: { color: '#34C759', fontSize: 10.5, fontWeight: '700' },
  heroTagline: { color: '#8E8E93', fontSize: 13, textAlign: 'center', lineHeight: 19 },
  checkoutCard: {
    backgroundColor: 'rgba(17, 21, 30, 0.85)', borderRadius: 18, padding: 18,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', marginBottom: 20,
  },
  checkoutTitle: { color: '#FFFFFF', fontSize: 16.5, fontWeight: '700', marginBottom: 4 },
  checkoutSub: { color: '#636366', fontSize: 12.5, marginBottom: 12 },
  phoneInput: {
    backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 14, borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)', color: '#FFFFFF', fontSize: 14,
    paddingHorizontal: 14, height: 46, marginBottom: 12,
  },
  payBtn: {
    backgroundColor: C.gold, borderRadius: 16, minHeight: 48,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  payBtnText: { color: '#000000', fontSize: 15, fontWeight: '700' },
  shieldRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 12 },
  shieldText: { color: '#34C759', fontSize: 11.5, fontWeight: '500' },
  featuresBlock: { marginBottom: 16 },
  sectionHeader: { color: '#636366', fontSize: 11, fontWeight: '600', letterSpacing: 0.6, marginBottom: 10, marginLeft: 4 },
  featuresCard: {
    backgroundColor: 'rgba(17, 21, 30, 0.85)', borderRadius: 18, padding: 16,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', gap: 14,
  },
  featureRow: { flexDirection: 'row', alignItems: 'flex-start' },
  featureTitle: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '600' },
  featureDesc: { color: '#636366', fontSize: 12.5, marginTop: 2, lineHeight: 17 },
  invoiceLinkCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(17, 21, 30, 0.85)', borderRadius: 18, padding: 16,
    borderWidth: 1, borderColor: 'rgba(240, 165, 0, 0.3)', minHeight: 56,
  },
  invoiceIcon: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(240,165,0,0.14)',
    alignItems: 'center', justifyContent: 'center',
  },
  invoiceTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  invoiceSub: { color: '#636366', fontSize: 12.5, marginTop: 2 },
  webHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  webTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  webCloseBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.08)',
  },
  webCloseText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
});
