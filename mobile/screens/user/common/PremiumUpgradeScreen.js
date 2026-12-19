import React, { useState, useContext, useEffect, useRef } from 'react';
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
  AppState,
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
  createCashfreeCheckoutOrder,
  verifyCashfreeOrder,
  openUpiDeepLinkSafely,
} from '../../../services/paymentService';

let CFPaymentGatewayService = null;
let CFEnvironment = null;
let CFSession = null;
let CFDropCheckoutPayment = null;
let CFPaymentComponentBuilder = null;
let CFPaymentModes = null;
let CFThemeBuilder = null;

if (Platform.OS !== 'web') {
  try {
    const cfSdk = require('react-native-cashfree-pg-sdk');
    const cfContract = require('cashfree-pg-api-contract');
    CFPaymentGatewayService = cfSdk.CFPaymentGatewayService;
    CFEnvironment = cfContract.CFEnvironment;
    CFSession = cfContract.CFSession;
    CFDropCheckoutPayment = cfContract.CFDropCheckoutPayment;
    CFPaymentComponentBuilder = cfContract.CFPaymentComponentBuilder;
    CFPaymentModes = cfContract.CFPaymentModes;
    CFThemeBuilder = cfContract.CFThemeBuilder;
  } catch (e) {
    CFPaymentGatewayService = null;
  }
}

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
  const [paying, setPaying] = useState(false);
  const [checkoutUrl, setCheckoutUrl] = useState(null);
  const awaitingBrowserPaymentRef = useRef(false);

  const isAlreadyPremium = Boolean(user?.is_premium);
  const amount = PAYMENT_CONFIG.amount || 5;

  useEffect(() => {
    if (Platform.OS === 'web' || !CFPaymentGatewayService?.setCallback) return;

    CFPaymentGatewayService.setCallback({
      onVerify: async (orderID) => {
        setPaying(true);
        try {
          const res = await verifyCashfreeOrder(orderID, user?.email);
          if (res?.status === 'PAID') {
            await activateLifetimePremium({ orderId: orderID, activatedAt: new Date().toISOString() });
            Alert.alert('🎉 Lifetime VIP Activated!', `Order ${orderID} verified via Cashfree PG. All Premium tools & Pro Logo are now unlocked!`);
          } else {
            await refreshEntitlement();
            Alert.alert('Payment Status', `Order ${orderID} status: ${res?.status || 'PENDING'}.`);
          }
        } catch (err) {
          Alert.alert('Verification', err?.message || 'Unable to verify order right now. Tap Sync to refresh.');
        } finally {
          setPaying(false);
        }
      },
      onError: (error, orderID) => {
        setPaying(false);
        const msg = error?.message || error?.getMessage?.() || 'Payment was cancelled or could not be completed.';
        Alert.alert('Payment Incomplete', msg);
      },
    });

    return () => {
      try {
        CFPaymentGatewayService.removeCallback?.();
      } catch {}
    };
  }, [user?.email, activateLifetimePremium, refreshEntitlement]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', async (nextState) => {
      if (nextState === 'active' && awaitingBrowserPaymentRef.current) {
        awaitingBrowserPaymentRef.current = false;
        setLoading(true);
        try {
          const synced = await refreshEntitlement();
          if (synced?.isPremium) {
            Alert.alert('🎉 Lifetime VIP Activated!', 'Your payment is verified and all Premium features + Pro Logo are now unlocked!');
          }
        } catch {}
        setLoading(false);
      }
    });
    return () => sub?.remove?.();
  }, [refreshEntitlement]);

  const buildCheckoutUrl = () => {
    const cleanPhone = String(user?.phone || '').replace(/\D/g, '').slice(-10);
    const qs = new URLSearchParams({
      email: (user?.email || '').trim().toLowerCase(),
      name: user?.full_name || 'ChronaBook User',
      uid: user?.user_id || user?.email || 'user',
      source: 'android_app',
      ...(cleanPhone.length === 10 ? { phone: cleanPhone } : {}),
    });
    return `${PAYMENT_CONFIG.vercelBaseUrl}/pay?${qs.toString()}`;
  };

  const handleOpenCashfreeCheckout = async () => {
    if (paying) return;
    const cleanEmail = String(user?.email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      Alert.alert('Account Required', 'Please sign in with a valid email account before upgrading.');
      return;
    }

    // 100% In-App Native Cashfree Android SDK Checkout
    if (Platform.OS !== 'web' && CFPaymentGatewayService && CFSession && CFEnvironment) {
      setPaying(true);
      try {
        const cleanPhone = String(user?.phone || '').replace(/\D/g, '').slice(-10);
        const order = await createCashfreeCheckoutOrder({
          customerName: user?.full_name || 'ChronaBook User',
          customerEmail: cleanEmail,
          customerPhone: cleanPhone.length === 10 ? cleanPhone : '9999999999',
          uid: user?.user_id || cleanEmail,
        });

        const cfEnv = order?.env === 'sandbox' ? CFEnvironment.SANDBOX : CFEnvironment.PRODUCTION;
        const session = new CFSession(order.paymentSessionId, order.orderId, cfEnv);

        if (CFDropCheckoutPayment && CFPaymentComponentBuilder && CFPaymentModes && CFThemeBuilder && CFPaymentGatewayService.doPayment) {
          const paymentModes = new CFPaymentComponentBuilder()
            .add(CFPaymentModes.UPI)
            .add(CFPaymentModes.CARD)
            .add(CFPaymentModes.NB)
            .add(CFPaymentModes.WALLET)
            .build();
          const theme = new CFThemeBuilder()
            .setNavigationBarBackgroundColor('#111216')
            .setNavigationBarTextColor('#FFFFFF')
            .setButtonBackgroundColor('#111216')
            .setButtonTextColor('#FFFFFF')
            .setPrimaryTextColor('#111216')
            .setSecondaryTextColor('#6B7280')
            .build();
          const dropPayment = new CFDropCheckoutPayment(session, paymentModes, theme);
          CFPaymentGatewayService.doPayment(dropPayment);
        } else {
          CFPaymentGatewayService.doWebPayment(session);
        }
        return;
      } catch (err) {
        setPaying(false);
        Alert.alert('Checkout Error', err?.message || 'Unable to start Cashfree payment.');
        return;
      }
    }

    // Web / Fallback
    const url = buildCheckoutUrl();
    awaitingBrowserPaymentRef.current = true;
    try {
      await Linking.openURL(url);
    } catch {
      awaitingBrowserPaymentRef.current = false;
      if (Platform.OS !== 'web' && NativeWebView) {
        setCheckoutUrl(url);
      } else {
        Alert.alert('Checkout URL', `Open in browser:\n${url}`);
      }
    }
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
          <ChevronLeft size={22} color="#111216" strokeWidth={2.2} />
        </TouchableOpacity>
        <View style={s.topBarTitles}>
          <Text style={s.headerTitle}>Lifetime Premium</Text>
          <Text style={s.headerSubtitle}>Cashfree PG • ₹{amount} One-Time</Text>
        </View>
        <TouchableOpacity style={s.restoreBtn} onPress={handleRestore} disabled={loading} activeOpacity={0.75}>
          {loading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <RefreshCw size={15} color="#FFFFFF" />
              <Text style={s.restoreBtnText}>Sync</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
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
              <TouchableOpacity
                style={[s.payBtn, paying && { opacity: 0.7 }]}
                onPress={handleOpenCashfreeCheckout}
                disabled={paying}
                activeOpacity={0.85}
              >
                {paying ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Lock size={16} color="#FFFFFF" />
                )}
                <Text style={s.payBtnText}>
                  {paying ? 'Opening Cashfree...' : `Pay ₹${amount} via Cashfree PG`}
                </Text>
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
                <CheckCircle2 size={18} color="#111216" />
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
            <ReceiptText size={20} color="#111216" />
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
        <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
          <View style={[s.webHeader, { paddingTop: topInset + 10 }]}>
            <Text style={s.webTitle}>Cashfree Secure Checkout</Text>
            <TouchableOpacity
              onPress={() => {
                setCheckoutUrl(null);
                refreshEntitlement();
              }}
              style={s.webCloseBtn}
            >
              <X size={18} color="#111216" />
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
              style={{ flex: 1, backgroundColor: '#FFFFFF' }}
            />
          )}
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F5F7' },
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 12,
    backgroundColor: 'rgba(245, 245, 247, 0.96)',
    borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.06)',
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)',
    alignItems: 'center', justifyContent: 'center',
  },
  topBarTitles: { alignItems: 'center' },
  headerTitle: { color: '#111216', fontSize: 17, fontWeight: '700' },
  headerSubtitle: { color: '#6E6E73', fontSize: 12 },
  restoreBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: '#111216',
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, minHeight: 34,
  },
  restoreBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  scroll: { padding: 16, paddingBottom: 40 },
  activePremCard: {
    backgroundColor: '#111216', borderRadius: 18, padding: 22, alignItems: 'center',
    marginBottom: 18,
  },
  activePremIconWrap: {
    width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  activePremTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '700', marginBottom: 6 },
  activePremSub: { color: '#9CA3AF', fontSize: 13.5, textAlign: 'center', lineHeight: 20, marginBottom: 14 },
  activePremBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999,
  },
  activePremBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  heroCard: {
    backgroundColor: '#111216', borderRadius: 20, padding: 20,
    marginBottom: 16, alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.14, shadowRadius: 14, elevation: 5,
  },
  heroCrownBadge: {
    width: 52, height: 52, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 10,
  },
  heroPlanName: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', marginBottom: 8 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 8 },
  priceSymbol: { color: '#FFFFFF', fontSize: 22, fontWeight: '700', marginRight: 2 },
  priceAmount: { color: '#FFFFFF', fontSize: 38, fontWeight: '800', letterSpacing: -1 },
  oneTimePill: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, marginLeft: 10,
  },
  oneTimePillText: { color: '#111216', fontSize: 10.5, fontWeight: '800' },
  heroTagline: { color: '#9CA3AF', fontSize: 13, textAlign: 'center', lineHeight: 19 },
  checkoutCard: {
    backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18,
    borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)', marginBottom: 20,
    shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.04, shadowRadius: 10, elevation: 2,
  },
  checkoutTitle: { color: '#111216', fontSize: 16.5, fontWeight: '700', marginBottom: 4 },
  checkoutSub: { color: '#6E6E73', fontSize: 12.5, marginBottom: 12 },
  phoneInput: {
    backgroundColor: '#F2F2F7', borderRadius: 14, borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)', color: '#111216', fontSize: 14,
    paddingHorizontal: 14, height: 46, marginBottom: 12,
  },
  payBtn: {
    backgroundColor: '#111216', borderRadius: 16, minHeight: 48,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  payBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  shieldRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 12 },
  shieldText: { color: '#16A34A', fontSize: 11.5, fontWeight: '600' },
  featuresBlock: { marginBottom: 16 },
  sectionHeader: { color: '#6E6E73', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, marginBottom: 10, marginLeft: 4 },
  featuresCard: {
    backgroundColor: '#FFFFFF', borderRadius: 18, padding: 16,
    borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)', gap: 14,
  },
  featureRow: { flexDirection: 'row', alignItems: 'flex-start' },
  featureTitle: { color: '#111216', fontSize: 14.5, fontWeight: '700' },
  featureDesc: { color: '#6E6E73', fontSize: 12.5, marginTop: 2, lineHeight: 17 },
  invoiceLinkCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFFFFF', borderRadius: 18, padding: 16,
    borderWidth: 1, borderColor: 'rgba(0, 0, 0, 0.08)', minHeight: 56,
  },
  invoiceIcon: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: '#F2F2F7',
    alignItems: 'center', justifyContent: 'center',
  },
  invoiceTitle: { color: '#111216', fontSize: 15, fontWeight: '700' },
  invoiceSub: { color: '#6E6E73', fontSize: 12.5, marginTop: 2 },
  webHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.08)',
  },
  webTitle: { color: '#111216', fontSize: 16, fontWeight: '700' },
  webCloseBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: '#F2F2F7',
  },
  webCloseText: { color: '#111216', fontSize: 13, fontWeight: '600' },
});
