const { applyCors, verifyAdminRequest, getFirebaseAdmin, FieldValue } = require('./_lib/firebaseAdmin');
const { reconcileOrderWithCashfree, createCashfreeRefund } = require('./_lib/cashfree');

function computeSummary(orders) {
  let netRevenue = 0;
  let successCount = 0;
  let pendingCount = 0;
  let failedCount = 0;
  let refundedCount = 0;

  for (const o of orders) {
    const st = String(o.status || '').toUpperCase();
    const amt = Number(o.amount || 0);
    if (st === 'PAID') {
      successCount += 1;
      netRevenue += amt;
    } else if (st === 'REFUNDED') {
      refundedCount += 1;
    } else if (st === 'FAILED' || st === 'EXPIRED' || st === 'CANCELLED') {
      failedCount += 1;
    } else {
      pendingCount += 1;
    }
  }

  return { netRevenue, successCount, pendingCount, failedCount, refundedCount };
}

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;

  try {
    const adminUser = await verifyAdminRequest(req);
    const { db } = getFirebaseAdmin();

    if (req.method === 'GET') {
      if (String(req.query?.sync || '') === '1') {
        const pendingSnap = await db.collection('payment_transactions').where('status', 'in', ['PENDING', 'PAID']).limit(30).get();
        for (const docSnap of pendingSnap.docs) {
          try { await reconcileOrderWithCashfree(docSnap.id); } catch {}
        }
      }

      const [txSnap, reqSnap, usersSnap, entSnap] = await Promise.all([
        db.collection('payment_transactions').orderBy('createdAt', 'desc').limit(500).get().catch(() => db.collection('payment_transactions').get()),
        db.collection('refund_requests').orderBy('createdAt', 'desc').limit(300).get().catch(() => db.collection('refund_requests').get()),
        db.collection('users').limit(500).get(),
        db.collection('pro_entitlements').limit(500).get(),
      ]);

      const orders = txSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const refundRequests = reqSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const users = usersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const entitlements = entSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

      return res.status(200).json({
        success: true,
        adminEmail: adminUser.email,
        summary: computeSummary(orders),
        orders,
        refundRequests,
        users,
        entitlements,
      });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const action = String(body.action || '').trim();
      const orderId = String(body.orderId || '').trim();
      const adminMessage = String(body.message || body.adminReply || '').trim();
      const nowIso = new Date().toISOString();

      if (action === 'sync_pending') {
        const pendingSnap = await db.collection('payment_transactions').where('status', 'in', ['PENDING', 'PAID']).limit(50).get();
        const synced = [];
        for (const docSnap of pendingSnap.docs) {
          try {
            const updated = await reconcileOrderWithCashfree(docSnap.id);
            synced.push({ orderId: docSnap.id, status: updated.status });
          } catch (e) {
            synced.push({ orderId: docSnap.id, error: e.message });
          }
        }
        return res.status(200).json({ success: true, syncedCount: synced.length, synced });
      }

      if (!orderId) {
        return res.status(400).json({ success: false, message: 'orderId is required.' });
      }

      if (action === 'sync_order') {
        const tx = await reconcileOrderWithCashfree(orderId);
        return res.status(200).json({ success: true, transaction: tx });
      }

      const txRef = db.collection('payment_transactions').doc(orderId);
      const reqRef = db.collection('refund_requests').doc(orderId);

      if (action === 'trigger_cashfree_refund') {
        const txSnap = await txRef.get();
        if (!txSnap.exists) {
          return res.status(404).json({ success: false, message: 'Order not found.' });
        }
        const txData = txSnap.data();
        const refundAmount = Number(body.refundAmount || txData.amount || 49);
        const refundId = `REF_${orderId}_${Date.now().toString().slice(-5)}`;

        await createCashfreeRefund(orderId, {
          refundAmount,
          refundId,
          refundNote: adminMessage || 'Approved refund via ChronaBook Admin Portal',
        });

        const updatedTx = await reconcileOrderWithCashfree(orderId);
        await reqRef.set({
          orderId,
          customerEmail: txData.customerEmail || '',
          status: 'REFUNDED',
          cashfreeRefundId: refundId,
          adminMessage: adminMessage || 'Your refund has been initiated via Cashfree and will reflect in 5-7 business days.',
          adminReply: adminMessage || 'Your refund has been initiated via Cashfree and will reflect in 5-7 business days.',
          adminRepliedAt: nowIso,
          updatedAt: nowIso,
        }, { merge: true });

        return res.status(200).json({ success: true, message: 'Cashfree refund triggered and entitlement revoked.', transaction: updatedTx });
      }

      // Atomic Firestore updates with STRICT READS BEFORE WRITES
      const out = await db.runTransaction(async (transaction) => {
        const txSnap = await transaction.get(txRef);
        const reqSnap = await transaction.get(reqRef);
        if (!txSnap.exists) {
          const err = new Error('Order not found in payment_transactions.');
          err.statusCode = 404;
          throw err;
        }
        const txData = txSnap.data();
        const emailLower = String(txData.customerEmail || '').toLowerCase().trim();
        const entRef = emailLower ? db.collection('pro_entitlements').doc(emailLower) : null;
        if (entRef) await transaction.get(entRef);
        const uidClean = String(txData.uid || '').trim();
        const userRef = uidClean && uidClean !== 'guest' ? db.collection('users').doc(uidClean) : null;
        if (userRef) await transaction.get(userRef);

        const prevReq = reqSnap.exists ? reqSnap.data() : {};
        const messageHistory = Array.isArray(prevReq.messages) ? [...prevReq.messages] : [];
        if (adminMessage) {
          messageHistory.push({
            sender: 'ADMIN',
            text: adminMessage,
            at: nowIso,
          });
        }

        if (action === 'update_refund_message') {
          if (!adminMessage) {
            const err = new Error('Reply message cannot be empty.');
            err.statusCode = 400;
            throw err;
          }
          transaction.set(reqRef, {
            orderId,
            customerEmail: emailLower,
            adminMessage,
            adminReply: adminMessage,
            adminRepliedAt: nowIso,
            messages: messageHistory,
            updatedAt: nowIso,
          }, { merge: true });
          transaction.set(txRef, {
            adminMessage,
            adminReply: adminMessage,
            adminRepliedAt: nowIso,
            updatedAt: nowIso,
          }, { merge: true });
          return { action, orderId, adminReply: adminMessage };
        }

        if (action === 'accept_refund') {
          const replyText = adminMessage || 'Refund request accepted. Processing within 24 hours via Cashfree.';
          if (!adminMessage) {
            messageHistory.push({ sender: 'ADMIN', text: replyText, at: nowIso });
          }
          transaction.set(reqRef, {
            orderId,
            customerEmail: emailLower,
            status: 'ACCEPTED_24H',
            adminMessage: replyText,
            adminReply: replyText,
            adminRepliedAt: nowIso,
            messages: messageHistory,
            updatedAt: nowIso,
          }, { merge: true });
          transaction.set(txRef, {
            refundRequestStatus: 'ACCEPTED_24H',
            adminMessage: replyText,
            adminReply: replyText,
            adminRepliedAt: nowIso,
            updatedAt: nowIso,
          }, { merge: true });
          return { action, orderId, status: 'ACCEPTED_24H' };
        }

        if (action === 'decline_refund') {
          const replyText = adminMessage || 'Refund request declined as per our 7-day policy review.';
          if (!adminMessage) {
            messageHistory.push({ sender: 'ADMIN', text: replyText, at: nowIso });
          }
          transaction.set(reqRef, {
            orderId,
            customerEmail: emailLower,
            status: 'DECLINED',
            adminMessage: replyText,
            adminReply: replyText,
            adminRepliedAt: nowIso,
            messages: messageHistory,
            updatedAt: nowIso,
          }, { merge: true });
          transaction.set(txRef, {
            refundRequestStatus: 'DECLINED',
            adminMessage: replyText,
            adminReply: replyText,
            adminRepliedAt: nowIso,
            updatedAt: nowIso,
          }, { merge: true });
          return { action, orderId, status: 'DECLINED' };
        }

        if (action === 'mark_refunded') {
          const replyText = adminMessage || 'Order marked refunded. Lifetime VIP access has been revoked.';
          if (!adminMessage) {
            messageHistory.push({ sender: 'ADMIN', text: replyText, at: nowIso });
          }
          transaction.set(txRef, {
            status: 'REFUNDED',
            refundRequestStatus: 'REFUNDED',
            refundAmount: Number(txData.amount || 49),
            refundedAt: nowIso,
            adminMessage: replyText,
            adminReply: replyText,
            adminRepliedAt: nowIso,
            updatedAt: nowIso,
            updatedAtServer: FieldValue.serverTimestamp(),
          }, { merge: true });

          transaction.set(reqRef, {
            orderId,
            customerEmail: emailLower,
            status: 'REFUNDED',
            adminMessage: replyText,
            adminReply: replyText,
            adminRepliedAt: nowIso,
            messages: messageHistory,
            updatedAt: nowIso,
          }, { merge: true });

          if (entRef) {
            transaction.set(entRef, {
              email: emailLower,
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
          }
          if (userRef) {
            transaction.set(userRef, {
              isPro: false,
              is_premium: false,
              tier: 'FREE',
              plan: 'free',
              lastSyncAt: nowIso,
              updatedAt: nowIso,
            }, { merge: true });
          }
          return { action, orderId, status: 'REFUNDED' };
        }

        const err = new Error(`Unsupported admin action: ${action}`);
        err.statusCode = 400;
        throw err;
      });

      return res.status(200).json({ success: true, result: out });
    }

    return res.status(405).json({ success: false, message: 'Method not allowed' });
  } catch (err) {
    console.error('[admin-payments]', err);
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Admin payments API error.',
    });
  }
};
