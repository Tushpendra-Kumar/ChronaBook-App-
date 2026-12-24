/**
 * /api/shared-khata
 * Secure server-side 1-to-1 Shared Khata endpoint using Firebase Admin SDK.
 * - Eliminates client-side Firestore permission errors when using native Google picker
 * - Strictly isolates each Shared Khata to the exact 2 emails in `members`
 * - Supports inviting friends even BEFORE they install or sign in to the app
 */
const { applyCors, getFirebaseAdmin } = require('./_lib/firebaseAdmin');

const COLLECTION = 'shared_khatas';

const norm = (e) => String(e || '').trim().toLowerCase();
const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(norm(e));

const buildKhataId = (emailA, emailB) => {
  const pair = [norm(emailA), norm(emailB)].sort();
  return `sk_${pair[0].replace(/[^a-z0-9]/g, '_')}__${pair[1].replace(/[^a-z0-9]/g, '_')}`;
};

const computeSummary = (entries, myEmail) => {
  const me = norm(myEmail);
  let totalExpense = 0;
  let myPaid = 0;
  let friendPaid = 0;
  let netBalance = 0;

  for (const e of entries || []) {
    const amt = parseFloat(e.amount) || 0;
    if (amt <= 0) continue;
    const paidByMe = norm(e.paidBy) === me;
    const splitType = e.splitType || '50-50';

    if (splitType === 'settlement') {
      netBalance += paidByMe ? amt : -amt;
    } else if (splitType === 'full') {
      totalExpense += amt;
      if (paidByMe) {
        myPaid += amt;
        netBalance += amt;
      } else {
        friendPaid += amt;
        netBalance -= amt;
      }
    } else {
      totalExpense += amt;
      if (paidByMe) {
        myPaid += amt;
        netBalance += amt / 2;
      } else {
        friendPaid += amt;
        netBalance -= amt / 2;
      }
    }
  }

  return {
    totalExpense: Math.round(totalExpense * 100) / 100,
    myPaid: Math.round(myPaid * 100) / 100,
    friendPaid: Math.round(friendPaid * 100) / 100,
    netBalance: Math.round(netBalance * 100) / 100,
  };
};

const syncParentSummary = async (db, khataId) => {
  const khataRef = db.collection(COLLECTION).doc(khataId);
  const khataSnap = await khataRef.get();
  if (!khataSnap.exists) return;
  const data = khataSnap.data() || {};
  const firstEmail = data.members?.[0] || '';
  const entriesSnap = await khataRef.collection('entries').get();
  const entries = entriesSnap.docs.map((d) => d.data());
  const sum = computeSummary(entries, firstEmail);
  await khataRef.update({
    totalExpense: sum.totalExpense,
    firstMemberEmail: firstEmail,
    firstMemberNetBalance: sum.netBalance,
    entryCount: entries.length,
    updatedAt: Date.now(),
  });
};

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const action = String(body.action || '').trim();
    const myEmail = norm(body.email);

    if (!isEmail(myEmail)) {
      return res.status(400).json({ success: false, message: 'Valid user email is required.' });
    }

    const { db } = getFirebaseAdmin();

    // ── LIST all 1-to-1 khatas involving myEmail ─────────────────────────────
    if (action === 'list') {
      const snap = await db.collection(COLLECTION).where('members', 'array-contains', myEmail).get();
      const active = [];
      const incoming = [];
      const sent = [];

      snap.forEach((docSnap) => {
        const data = { id: docSnap.id, ...docSnap.data() };
        const members = Array.isArray(data.members) ? data.members : [];
        if (members.length !== 2 || !members.includes(myEmail)) return;
        const otherEmail = members.find((m) => m !== myEmail) || '';
        const otherName = data.memberNames?.[otherEmail] || otherEmail.split('@')[0] || 'Friend';
        const item = { ...data, otherEmail, otherName };

        if (data.status === 'active') active.push(item);
        else if (data.status === 'pending' && data.invitedTo === myEmail) incoming.push(item);
        else if (data.status === 'pending' && data.invitedBy === myEmail) sent.push(item);
      });

      active.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      incoming.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      sent.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

      return res.status(200).json({ success: true, active, incoming, sent });
    }

    // ── INVITE a friend by Email ID (only registered ChronaBook users) ──────
    if (action === 'invite') {
      const friendEmail = norm(body.friendEmail);
      const myName = String(body.myName || myEmail.split('@')[0] || 'Friend').trim();

      if (!isEmail(friendEmail)) {
        return res.status(400).json({ success: false, message: 'Please enter a valid friend email address.' });
      }
      if (myEmail === friendEmail) {
        return res.status(400).json({ success: false, message: 'You cannot start a Shared Khata with your own email.' });
      }

      // Verify friend has already logged in / registered in ChronaBook
      const friendUserSnap = await db.collection('users').doc(friendEmail).get();
      if (!friendUserSnap.exists) {
        return res.status(404).json({
          success: false,
          message: 'This email is not registered on ChronaBook yet. Ask your friend to sign in to the app with this email first, or share the app link on WhatsApp.',
        });
      }

      const friendUserData = friendUserSnap.data() || {};
      const friendName = String(
        body.friendName || friendUserData.full_name || friendUserData.display_name || friendEmail.split('@')[0] || 'Friend'
      ).trim();

      const khataId = buildKhataId(myEmail, friendEmail);
      const ref = db.collection(COLLECTION).doc(khataId);
      const snap = await ref.get();

      if (snap.exists) {
        const existing = snap.data() || {};
        if (existing.status === 'active') {
          return res.status(409).json({
            success: false,
            message: `You already have an active Shared Khata with ${friendEmail}.`,
          });
        }
        if (existing.status === 'pending' && existing.invitedBy === myEmail) {
          return res.status(409).json({
            success: false,
            message: `Invite already sent to ${friendEmail}. Waiting for them to accept.`,
          });
        }
      }

      const members = [myEmail, friendEmail].sort();
      const payload = {
        id: khataId,
        members,
        memberNames: {
          [myEmail]: myName,
          [friendEmail]: friendName,
        },
        invitedBy: myEmail,
        invitedTo: friendEmail,
        status: 'pending',
        totalExpense: 0,
        firstMemberEmail: members[0],
        firstMemberNetBalance: 0,
        entryCount: 0,
        updatedAt: Date.now(),
        createdAt: snap.exists ? (snap.data().createdAt || Date.now()) : Date.now(),
      };

      await ref.set(payload);
      return res.status(200).json({ success: true, khata: payload });
    }

    // Helper: enforce strict 2-member access for all khata-specific actions
    const khataId = String(body.khataId || '').trim();
    if (!khataId) {
      return res.status(400).json({ success: false, message: 'khataId is required.' });
    }
    const khataRef = db.collection(COLLECTION).doc(khataId);
    const khataSnap = await khataRef.get();
    if (!khataSnap.exists) {
      return res.status(404).json({ success: false, message: 'Shared Khata not found.' });
    }
    const khataData = khataSnap.data() || {};
    const members = Array.isArray(khataData.members) ? khataData.members : [];
    if (members.length !== 2 || !members.includes(myEmail)) {
      return res.status(403).json({ success: false, message: 'Access denied: private 1-to-1 khata.' });
    }

    // ── ACCEPT invite ───────────────────────────────────────────────────────
    if (action === 'accept') {
      if (khataData.invitedTo !== myEmail) {
        return res.status(403).json({ success: false, message: 'Only the invited user can accept.' });
      }
      const myName = String(body.myName || myEmail.split('@')[0] || 'Friend').trim();
      const memberNames = { ...(khataData.memberNames || {}), [myEmail]: myName };
      await khataRef.update({
        status: 'active',
        acceptedAt: Date.now(),
        updatedAt: Date.now(),
        memberNames,
      });
      return res.status(200).json({ success: true });
    }

    // ── DECLINE / CANCEL invite ─────────────────────────────────────────────
    if (action === 'decline') {
      const entriesSnap = await khataRef.collection('entries').get();
      await Promise.all(
        entriesSnap.docs.map(async (d) => {
          try { await db.collection('shared_khata_proofs').doc(`${khataId}_${d.id}`).delete(); } catch {}
          await d.ref.delete();
        })
      );
      await khataRef.delete();
      return res.status(200).json({ success: true });
    }

    // ── GET entries ─────────────────────────────────────────────────────────
    if (action === 'entries') {
      const entriesSnap = await khataRef.collection('entries').get();
      const entries = entriesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      entries.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      return res.status(200).json({ success: true, entries });
    }

    // ── GET entry proof image (strict 2-member access) ──────────────────────
    if (action === 'get_entry_image') {
      const entryId = String(body.entryId || '').trim();
      if (!entryId) return res.status(400).json({ success: false, message: 'entryId is required.' });
      const proofSnap = await db.collection('shared_khata_proofs').doc(`${khataId}_${entryId}`).get();
      if (!proofSnap.exists) {
        return res.status(404).json({ success: false, message: 'No image attached to this entry.' });
      }
      const proofData = proofSnap.data() || {};
      return res.status(200).json({ success: true, imageData: proofData.imageData || null });
    }

    // ── ADD entry ───────────────────────────────────────────────────────────
    if (action === 'add_entry') {
      const amount = parseFloat(body.amount);
      if (!amount || amount <= 0) {
        return res.status(400).json({ success: false, message: 'Please enter a valid amount.' });
      }
      const paidBy = norm(body.paidBy || myEmail);
      if (!members.includes(paidBy)) {
        return res.status(400).json({ success: false, message: 'Invalid payer email.' });
      }
      const rawImg = typeof body.imageData === 'string' ? body.imageData.trim() : '';
      const hasValidImg = rawImg.startsWith('data:image/') && rawImg.length <= 450000;
      const entry = {
        paidBy,
        amount: Math.round(amount * 100) / 100,
        splitType: body.splitType || '50-50',
        note: String(body.note || '').trim(),
        date: body.date || new Date().toISOString().slice(0, 10),
        hasImage: hasValidImg,
        createdBy: myEmail,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      const added = await khataRef.collection('entries').add(entry);
      if (hasValidImg) {
        await db.collection('shared_khata_proofs').doc(`${khataId}_${added.id}`).set({
          khataId,
          entryId: added.id,
          imageData: rawImg,
          uploadedBy: myEmail,
          createdAt: Date.now(),
        });
      }
      await syncParentSummary(db, khataId);
      return res.status(200).json({ success: true, entry: { id: added.id, ...entry } });
    }

    // ── UPDATE entry ────────────────────────────────────────────────────────
    if (action === 'update_entry') {
      const entryId = String(body.entryId || '').trim();
      if (!entryId) return res.status(400).json({ success: false, message: 'entryId is required.' });
      const patch = body.patch || {};
      const proofRef = db.collection('shared_khata_proofs').doc(`${khataId}_${entryId}`);
      const rawImg = typeof patch.imageData === 'string' ? patch.imageData.trim() : '';
      const hasNewImg = rawImg.startsWith('data:image/') && rawImg.length <= 450000;

      const clean = {
        ...(patch.amount !== undefined ? { amount: Math.round((parseFloat(patch.amount) || 0) * 100) / 100 } : {}),
        ...(patch.paidBy && members.includes(norm(patch.paidBy)) ? { paidBy: norm(patch.paidBy) } : {}),
        ...(patch.splitType ? { splitType: patch.splitType } : {}),
        ...(patch.note !== undefined ? { note: String(patch.note || '').trim() } : {}),
        ...(patch.date ? { date: patch.date } : {}),
        ...(patch.removeImage === true ? { hasImage: false } : {}),
        ...(hasNewImg ? { hasImage: true } : {}),
        updatedBy: myEmail,
        updatedAt: Date.now(),
      };
      await khataRef.collection('entries').doc(entryId).update(clean);
      if (patch.removeImage === true) {
        try { await proofRef.delete(); } catch {}
      } else if (hasNewImg) {
        await proofRef.set({
          khataId,
          entryId,
          imageData: rawImg,
          uploadedBy: myEmail,
          updatedAt: Date.now(),
        });
      }
      await syncParentSummary(db, khataId);
      return res.status(200).json({ success: true });
    }

    // ── DELETE entry ────────────────────────────────────────────────────────
    if (action === 'delete_entry') {
      const entryId = String(body.entryId || '').trim();
      if (!entryId) return res.status(400).json({ success: false, message: 'entryId is required.' });
      try { await db.collection('shared_khata_proofs').doc(`${khataId}_${entryId}`).delete(); } catch {}
      await khataRef.collection('entries').doc(entryId).delete();
      await syncParentSummary(db, khataId);
      return res.status(200).json({ success: true });
    }

    return res.status(400).json({ success: false, message: 'Unknown action.' });
  } catch (e) {
    console.error('[shared-khata] Error:', e);
    return res.status(500).json({ success: false, message: e.message || 'Server error.' });
  }
};
