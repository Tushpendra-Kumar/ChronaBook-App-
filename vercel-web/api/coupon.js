/**
 * /api/coupon
 * Lifetime VIP Coupon System for Family & Close Friends.
 * - POST { action: 'redeem', email, code }  → Validates & activates FREE Lifetime VIP
 * - Admin (Bearer token required):
 *     POST { action: 'list' }
 *     POST { action: 'create', code?, maxUses?, note? }
 *     POST { action: 'toggle', code }
 *     POST { action: 'delete', code }
 */
const { applyCors, getFirebaseAdmin, verifyAdminRequest, FieldValue } = require('./_lib/firebaseAdmin');

const COUPONS_COL = 'coupons';
const normalizeCode = (c) => String(c || '').trim().toUpperCase().replace(/\s+/g, '');

const generateUniqueCode = (prefix = 'CB-FAM') => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part = '';
  for (let i = 0; i < 4; i++) part += chars[Math.floor(Math.random() * chars.length)];
  let tail = '';
  for (let i = 0; i < 3; i++) tail += chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}-${part}-${tail}`;
};

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const action = String(body.action || 'redeem').trim().toLowerCase();
    const { db } = getFirebaseAdmin();
    const nowIso = new Date().toISOString();

    // ── PUBLIC: Redeem a Lifetime VIP coupon code ───────────────────────────
    if (action === 'redeem') {
      const email = String(body.email || '').trim().toLowerCase();
      const code = normalizeCode(body.code);

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ success: false, message: 'Valid account email is required.' });
      }
      if (!code || code.length < 4) {
        return res.status(400).json({ success: false, message: 'Please enter a valid coupon code.' });
      }

      const couponRef = db.collection(COUPONS_COL).doc(code);
      const entRef = db.collection('pro_entitlements').doc(email);

      const result = await db.runTransaction(async (tx) => {
        const cSnap = await tx.get(couponRef);
        const eSnap = await tx.get(entRef);

        if (!cSnap.exists) {
          const err = new Error('Invalid coupon code. Please double-check and try again.');
          err.statusCode = 404;
          throw err;
        }
        const c = cSnap.data() || {};
        if (c.active === false) {
          const err = new Error('This coupon code has been disabled.');
          err.statusCode = 403;
          throw err;
        }
        const usedBy = Array.isArray(c.usedBy) ? c.usedBy : [];
        if (usedBy.includes(email)) {
          const err = new Error('You have already redeemed this coupon code.');
          err.statusCode = 409;
          throw err;
        }
        const maxUses = Number(c.maxUses || 1);
        const usedCount = Number(c.usedCount || usedBy.length || 0);
        if (usedCount >= maxUses) {
          const err = new Error('This coupon code has reached its maximum usage limit.');
          err.statusCode = 409;
          throw err;
        }

        const prevEnt = eSnap.exists ? eSnap.data() : {};
        tx.update(couponRef, {
          usedCount: usedCount + 1,
          usedBy: FieldValue.arrayUnion(email),
          lastUsedAt: nowIso,
          updatedAt: nowIso,
        });

        tx.set(entRef, {
          email,
          plan: 'lifetime_vip',
          planKey: 'lifetime',
          tier: 'LIFETIME',
          planName: 'ChronaBook Lifetime VIP (Family Coupon)',
          isPro: true,
          is_premium: true,
          status: 'ACTIVE',
          source: 'coupon',
          couponCode: code,
          amountInr: 0,
          amountPaid: 0,
          grantedAt: prevEnt.grantedAt || nowIso,
          activatedAt: nowIso,
          expiresAt: null, // Never expires
          updatedAt: nowIso,
        }, { merge: true });

        return { code, email };
      });

      return res.status(200).json({
        success: true,
        message: 'Lifetime VIP unlocked! All Premium features & Pro Logo are now active forever.',
        code: result.code,
        tier: 'LIFETIME',
        expiresAt: null,
      });
    }

    // ── ADMIN ACTIONS (Firebase Admin Bearer token required) ────────────────
    await verifyAdminRequest(req);

    if (action === 'list') {
      const snap = await db.collection(COUPONS_COL).get();
      const coupons = snap.docs
        .map((d) => ({ code: d.id, ...d.data() }))
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      return res.status(200).json({ success: true, coupons });
    }

    if (action === 'create') {
      const code = body.code ? normalizeCode(body.code) : generateUniqueCode();
      const maxUses = Math.max(1, Math.min(100, Number(body.maxUses || 1)));
      const note = String(body.note || 'Family / Friends Lifetime VIP').trim();

      const ref = db.collection(COUPONS_COL).doc(code);
      const exists = await ref.get();
      if (exists.exists) {
        return res.status(409).json({ success: false, message: `Coupon ${code} already exists.` });
      }

      const payload = {
        code,
        tier: 'LIFETIME',
        maxUses,
        usedCount: 0,
        usedBy: [],
        active: true,
        note,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await ref.set(payload);
      return res.status(200).json({ success: true, coupon: payload });
    }

    if (action === 'toggle') {
      const code = normalizeCode(body.code);
      const ref = db.collection(COUPONS_COL).doc(code);
      const snap = await ref.get();
      if (!snap.exists) return res.status(404).json({ success: false, message: 'Coupon not found.' });
      const nextActive = snap.data().active === false;
      await ref.update({ active: nextActive, updatedAt: nowIso });
      return res.status(200).json({ success: true, code, active: nextActive });
    }

    if (action === 'delete') {
      const code = normalizeCode(body.code);
      await db.collection(COUPONS_COL).doc(code).delete();
      return res.status(200).json({ success: true, code });
    }

    return res.status(400).json({ success: false, message: 'Unknown action.' });
  } catch (err) {
    console.error('[coupon]', err);
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Coupon operation failed.',
    });
  }
};
