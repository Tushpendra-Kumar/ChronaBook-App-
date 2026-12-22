const crypto = require('crypto');
const { getFirebaseAdmin, FieldValue, PLAN_NAME, PRICE_INR } = require('./firebaseAdmin');

const CASHFREE_API_VERSION = '2023-08-01';
const ACTIVE_REFUND_STATUSES = new Set(['SUCCESS', 'PENDING', 'PENDING_APPROVAL', 'ONHOLD']);

function getCashfreeConfig() {
  const appId = (
    process.env.CASHFREE_APP_ID ||
    process.env.CASHFREE_CLIENT_ID ||
    process.env.CASHFREE_APPID ||
    process.env.APP_ID ||
    process.env.AppID ||
    ''
  ).trim();
  const secretKey = (
    process.env.CASHFREE_SECRET_KEY ||
    process.env.CASHFREE_CLIENT_SECRET ||
    process.env.CASHFREE_APP_SECRET ||
    process.env.CASHFREE_SECRET ||
    process.env.CASHFREE_PG_SECRET_KEY ||
    process.env.CF_SECRET_KEY ||
    process.env.CASHFREE_API_KEY ||
    process.env.SECRET_KEY ||
    process.env.SecretKey ||
    ''
  ).trim();
  const env = (process.env.CASHFREE_ENV || 'production').toLowerCase().trim() === 'sandbox'
    ? 'sandbox'
    : 'production';
  const baseUrl = env === 'sandbox'
    ? 'https://sandbox.cashfree.com/pg'
    : 'https://api.cashfree.com/pg';

  if (!appId || !secretKey) {
    const missing = [!appId && 'CASHFREE_APP_ID', !secretKey && 'CASHFREE_SECRET_KEY'].filter(Boolean).join(' & ');
    const err = new Error(`Cashfree credentials (${missing}) are not configured in Vercel Environment Variables.`);
    err.statusCode = 500;
    throw err;
  }
  return { appId, secretKey, env, baseUrl };
}

async function cashfreeRequest(path, { method = 'GET', body = null } = {}) {
  const { appId, secretKey, baseUrl } = getCashfreeConfig();
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'x-api-version': CASHFREE_API_VERSION,
      'x-client-id': appId,
      'x-client-secret': secretKey,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    const err = new Error(json.message || `Cashfree PG error (${res.status})`);
    err.statusCode = res.status;
    err.cashfree = json;
    throw err;
  }
  return json;
}

async function createCashfreeOrder(payload) {
  return cashfreeRequest('/orders', { method: 'POST', body: payload });
}

async function getCashfreeOrder(orderId) {
  return cashfreeRequest(`/orders/${encodeURIComponent(orderId)}`);
}

async function getCashfreeOrderPayments(orderId) {
  const res = await cashfreeRequest(`/orders/${encodeURIComponent(orderId)}/payments`);
  return Array.isArray(res) ? res : [];
}

async function getCashfreeOrderRefunds(orderId) {
  try {
    const res = await cashfreeRequest(`/orders/${encodeURIComponent(orderId)}/refunds`);
    return Array.isArray(res) ? res : [];
  } catch (e) {
    if (e.statusCode === 404) return [];
    throw e;
  }
}

async function createCashfreeRefund(orderId, { refundAmount, refundId, refundNote = 'Customer 7-day refund request' }) {
  return cashfreeRequest(`/orders/${encodeURIComponent(orderId)}/refunds`, {
    method: 'POST',
    body: {
      refund_amount: Number(refundAmount),
      refund_id: refundId,
      refund_note: refundNote,
    },
  });
}

function verifyCashfreeWebhookSignature(rawBody, signature, timestamp) {
  const { secretKey } = getCashfreeConfig();
  if (!signature || !timestamp || !rawBody) return false;
  const payload = `${timestamp}${rawBody}`;
  const expected = crypto.createHmac('sha256', secretKey).update(payload).digest('base64');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

function resolveCanonicalStatus(existingStatus, orderData, payments = [], refunds = []) {
  const activeRefund = refunds.find((r) => ACTIVE_REFUND_STATUSES.has(String(r.refund_status || '').toUpperCase()));
  if (activeRefund) {
    return {
      status: 'REFUNDED',
      activeRefund,
      latestPayment: payments.find((p) => String(p.payment_status || '').toUpperCase() === 'SUCCESS') || payments[0] || null,
    };
  }

  const paidPayment = payments.find((p) => String(p.payment_status || '').toUpperCase() === 'SUCCESS');
  const orderStatus = String(orderData?.order_status || '').toUpperCase();

  let computed = 'PENDING';
  if (orderStatus === 'PAID' || paidPayment) {
    computed = 'PAID';
  } else if (orderStatus === 'EXPIRED' || orderStatus === 'TERMINATED' || orderStatus === 'CANCELLED') {
    computed = 'EXPIRED';
  } else if (payments.some((p) => ['FAILED', 'USER_DROPPED', 'CANCELLED'].includes(String(p.payment_status || '').toUpperCase()))) {
    computed = 'FAILED';
  }

  // Never downgrade PAID or REFUNDED back to PENDING or FAILED
  const prev = String(existingStatus || '').toUpperCase();
  if (prev === 'REFUNDED') {
    computed = 'REFUNDED';
  } else if (prev === 'PAID' && (computed === 'PENDING' || computed === 'FAILED' || computed === 'EXPIRED')) {
    computed = 'PAID';
  }

  return {
    status: computed,
    activeRefund: null,
    latestPayment: paidPayment || payments[0] || null,
  };
}

/**
 * Queries Cashfree for order + payments + refunds and atomically updates Firestore
 * STRICT RULE: All transaction.get(...) calls execute BEFORE any transaction.set/update calls.
 */
async function reconcileOrderWithCashfree(orderId, extraMeta = {}) {
  const [orderData, payments, refunds] = await Promise.all([
    getCashfreeOrder(orderId),
    getCashfreeOrderPayments(orderId),
    getCashfreeOrderRefunds(orderId),
  ]);

  const { db } = getFirebaseAdmin();
  const txRef = db.collection('payment_transactions').doc(orderId);
  const reqRef = db.collection('refund_requests').doc(orderId);

  const result = await db.runTransaction(async (transaction) => {
    // ── Phase 1: ALL Reads FIRST ──
    const txSnap = await transaction.get(txRef);
    const reqSnap = await transaction.get(reqRef);

    const existingTx = txSnap.exists ? txSnap.data() : {};
    const customerEmail = String(
      existingTx.customerEmail ||
      orderData?.customer_details?.customer_email ||
      extraMeta.customerEmail ||
      ''
    ).toLowerCase().trim();

    const entRef = customerEmail ? db.collection('pro_entitlements').doc(customerEmail) : null;
    const entSnap = entRef ? await transaction.get(entRef) : null;

    const uidClean = String(
      existingTx.uid || orderData?.customer_details?.customer_id || ''
    ).trim();
    const userRef = uidClean && uidClean !== 'guest' ? db.collection('users').doc(uidClean) : null;
    const userSnap = userRef ? await transaction.get(userRef) : null;

    const resolved = resolveCanonicalStatus(existingTx.status, orderData, payments, refunds);
    const nowIso = new Date().toISOString();
    const lp = resolved.latestPayment;
    const ar = resolved.activeRefund;

    const failureReason =
      resolved.status === 'FAILED' || resolved.status === 'EXPIRED'
        ? (lp?.error_details?.error_description ||
           lp?.error_details?.error_reason ||
           lp?.payment_message ||
           existingTx.failureReason ||
           (resolved.status === 'EXPIRED' ? 'Cashfree checkout expired before completion.' : 'Payment failed or dropped by user.'))
        : (existingTx.failureReason || null);

    const txUpdate = {
      orderId,
      cfOrderId: orderData?.cf_order_id || existingTx.cfOrderId || null,
      customerEmail,
      customerName: existingTx.customerName || orderData?.customer_details?.customer_name || '',
      customerPhone: existingTx.customerPhone || orderData?.customer_details?.customer_phone || '',
      uid: uidClean,
      planName: existingTx.planName || PLAN_NAME,
      amount: Number(orderData?.order_amount || existingTx.amount || PRICE_INR),
      currency: orderData?.order_currency || existingTx.currency || 'INR',
      status: resolved.status,
      cashfreeOrderStatus: orderData?.order_status || '',
      cfPaymentId: lp?.cf_payment_id || existingTx.cfPaymentId || null,
      paymentGroup: lp?.payment_group || existingTx.paymentGroup || null,
      paymentMethod: lp?.payment_method ? JSON.stringify(lp.payment_method) : (existingTx.paymentMethod || null),
      bankReference: lp?.bank_reference || existingTx.bankReference || null,
      failureReason,
      checkoutUrl: existingTx.checkoutUrl || orderData?.payment_link || null,
      paymentTime: lp?.payment_completion_time || existingTx.paymentTime || (resolved.status === 'PAID' ? nowIso : null),
      refundId: ar?.refund_id || existingTx.refundId || null,
      refundStatus: ar?.refund_status || existingTx.refundStatus || null,
      refundAmount: ar?.refund_amount ? Number(ar.refund_amount) : (existingTx.refundAmount || null),
      refundedAt: ar ? (ar.processed_at || ar.created_at || existingTx.refundedAt || nowIso) : (existingTx.refundedAt || null),
      updatedAt: nowIso,
      updatedAtServer: FieldValue.serverTimestamp(),
    };

    if (!txSnap.exists) {
      txUpdate.createdAt = nowIso;
    }

    // ── Phase 2: ALL Writes AFTER all reads ──
    transaction.set(txRef, txUpdate, { merge: true });

    if (entRef) {
      const prevEnt = entSnap && entSnap.exists ? entSnap.data() : {};
      if (resolved.status === 'REFUNDED') {
        transaction.set(entRef, {
          email: customerEmail,
          plan: 'free',
          isPro: false,
          is_premium: false,
          tier: 'FREE',
          status: 'REVOKED_REFUNDED',
          lastOrderId: orderId,
          revokedOrderId: orderId,
          revokedAt: nowIso,
          updatedAt: nowIso,
        }, { merge: true });
      } else if (resolved.status === 'PAID') {
        const isAlreadyLifetime = prevEnt.tier === 'LIFETIME' && prevEnt.expiresAt === null && prevEnt.source === 'coupon';
        const durationDays = Number(existingTx.durationDays || 0);
        const nowMs = Date.now();
        const prevExpiryMs = prevEnt.expiresAt ? new Date(prevEnt.expiresAt).getTime() : 0;
        const baseMs = prevExpiryMs > nowMs ? prevExpiryMs : nowMs;
        // Stack new plan days onto remaining active time (never waste paid days)
        const computedExpiresAt = isAlreadyLifetime
          ? null
          : (durationDays > 0 ? new Date(baseMs + durationDays * 86400000).toISOString() : (prevEnt.expiresAt || new Date(baseMs + 30 * 86400000).toISOString()));
        const grantedTimestamp = txUpdate.paymentTime || nowIso;

        // Only extend expiresAt once per orderId (idempotent on webhook/poll retries)
        const finalExpiresAt = prevEnt.lastOrderId === orderId && prevEnt.expiresAt !== undefined
          ? prevEnt.expiresAt
          : computedExpiresAt;

        transaction.set(entRef, {
          email: customerEmail,
          uid: txUpdate.uid || prevEnt.uid || '',
          customerName: txUpdate.customerName || prevEnt.customerName || '',
          plan: isAlreadyLifetime ? 'lifetime_vip' : (existingTx.planKey || prevEnt.plan || '1m'),
          planKey: isAlreadyLifetime ? 'lifetime' : (existingTx.planKey || prevEnt.planKey || '1m'),
          isPro: true,
          is_premium: true,
          tier: isAlreadyLifetime ? 'LIFETIME' : String(existingTx.planKey || '1m').toUpperCase(),
          planName: isAlreadyLifetime ? 'ChronaBook Lifetime VIP (Coupon)' : txUpdate.planName,
          amountInr: txUpdate.amount,
          amountPaid: txUpdate.amount,
          lastOrderId: orderId,
          orderId,
          cfPaymentId: txUpdate.cfPaymentId,
          bankReference: txUpdate.bankReference,
          status: 'ACTIVE',
          grantedAt: prevEnt.grantedAt || grantedTimestamp,
          activatedAt: grantedTimestamp,
          expiresAt: finalExpiresAt,
          source: existingTx.source || prevEnt.source || 'cashfree',
          updatedAt: nowIso,
        }, { merge: true });
      }
    }

    if (userRef && (resolved.status === 'PAID' || resolved.status === 'REFUNDED')) {
      const prevUser = userSnap && userSnap.exists ? userSnap.data() : {};
      const isActivePro = resolved.status === 'PAID';
      transaction.set(userRef, {
        uid: uidClean,
        email: customerEmail || prevUser.email || '',
        displayName: txUpdate.customerName || prevUser.displayName || prevUser.full_name || '',
        isPro: isActivePro,
        is_premium: isActivePro,
        tier: isActivePro ? 'LIFETIME' : 'FREE',
        plan: isActivePro ? 'lifetime_vip' : 'free',
        lastOrderId: orderId,
        lastSyncAt: nowIso,
        updatedAt: nowIso,
      }, { merge: true });
    }

    if (resolved.status === 'REFUNDED' && reqSnap.exists) {
      transaction.set(reqRef, {
        status: 'REFUNDED',
        cashfreeRefundId: ar?.refund_id || reqSnap.data().cashfreeRefundId || null,
        cashfreeRefundStatus: ar?.refund_status || 'SUCCESS',
        updatedAt: nowIso,
      }, { merge: true });
    }

    return txUpdate;
  });

  return result;
}

module.exports = {
  CASHFREE_API_VERSION,
  ACTIVE_REFUND_STATUSES,
  getCashfreeConfig,
  createCashfreeOrder,
  getCashfreeOrder,
  getCashfreeOrderPayments,
  getCashfreeOrderRefunds,
  createCashfreeRefund,
  verifyCashfreeWebhookSignature,
  resolveCanonicalStatus,
  reconcileOrderWithCashfree,
};
