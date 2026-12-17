const { applyCors, getFirebaseAdmin } = require('./_lib/firebaseAdmin');

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const emailLower = String(body.email || '').toLowerCase().trim();

    if (!emailLower || !emailLower.includes('@')) {
      return res.status(400).json({ success: false, message: 'Valid email is required.' });
    }

    const { db } = getFirebaseAdmin();
    const nowIso = new Date().toISOString();
    const userRef = db.collection('users').doc(emailLower);
    const existingSnap = await userRef.get();

    const fullName = String(body.fullName || body.full_name || emailLower.split('@')[0] || 'App User').trim();
    const userId = String(body.userId || body.user_id || emailLower.split('@')[0]).trim();
    const provider = String(body.provider || body.auth_provider || 'email').trim();
    const firebaseUid = body.firebaseUid || body.firebase_uid || null;

    const payload = {
      email: emailLower,
      full_name: fullName,
      user_id: userId,
      auth_provider: provider,
      platform: 'android',
      lastSeenAt: nowIso,
      updatedAt: nowIso,
    };

    if (firebaseUid) payload.firebase_uid = String(firebaseUid);
    if (!existingSnap.exists) {
      payload.createdAt = nowIso;
    }

    await userRef.set(payload, { merge: true });

    return res.status(200).json({
      success: true,
      email: emailLower,
      syncedAt: nowIso,
    });
  } catch (e) {
    console.error('[sync-user] Error:', e);
    return res.status(500).json({ success: false, message: e.message || 'Failed to sync user.' });
  }
};
