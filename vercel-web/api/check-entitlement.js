const { applyCors, getFirebaseAdmin } = require('./_lib/firebaseAdmin');
const { reconcileOrderWithCashfree } = require('./_lib/cashfree');

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;

  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  try {
    const emailLower = String(req.query?.email || '').trim().toLowerCase();
    if (!emailLower || !emailLower.includes('@')) {
      return res.status(400).json({ success: false, message: 'Valid email is required.' });
    }

    const { db } = getFirebaseAdmin();

    // Fetch user's transactions from Firestore
    const txSnap = await db
      .collection('payment_transactions')
      .where('customerEmail', '==', emailLower)
      .limit(30)
      .get();

    let invoices = txSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

    // Reconcile most recent PAID or PENDING order with Cashfree PG (detects both completions and direct Cashfree refunds)
    const latestToReconcile =
      invoices.find((i) => String(i.status || '').toUpperCase() === 'PAID') ||
      invoices.find((i) => String(i.status || '').toUpperCase() === 'PENDING');
    if (latestToReconcile?.orderId) {
      try {
        await reconcileOrderWithCashfree(latestToReconcile.orderId, { customerEmail: emailLower });
        const refreshedTx = await db
          .collection('payment_transactions')
          .where('customerEmail', '==', emailLower)
          .limit(30)
          .get();
        invoices = refreshedTx.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      } catch {}
    }

    const entSnap = await db.collection('pro_entitlements').doc(emailLower).get();
    const entData = entSnap.exists ? entSnap.data() : null;

    const nowMs = Date.now();
    const isRevoked = entData?.status === 'REVOKED_REFUNDED';
    const isCouponLifetime = entData?.tier === 'LIFETIME' && (entData?.expiresAt === null || !entData?.expiresAt) && entData?.source === 'coupon';
    const rawExpiresAt = entData?.expiresAt || null;
    const expiresMs = rawExpiresAt ? new Date(rawExpiresAt).getTime() : null;
    const isExpired = Boolean(!isCouponLifetime && expiresMs && !Number.isNaN(expiresMs) && nowMs >= expiresMs);
    const hasPaidEnt = Boolean(entData?.isPro || entData?.is_premium);
    const isPremium = isRevoked || isExpired ? false : hasPaidEnt;
    const daysRemaining = isCouponLifetime
      ? null
      : (isPremium && expiresMs ? Math.max(0, Math.ceil((expiresMs - nowMs) / 86400000)) : 0);

    // Automatically persist expired status in Firestore (zero manual work needed)
    if (isExpired && entData?.status !== 'EXPIRED') {
      try {
        await db.collection('pro_entitlements').doc(emailLower).set({
          isPro: false,
          is_premium: false,
          tier: 'FREE',
          status: 'EXPIRED',
          expiredAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }, { merge: true });
      } catch {}
    }

    const finalStatus = isRevoked ? 'REVOKED_REFUNDED' : (isExpired ? 'EXPIRED' : (isPremium ? 'ACTIVE' : 'FREE'));
    const finalTier = isPremium ? (entData?.tier || '1M') : 'FREE';

    return res.status(200).json({
      success: true,
      email: emailLower,
      isPremium,
      tier: finalTier,
      planKey: entData?.planKey || (isCouponLifetime ? 'lifetime' : null),
      expiresAt: isCouponLifetime ? null : rawExpiresAt,
      daysRemaining,
      status: finalStatus,
      entitlement: {
        isPremium,
        tier: finalTier,
        planKey: entData?.planKey || (isCouponLifetime ? 'lifetime' : null),
        planName: entData?.planName || null,
        status: finalStatus,
        expiresAt: isCouponLifetime ? null : rawExpiresAt,
        daysRemaining,
        orderId: entData?.orderId || entData?.lastOrderId || (invoices[0]?.orderId || null),
        activatedAt: entData?.activatedAt || entData?.grantedAt || null,
        revokedAt: entData?.revokedAt || null,
      },
      invoices,
    });
  } catch (err) {
    console.error('[check-entitlement]', err);
    return res.status(500).json({ success: false, message: err.message || 'Failed to check entitlement.' });
  }
};
