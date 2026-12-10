const {
  applyCors,
  verifyBearerToken,
  getFirebaseAdmin,
  ADMIN_EMAIL,
  REFUND_WINDOW_DAYS,
  FieldValue,
} = require('./_lib/firebaseAdmin');

function verifyMobileSessionToken(req) {
  const header = req.headers.authorization || req.headers.Authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const [encHeader, encPayload, encSig] = parts;
    const payloadJson = Buffer.from(encPayload, 'base64url').toString('utf8');
    const payload = JSON.parse(payloadJson);
    if (!payload || payload.iss !== 'CodeByTushu-Auth' || !payload.email) return null;
    const now = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp < now) return null;

    const sigSeed = `${encHeader}.${encPayload}.tushu_jwt_secret_key_2026`;
    let hash = 0;
    for (let i = 0; i < sigSeed.length; i++) {
      hash = ((hash << 5) - hash) + sigSeed.charCodeAt(i);
      hash |= 0;
    }
    const sigStr = Buffer.from(encSig, 'base64url').toString('utf8');
    if (!sigStr.startsWith(`sig_${Math.abs(hash)}_`)) return null;

    return {
      email: String(payload.email).toLowerCase().trim(),
      name: payload.name || '',
      uid: payload.userId || payload.sub || '',
    };
  } catch {
    return null;
  }
}

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;

  try {
    let decoded = null;
    try {
      decoded = await verifyBearerToken(req);
    } catch (fbErr) {
      decoded = verifyMobileSessionToken(req);
      if (!decoded) throw fbErr;
    }
    const userEmail = String(decoded.email || '').toLowerCase().trim();
    if (!userEmail) {
      return res.status(400).json({ success: false, message: 'Authenticated account must include a verified email.' });
    }

    const { db } = getFirebaseAdmin();

    if (req.method === 'GET') {
      const [txSnap, reqSnap, entSnap] = await Promise.all([
        db.collection('payment_transactions').where('customerEmail', '==', userEmail).get(),
        db.collection('refund_requests').where('customerEmail', '==', userEmail).get(),
        db.collection('pro_entitlements').doc(userEmail).get(),
      ]);

      const requestsByOrder = {};
      reqSnap.docs.forEach((d) => {
        requestsByOrder[d.id] = { id: d.id, ...d.data() };
      });

      const invoices = txSnap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ...data,
            refundTicket: requestsByOrder[d.id] || null,
          };
        })
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

      return res.status(200).json({
        success: true,
        email: userEmail,
        entitlement: entSnap.exists ? entSnap.data() : { email: userEmail, isPro: false, tier: 'FREE' },
        invoices,
      });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const orderId = String(body.orderId || '').trim();
      const reason = String(body.reason || '').trim();
      const followUpMessage = String(body.message || '').trim();

      if (!orderId) {
        return res.status(400).json({ success: false, message: 'orderId is required.' });
      }
      if (!reason && !followUpMessage) {
        return res.status(400).json({ success: false, message: 'Please enter a refund reason or message.' });
      }

      const nowIso = new Date().toISOString();
      const txRef = db.collection('payment_transactions').doc(orderId);
      const reqRef = db.collection('refund_requests').doc(orderId);

      const ticket = await db.runTransaction(async (transaction) => {
        // ── Phase 1: ALL Reads FIRST ──
        const txSnap = await transaction.get(txRef);
        const reqSnap = await transaction.get(reqRef);

        if (!txSnap.exists) {
          const err = new Error('Order not found.');
          err.statusCode = 404;
          throw err;
        }

        const txData = txSnap.data();
        const ownerEmail = String(txData.customerEmail || '').toLowerCase().trim();
        if (ownerEmail !== userEmail && userEmail !== ADMIN_EMAIL) {
          const err = new Error('Forbidden: You do not own this order.');
          err.statusCode = 403;
          throw err;
        }

        if (String(txData.status || '').toUpperCase() === 'REFUNDED') {
          const err = new Error('This order has already been refunded.');
          err.statusCode = 400;
          throw err;
        }

        if (String(txData.status || '').toUpperCase() !== 'PAID') {
          const err = new Error('Refund requests can only be submitted for PAID orders.');
          err.statusCode = 400;
          throw err;
        }

        const paidDateStr = txData.paymentTime || txData.createdAt;
        if (paidDateStr) {
          const ageMs = Date.now() - new Date(paidDateStr).getTime();
          const maxMs = REFUND_WINDOW_DAYS * 24 * 60 * 60 * 1000;
          if (ageMs > maxMs) {
            const err = new Error(`The ${REFUND_WINDOW_DAYS}-day refund window for this order has expired.`);
            err.statusCode = 400;
            throw err;
          }
        }

        const prevReq = reqSnap.exists ? reqSnap.data() : null;
        const messageHistory = Array.isArray(prevReq?.messages) ? [...prevReq.messages] : [];
        const textToAdd = followUpMessage || reason;
        messageHistory.push({
          sender: 'USER',
          text: textToAdd,
          at: nowIso,
        });

        const nextTicket = {
          orderId,
          customerEmail: ownerEmail,
          customerName: txData.customerName || decoded.name || '',
          amount: Number(txData.amount || 5),
          planName: txData.planName || 'ChronaBook Lifetime Premium',
          reason: prevReq?.reason || reason || textToAdd,
          status: prevReq?.status && prevReq.status !== 'DECLINED' ? prevReq.status : 'REQUESTED',
          messages: messageHistory,
          createdAt: prevReq?.createdAt || nowIso,
          updatedAt: nowIso,
          updatedAtServer: FieldValue.serverTimestamp(),
        };

        // ── Phase 2: ALL Writes AFTER all reads ──
        transaction.set(reqRef, nextTicket, { merge: true });
        transaction.set(txRef, {
          refundRequestStatus: nextTicket.status,
          refundReason: nextTicket.reason,
          updatedAt: nowIso,
        }, { merge: true });

        return nextTicket;
      });

      return res.status(200).json({
        success: true,
        message: 'Refund ticket synced with support.',
        ticket,
      });
    }

    return res.status(405).json({ success: false, message: 'Method not allowed' });
  } catch (err) {
    console.error('[refund-request]', err);
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Unable to process refund request.',
    });
  }
};
