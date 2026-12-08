const { applyCors } = require('./_lib/firebaseAdmin');
const { reconcileOrderWithCashfree } = require('./_lib/cashfree');

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  try {
    const body = req.method === 'POST'
      ? (typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {}))
      : {};
    const orderId = String(req.query?.order_id || req.query?.orderId || body.orderId || body.order_id || '').trim();

    if (!orderId) {
      return res.status(400).json({ success: false, message: 'order_id is required.' });
    }

    const tx = await reconcileOrderWithCashfree(orderId, {
      customerEmail: body.customerEmail || req.query?.email || '',
    });

    return res.status(200).json({
      success: true,
      status: tx.status,
      isPro: tx.status === 'PAID',
      transaction: tx,
    });
  } catch (err) {
    console.error('[cashfree-verify]', err);
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Failed to verify payment with Cashfree.',
    });
  }
};
