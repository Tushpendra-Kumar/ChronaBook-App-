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

    const hasPaidInvoice = invoices.some((i) => String(i.status || '').toUpperCase() === 'PAID');
    const isRevoked = entData?.status === 'REVOKED_REFUNDED';
    const isPremium = isRevoked ? false : Boolean(entData?.isPro || entData?.is_premium || hasPaidInvoice);

    return res.status(200).json({
      success: true,
      email: emailLower,
      isPremium,
      tier: isPremium ? (entData?.tier || 'LIFETIME') : 'FREE',
      status: isRevoked ? 'REVOKED_REFUNDED' : (isPremium ? 'ACTIVE' : 'FREE'),
      entitlement: {
        isPremium,
        tier: isPremium ? (entData?.tier || 'LIFETIME') : 'FREE',
        status: isRevoked ? 'REVOKED_REFUNDED' : (isPremium ? 'ACTIVE' : 'FREE'),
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
