const { applyCors, getFirebaseAdmin, FieldValue, getPlanByKey } = require('./_lib/firebaseAdmin');
const { createCashfreeOrder, getCashfreeConfig } = require('./_lib/cashfree');

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const customerEmail = String(body.customerEmail || '').trim().toLowerCase();
    const customerName = String(body.customerName || 'ChronaBook User').trim();
    const rawPhone = String(body.customerPhone || '').replace(/\D/g, '').slice(-10);
    const customerPhone = rawPhone.length === 10 ? rawPhone : '9999999999';
    const uid = String(body.uid || body.requestId || customerEmail || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
    const requestId = String(body.requestId || '').trim() || null;
    const source = String(body.source || 'web').trim();
    const plan = getPlanByKey(body.planKey || body.plan);
    const planAmount = Number(plan.priceInr);
    const planName = plan.planName;

    if (!customerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      return res.status(400).json({ success: false, message: 'Valid customer email is required.' });
    }

    const { env } = getCashfreeConfig();
    const orderId = `CB_${Date.now()}_${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

    const proto = req.headers['x-forwarded-proto'] || 'https';
    const host = req.headers['x-forwarded-host'] || req.headers.host || 'chronabook-app-vercel-web.vercel.app';
    const baseUrl = (process.env.VERCEL_BASE_URL || `${proto}://${host}`).replace(/\/$/, '');

    const cfPayload = {
      order_id: orderId,
      order_amount: planAmount,
      order_currency: 'INR',
      customer_details: {
        customer_id: uid,
        customer_name: customerName,
        customer_email: customerEmail,
        customer_phone: customerPhone,
      },
      order_meta: {
        return_url: `${baseUrl}/pay?order_id={order_id}&source=${encodeURIComponent(source)}`,
        notify_url: `${baseUrl}/api/cashfree-webhook`,
      },
      order_note: `${planName} (${source})`,
    };

    const cfOrder = await createCashfreeOrder(cfPayload);
    const nowIso = new Date().toISOString();
    const checkoutUrl = cfOrder.payment_link || `${baseUrl}/?order_id=${encodeURIComponent(orderId)}`;

    const { db } = getFirebaseAdmin();
    await db.collection('payment_transactions').doc(orderId).set({
      orderId,
      cfOrderId: cfOrder.cf_order_id || null,
      paymentSessionId: cfOrder.payment_session_id || null,
      checkoutUrl,
      customerEmail,
      customerName,
      customerPhone,
      uid,
      requestId,
      source,
      planKey: plan.key,
      durationDays: plan.days,
      planName,
      amount: planAmount,
      currency: 'INR',
      status: 'PENDING',
      cashfreeOrderStatus: cfOrder.order_status || 'ACTIVE',
      createdAt: nowIso,
      updatedAt: nowIso,
      createdAtServer: FieldValue.serverTimestamp(),
      updatedAtServer: FieldValue.serverTimestamp(),
    });

    if (uid && uid !== 'guest') {
      await db.collection('users').doc(uid).set({
        uid,
        email: customerEmail,
        displayName: customerName,
        full_name: customerName,
        username: customerEmail.split('@')[0],
        phone: customerPhone,
        lastOrderId: orderId,
        lastSyncAt: nowIso,
        updatedAt: nowIso,
      }, { merge: true });
    }

    return res.status(200).json({
      success: true,
      orderId,
      cfOrderId: cfOrder.cf_order_id,
      paymentSessionId: cfOrder.payment_session_id,
      checkoutUrl,
      env,
      amount: planAmount,
      planKey: plan.key,
      durationDays: plan.days,
      planName,
    });
  } catch (err) {
    console.error('[cashfree-create-order]', err);
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Unable to create Cashfree order.',
    });
  }
};
