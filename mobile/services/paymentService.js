import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking, Platform } from 'react-native';
import { auth } from '../config/firebase';
import { PAYMENT_CONFIG } from '../config/paymentConfig';

const ALLOWED_UPI_SCHEMES = ['upi:', 'tez:', 'phonepe:', 'paytmmp:', 'bhim:'];

const entitlementKey = (idOrEmail) => `tushu_${String(idOrEmail || 'guest').toLowerCase().trim()}_entitlement_cache`;
const invoicesKey = (idOrEmail) => `tushu_${String(idOrEmail || 'guest').toLowerCase().trim()}_invoices_cache`;

/**
 * Safely retrieve Firebase Web Auth ID token OR active mobile session JWT
 */
export const getFirebaseIdToken = async () => {
  try {
    if (auth?.currentUser && typeof auth.currentUser.getIdToken === 'function') {
      return await auth.currentUser.getIdToken();
    }
  } catch (e) {
    console.warn('[paymentService] Could not fetch Firebase ID token:', e.message);
  }
  try {
    const storedFbToken = await AsyncStorage.getItem('tushu_firebase_id_token');
    if (storedFbToken) return storedFbToken;
    const mobileToken = await AsyncStorage.getItem('userToken');
    if (mobileToken) return mobileToken;
  } catch {}
  return null;
};

/**
 * Local Frame-1 Cache: Read active entitlement immediately on boot
 */
export const getCachedEntitlement = async (emailOrId) => {
  if (!emailOrId) return { isPremium: false, tier: 'FREE' };
  try {
    const raw = await AsyncStorage.getItem(entitlementKey(emailOrId));
    if (raw) return JSON.parse(raw);
  } catch {}
  return { isPremium: false, tier: 'FREE' };
};

export const saveCachedEntitlement = async (emailOrId, ent) => {
  if (!emailOrId || !ent) return;
  try {
    await AsyncStorage.setItem(entitlementKey(emailOrId), JSON.stringify(ent));
  } catch {}
};

/**
 * Local Frame-1 Cache: Read cached Cashfree invoices & refund replies
 */
export const getCachedInvoices = async (emailOrId) => {
  if (!emailOrId) return [];
  try {
    const raw = await AsyncStorage.getItem(invoicesKey(emailOrId));
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {}
  return [];
};

export const saveCachedInvoices = async (emailOrId, invoices) => {
  if (!emailOrId || !Array.isArray(invoices)) return;
  try {
    await AsyncStorage.setItem(invoicesKey(emailOrId), JSON.stringify(invoices));
  } catch {}
};

/**
 * Direct Firestore REST check for pro_entitlements/{emailLower}
 */
export const fetchFirestoreEntitlement = async (email) => {
  const emailLower = String(email || '').toLowerCase().trim();
  if (!emailLower) return null;

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${PAYMENT_CONFIG.firebaseProjectId}/databases/(default)/documents/pro_entitlements/${encodeURIComponent(emailLower)}`;
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(tid);
    if (!res.ok) return null;

    const doc = await res.json();
    const f = doc?.fields;
    if (!f) return null;

    const isPro = Boolean(f.isPro?.booleanValue || f.is_premium?.booleanValue);
    return {
      isPremium: isPro,
      tier: f.tier?.stringValue || (isPro ? 'LIFETIME' : 'FREE'),
      status: f.status?.stringValue || (isPro ? 'ACTIVE' : 'FREE'),
      orderId: f.orderId?.stringValue || null,
      activatedAt: f.activatedAt?.stringValue || null,
      revokedAt: f.revokedAt?.stringValue || null,
    };
  } catch {
    return null;
  }
};

/**
 * Create Cashfree Order via Vercel Backend
 */
export const createCashfreeCheckoutOrder = async ({ customerName, customerEmail, customerPhone, uid }) => {
  const res = await fetch(`${PAYMENT_CONFIG.vercelBaseUrl}/api/cashfree-create-order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerName: customerName || 'ChronaBook User',
      customerEmail: String(customerEmail || '').trim().toLowerCase(),
      customerPhone: String(customerPhone || '').replace(/\D/g, '').slice(-10),
      uid: uid || customerEmail,
      source: Platform.OS === 'web' ? 'web' : 'android_app',
    }),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || 'Unable to create Cashfree order.');
  }

  // Optimistically cache initial PENDING invoice locally
  const emailLower = String(customerEmail || '').trim().toLowerCase();
  const prev = await getCachedInvoices(emailLower);
  const newPending = {
    orderId: json.orderId,
    customerEmail: emailLower,
    customerName,
    amount: json.amount || PAYMENT_CONFIG.amount,
    planName: json.planName || PAYMENT_CONFIG.planName,
    status: 'PENDING',
    createdAt: new Date().toISOString(),
  };
  await saveCachedInvoices(emailLower, [newPending, ...prev.filter((i) => i.orderId !== json.orderId)]);
  return json;
};

/**
 * Verify specific order with Cashfree via Vercel Backend & update local caches
 */
export const verifyCashfreeOrder = async (orderId, email) => {
  const res = await fetch(
    `${PAYMENT_CONFIG.vercelBaseUrl}/api/cashfree-verify?order_id=${encodeURIComponent(orderId)}&email=${encodeURIComponent(email || '')}`
  );
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || 'Verification failed.');
  }

  const tx = json.transaction || {};
  const emailLower = String(tx.customerEmail || email || '').toLowerCase().trim();
  if (emailLower) {
    const prev = await getCachedInvoices(emailLower);
    const merged = [tx, ...prev.filter((i) => i.orderId !== orderId)];
    await saveCachedInvoices(emailLower, merged);

    const isPro = tx.status === 'PAID';
    await saveCachedEntitlement(emailLower, {
      isPremium: isPro,
      tier: isPro ? 'LIFETIME' : 'FREE',
      status: tx.status === 'REFUNDED' ? 'REVOKED_REFUNDED' : (isPro ? 'ACTIVE' : 'FREE'),
      orderId,
      activatedAt: tx.paymentTime || null,
      revokedAt: tx.refundedAt || null,
    });
  }
  return json;
};

/**
 * Background Async Sync: Checks Firestore entitlement + Cashfree recent refund status + Refund Tickets
 */
export const syncEntitlementAndInvoices = async (user) => {
  const emailLower = String(user?.email || '').toLowerCase().trim();
  const cacheKey = emailLower || user?.user_id;
  if (!cacheKey) return { isPremium: false, tier: 'FREE', invoices: [] };

  let latestEnt = await getCachedEntitlement(cacheKey);
  let latestInvoices = await getCachedInvoices(cacheKey);

  // 1. Check Vercel Admin-backed /api/check-entitlement (bypasses Firestore client rules & self-heals PENDING orders)
  if (emailLower) {
    try {
      const controller = new AbortController();
      const tid = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(
        `${PAYMENT_CONFIG.vercelBaseUrl}/api/check-entitlement?email=${encodeURIComponent(emailLower)}`,
        { signal: controller.signal }
      );
      clearTimeout(tid);
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.entitlement) {
          latestEnt = json.entitlement;
          await saveCachedEntitlement(cacheKey, latestEnt);
          if (Array.isArray(json.invoices)) {
            latestInvoices = json.invoices;
            await saveCachedInvoices(cacheKey, latestInvoices);
          }
        }
      }
    } catch (e) {
      console.warn('[paymentService] check-entitlement fallback:', e?.message || e);
    }
  }

  // 1b. Direct Firestore REST fallback if needed
  if (emailLower && !latestEnt?.isPremium) {
    const fsEnt = await fetchFirestoreEntitlement(emailLower);
    if (fsEnt) {
      latestEnt = fsEnt;
      await saveCachedEntitlement(cacheKey, latestEnt);
    }
  }

  // 2. Check /api/refund-request if Firebase ID token is available (fetches live invoices + admin replies)
  const idToken = await getFirebaseIdToken();
  if (idToken) {
    try {
      const controller = new AbortController();
      const tid = setTimeout(() => controller.abort(), 4500);
      const res = await fetch(`${PAYMENT_CONFIG.vercelBaseUrl}/api/refund-request`, {
        headers: { Authorization: `Bearer ${idToken}` },
        signal: controller.signal,
      });
      clearTimeout(tid);
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          if (Array.isArray(json.invoices)) {
            latestInvoices = json.invoices;
            await saveCachedInvoices(cacheKey, latestInvoices);
          }
          if (json.entitlement) {
            const isPro = Boolean(json.entitlement.isPro || json.entitlement.is_premium);
            latestEnt = {
              isPremium: isPro,
              tier: json.entitlement.tier || (isPro ? 'LIFETIME' : 'FREE'),
              status: json.entitlement.status || (isPro ? 'ACTIVE' : 'FREE'),
              orderId: json.entitlement.orderId || null,
              activatedAt: json.entitlement.activatedAt || null,
              revokedAt: json.entitlement.revokedAt || null,
            };
            await saveCachedEntitlement(cacheKey, latestEnt);
          }
        }
      }
    } catch (e) {
      console.warn('[paymentService] Background refund-request sync skipped:', e.message);
    }
  }

  // 3. Check Cashfree verify on the most recent PAID or PENDING order (detects Cashfree refunds promptly)
  const recentOrder = latestInvoices.find((i) => i.orderId && (i.status === 'PAID' || i.status === 'PENDING'));
  if (recentOrder?.orderId && emailLower) {
    try {
      const verified = await verifyCashfreeOrder(recentOrder.orderId, emailLower);
      if (verified?.status === 'REFUNDED') {
        latestEnt = { isPremium: false, tier: 'FREE', status: 'REVOKED_REFUNDED', orderId: recentOrder.orderId };
      } else if (verified?.status === 'PAID') {
        latestEnt = { isPremium: true, tier: 'LIFETIME', status: 'ACTIVE', orderId: recentOrder.orderId };
      }
      latestInvoices = await getCachedInvoices(emailLower);
    } catch {}
  }

  return {
    isPremium: Boolean(latestEnt?.isPremium),
    tier: latestEnt?.tier || (latestEnt?.isPremium ? 'LIFETIME' : 'FREE'),
    entitlement: latestEnt,
    invoices: latestInvoices,
  };
};

/**
 * Submit 7-Day Refund Request or Follow-Up Reply to Vercel Backend
 */
export const submitRefundRequest = async ({ orderId, reason, message, email }) => {
  const idToken = await getFirebaseIdToken();
  if (!idToken) {
    throw new Error('Please sign in to your account to submit a verified 7-day refund request.');
  }

  const res = await fetch(`${PAYMENT_CONFIG.vercelBaseUrl}/api/refund-request`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${idToken}`,
    },
    body: JSON.stringify({ orderId, reason, message }),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || 'Could not submit refund ticket.');
  }

  if (email) {
    const cached = await getCachedInvoices(email);
    const updated = cached.map((inv) =>
      inv.orderId === orderId
        ? { ...inv, refundRequestStatus: json.ticket?.status, refundReason: json.ticket?.reason, refundTicket: json.ticket }
        : inv
    );
    await saveCachedInvoices(email, updated);
  }
  return json;
};

/**
 * Route upi:// & intent:// deep links to native UPI apps safely
 * Strictly blocks Play Store (market:// or play.google.com) fallback redirects.
 */
export const openUpiDeepLinkSafely = async (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  const lower = trimmed.toLowerCase();

  // Never redirect users to Play Store fallback URLs
  if (lower.startsWith('market://') || lower.includes('play.google.com/store')) {
    return false;
  }

  let targetUrl = trimmed;

  // Convert Android intent:// URLs cleanly to upi:// while stripping browser_fallback_url
  if (lower.startsWith('intent://')) {
    try {
      const schemeMatch = trimmed.match(/scheme=([^;]+)/i);
      const scheme = schemeMatch ? schemeMatch[1] : 'upi';
      const pathPart = trimmed.replace(/^intent:\/\//i, '').split('#Intent')[0];
      targetUrl = `${scheme}://${pathPart}`;
    } catch {
      return false;
    }
  }

  const targetLower = targetUrl.toLowerCase();
  if (!ALLOWED_UPI_SCHEMES.some((s) => targetLower.startsWith(s))) {
    return false;
  }

  try {
    await Linking.openURL(targetUrl);
    return true;
  } catch (err) {
    // Fallback to generic upi://pay if a branded app scheme (tez://, phonepe://) isn't installed
    if (!targetLower.startsWith('upi://')) {
      const genericUrl = targetUrl.replace(/^[a-z0-9]+:\/\//i, 'upi://');
      try {
        await Linking.openURL(genericUrl);
        return true;
      } catch {}
    }
    console.warn('[UPI Router] Could not open native UPI app:', err.message);
    return false;
  }
};

export const getPaymentConfig = async () => PAYMENT_CONFIG;
