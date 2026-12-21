/**
 * sharedKhataService.js
 * Real-time 1-to-1 Shared Khata powered by Firebase Firestore.
 * - Strictly 2 users per khata (members: [emailA, emailB])
 * - Email ID Invite + Accept / Decline (no OTP required)
 * - Supports 50-50 Split, Full Udhaar, and Settlement entries
 * - Real-time onSnapshot listeners so both devices stay in sync
 */
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  query,
  where,
  onSnapshot,
  getDocs,
} from 'firebase/firestore';
import app from '../config/firebase';

const db = getFirestore(app);
const COLLECTION = 'shared_khatas';

export const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

export const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));

/**
 * Deterministic 1-to-1 ID for a pair of emails so the same two friends
 * always share a single isolated document.
 */
export const buildKhataId = (emailA, emailB) => {
  const pair = [normalizeEmail(emailA), normalizeEmail(emailB)].sort();
  const safeA = pair[0].replace(/[^a-z0-9]/g, '_');
  const safeB = pair[1].replace(/[^a-z0-9]/g, '_');
  return `sk_${safeA}__${safeB}`;
};

export const sendSharedKhataInvite = async (myUser, friendEmailRaw, friendNameRaw = '') => {
  const myEmail = normalizeEmail(myUser?.email);
  const friendEmail = normalizeEmail(friendEmailRaw);
  const myName = (myUser?.display_name || myUser?.full_name || myEmail.split('@')[0] || 'Friend').trim();
  const friendName = (friendNameRaw || friendEmail.split('@')[0] || 'Friend').trim();

  if (!isValidEmail(myEmail)) throw new Error('Your account email is missing. Please sign in with Google.');
  if (!isValidEmail(friendEmail)) throw new Error('Please enter a valid friend email address.');
  if (myEmail === friendEmail) throw new Error('You cannot start a Shared Khata with your own email.');

  const khataId = buildKhataId(myEmail, friendEmail);
  const ref = doc(db, COLLECTION, khataId);
  const snap = await getDoc(ref);

  if (snap.exists()) {
    const existing = snap.data();
    if (existing.status === 'active') {
      throw new Error(`You already have an active Shared Khata with ${friendEmail}.`);
    }
    if (existing.status === 'pending' && existing.invitedBy === myEmail) {
      throw new Error(`Invite already sent to ${friendEmail}. Waiting for them to accept.`);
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
    lastBalance: 0, // positive => members[0] gets from members[1]
    updatedAt: Date.now(),
    createdAt: snap.exists() ? (snap.data().createdAt || Date.now()) : Date.now(),
  };

  await setDoc(ref, payload);
  return { id: khataId, ...payload };
};

export const acceptSharedKhataInvite = async (khataId, myUser) => {
  const myEmail = normalizeEmail(myUser?.email);
  const myName = (myUser?.display_name || myUser?.full_name || myEmail.split('@')[0] || 'Friend').trim();
  const ref = doc(db, COLLECTION, khataId);
  await updateDoc(ref, {
    status: 'active',
    acceptedAt: Date.now(),
    updatedAt: Date.now(),
    [`memberNames.${myEmail.replace(/\./g, '\u2024')}`]: myName,
  }).catch(async () => {
    // Fallback if dot-path fails: merge full memberNames map
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      const memberNames = { ...(data.memberNames || {}), [myEmail]: myName };
      await updateDoc(ref, { status: 'active', acceptedAt: Date.now(), updatedAt: Date.now(), memberNames });
    }
  });
};

export const declineSharedKhataInvite = async (khataId) => {
  await deleteDoc(doc(db, COLLECTION, khataId));
};

export const deleteSharedKhata = async (khataId) => {
  const entriesRef = collection(db, COLLECTION, khataId, 'entries');
  const snap = await getDocs(entriesRef);
  await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  await deleteDoc(doc(db, COLLECTION, khataId));
};

/**
 * Listen to all 1-to-1 shared khatas involving myEmail.
 * Strictly returns only documents where myEmail is in `members`.
 */
export const listenSharedKhatas = (myEmailRaw, onData, onError) => {
  const myEmail = normalizeEmail(myEmailRaw);
  if (!isValidEmail(myEmail)) {
    onData({ active: [], incoming: [], sent: [] });
    return () => {};
  }

  const q = query(collection(db, COLLECTION), where('members', 'array-contains', myEmail));
  return onSnapshot(
    q,
    (snapshot) => {
      const active = [];
      const incoming = [];
      const sent = [];

      snapshot.forEach((docSnap) => {
        const data = { id: docSnap.id, ...docSnap.data() };
        const members = Array.isArray(data.members) ? data.members : [];
        if (members.length !== 2 || !members.includes(myEmail)) return;
        const otherEmail = members.find((m) => m !== myEmail) || '';
        const otherName = data.memberNames?.[otherEmail] || otherEmail.split('@')[0] || 'Friend';
        const enriched = { ...data, otherEmail, otherName };

        if (data.status === 'active') active.push(enriched);
        else if (data.status === 'pending' && data.invitedTo === myEmail) incoming.push(enriched);
        else if (data.status === 'pending' && data.invitedBy === myEmail) sent.push(enriched);
      });

      active.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      incoming.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      sent.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

      onData({ active, incoming, sent });
    },
    (err) => {
      if (onError) onError(err);
    }
  );
};

/**
 * Compute exact 1-to-1 split balance from entries relative to myEmail.
 * netBalance > 0 => Friend owes You
 * netBalance < 0 => You owe Friend
 */
export const computeSharedSummary = (entries, myEmailRaw) => {
  const myEmail = normalizeEmail(myEmailRaw);
  let totalExpense = 0;
  let myPaid = 0;
  let friendPaid = 0;
  let netBalance = 0;

  for (const e of entries || []) {
    const amt = parseFloat(e.amount) || 0;
    if (amt <= 0) continue;
    const paidByMe = normalizeEmail(e.paidBy) === myEmail;
    const splitType = e.splitType || '50-50'; // '50-50' | 'full' | 'settlement'

    if (splitType === 'settlement') {
      // Direct settlement payment: does not count as shared expense
      netBalance += paidByMe ? amt : -amt;
    } else if (splitType === 'full') {
      totalExpense += amt;
      if (paidByMe) {
        myPaid += amt;
        netBalance += amt; // Friend owes 100%
      } else {
        friendPaid += amt;
        netBalance -= amt; // You owe 100%
      }
    } else {
      // 50-50 equal split
      totalExpense += amt;
      if (paidByMe) {
        myPaid += amt;
        netBalance += amt / 2; // Friend owes 50%
      } else {
        friendPaid += amt;
        netBalance -= amt / 2; // You owe 50%
      }
    }
  }

  return {
    totalExpense: Math.round(totalExpense * 100) / 100,
    myPaid: Math.round(myPaid * 100) / 100,
    friendPaid: Math.round(friendPaid * 100) / 100,
    halfShare: Math.round((totalExpense / 2) * 100) / 100,
    netBalance: Math.round(netBalance * 100) / 100,
  };
};

const syncParentSummary = async (khataId) => {
  try {
    const entriesSnap = await getDocs(collection(db, COLLECTION, khataId, 'entries'));
    const entries = entriesSnap.docs.map((d) => d.data());
    const khataSnap = await getDoc(doc(db, COLLECTION, khataId));
    if (!khataSnap.exists()) return;
    const data = khataSnap.data();
    const firstEmail = data.members?.[0] || '';
    const sum = computeSharedSummary(entries, firstEmail);
    await updateDoc(doc(db, COLLECTION, khataId), {
      totalExpense: sum.totalExpense,
      firstMemberEmail: firstEmail,
      firstMemberNetBalance: sum.netBalance,
      entryCount: entries.length,
      updatedAt: Date.now(),
    });
  } catch {}
};

export const listenSharedEntries = (khataId, onData, onError) => {
  if (!khataId) return () => {};
  const entriesRef = collection(db, COLLECTION, khataId, 'entries');
  return onSnapshot(
    entriesRef,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
};

export const addSharedEntry = async (khataId, { paidBy, amount, splitType, note, date }, myUser) => {
  const numAmt = parseFloat(amount);
  if (!numAmt || numAmt <= 0) throw new Error('Please enter a valid amount.');
  const myEmail = normalizeEmail(myUser?.email);
  const entry = {
    paidBy: normalizeEmail(paidBy || myEmail),
    amount: Math.round(numAmt * 100) / 100,
    splitType: splitType || '50-50',
    note: String(note || '').trim(),
    date: date || new Date().toISOString().slice(0, 10),
    createdBy: myEmail,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  await addDoc(collection(db, COLLECTION, khataId, 'entries'), entry);
  await syncParentSummary(khataId);
};

export const updateSharedEntry = async (khataId, entryId, patch, myUser) => {
  const myEmail = normalizeEmail(myUser?.email);
  const clean = {
    ...patch,
    ...(patch.amount !== undefined ? { amount: Math.round((parseFloat(patch.amount) || 0) * 100) / 100 } : {}),
    ...(patch.paidBy ? { paidBy: normalizeEmail(patch.paidBy) } : {}),
    updatedBy: myEmail,
    updatedAt: Date.now(),
  };
  await updateDoc(doc(db, COLLECTION, khataId, 'entries', entryId), clean);
  await syncParentSummary(khataId);
};

export const deleteSharedEntry = async (khataId, entryId) => {
  await deleteDoc(doc(db, COLLECTION, khataId, 'entries', entryId));
  await syncParentSummary(khataId);
};

export const getKhataNetForUser = (khata, myEmailRaw) => {
  const myEmail = normalizeEmail(myEmailRaw);
  const raw = Number(khata?.firstMemberNetBalance) || 0;
  if (!khata?.firstMemberEmail) return 0;
  return normalizeEmail(khata.firstMemberEmail) === myEmail ? raw : -raw;
};
