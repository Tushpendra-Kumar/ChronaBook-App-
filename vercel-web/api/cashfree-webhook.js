const { applyCors } = require('./_lib/firebaseAdmin');
const { verifyCashfreeWebhookSignature, reconcileOrderWithCashfree } = require('./_lib/cashfree');

async function readRawBody(req) {
  if (typeof req.rawBody === 'string') return req.rawBody;
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody.toString('utf8');
  if (typeof req.body === 'string') return req.body;

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  if (chunks.length > 0) {
    return Buffer.concat(chunks).toString('utf8');
  }
  return req.body && typeof req.body === 'object' ? JSON.stringify(req.body) : '';
}

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  try {
    const rawBody = await readRawBody(req);
    const signature = req.headers['x-webhook-signature'] || '';
    const timestamp = req.headers['x-webhook-timestamp'] || '';

    if (signature && timestamp) {
      const valid = verifyCashfreeWebhookSignature(rawBody, signature, timestamp);
      if (!valid) {
        return res.status(401).json({ success: false, message: 'Invalid Cashfree webhook signature.' });
      }
    }

    const payload = rawBody ? JSON.parse(rawBody) : (req.body || {});
    const orderId =
      payload?.data?.order?.order_id ||
      payload?.data?.refund?.order_id ||
      payload?.order_id ||
      '';

    if (!orderId) {
      return res.status(200).json({ success: true, ignored: true, message: 'No order_id in webhook event.' });
    }

    const tx = await reconcileOrderWithCashfree(orderId, {
      customerEmail: payload?.data?.customer_details?.customer_email || '',
    });

    return res.status(200).json({
      success: true,
      orderId,
      status: tx.status,
    });
  } catch (err) {
    console.error('[cashfree-webhook]', err);
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Webhook processing error.',
    });
  }
};
