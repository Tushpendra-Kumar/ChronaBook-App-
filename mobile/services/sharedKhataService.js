/**
 * sharedKhataService.js
 * Real-time 1-to-1 Shared Khata backed by Vercel Firebase Admin API (/api/shared-khata).
 * - Zero Firestore client-auth permission errors
 * - Strictly 2 users per khata (enforced server-side)
 * - Works even if the invited friend hasn't downloaded/logged into the app yet
 * - Auto-syncs live via lightweight polling while screen is open
 */
import { PAYMENT_CONFIG } from '../config/paymentConfig';

const API_URL = `${PAYMENT_CONFIG.vercelBaseUrl}/api/shared-khata`;
const POLL_MS = 4000;

export const normalizeEmail = (email) => String(email || '').trim().toLowerCase();
export const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));

const callApi = async (payload) => {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  let data = {};
  try {
    data = await res.json();
  } catch {}
  if (!res.ok || data.success === false) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data;
};

export const sendSharedKhataInvite = async (myUser, friendEmailRaw, friendNameRaw = '') => {
  const myEmail = normalizeEmail(myUser?.email);
  const friendEmail = normalizeEmail(friendEmailRaw);
  const myName = (myUser?.display_name || myUser?.full_name || myEmail.split('@')[0] || 'Friend').trim();
  const friendName = (friendNameRaw || friendEmail.split('@')[0] || 'Friend').trim();

  if (!isValidEmail(myEmail)) throw new Error('Your account email is missing. Please sign in with Google.');
  if (!isValidEmail(friendEmail)) throw new Error('Please enter a valid friend email address.');
  if (myEmail === friendEmail) throw new Error('You cannot start a Shared Khata with your own email.');

  const res = await callApi({
    action: 'invite',
    email: myEmail,
    myName,
    friendEmail,
    friendName,
  });
  return res.khata;
};

export const acceptSharedKhataInvite = async (khataId, myUser) => {
  const myEmail = normalizeEmail(myUser?.email);
  const myName = (myUser?.display_name || myUser?.full_name || myEmail.split('@')[0] || 'Friend').trim();
  await callApi({
    action: 'accept',
    email: myEmail,
    myName,
    khataId,
  });
};

export const declineSharedKhataInvite = async (khataId, myEmail) => {
  await callApi({
    action: 'decline',
    email: normalizeEmail(myEmail),
    khataId,
  });
};

export const listenSharedKhatas = (myEmailRaw, onData, onError) => {
  const myEmail = normalizeEmail(myEmailRaw);
  if (!isValidEmail(myEmail)) {
    onData({ active: [], incoming: [], sent: [] });
    return () => {};
  }

  let stopped = false;
  const fetchList = async () => {
    try {
      const data = await callApi({ action: 'list', email: myEmail });
      if (!stopped) {
        onData({
          active: data.active || [],
          incoming: data.incoming || [],
          sent: data.sent || [],
        });
      }
    } catch (err) {
      if (!stopped && onError) onError(err);
    }
  };

  fetchList();
  const timer = setInterval(fetchList, POLL_MS);
  return () => {
    stopped = true;
    clearInterval(timer);
  };
};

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
    halfShare: Math.round((totalExpense / 2) * 100) / 100,
    netBalance: Math.round(netBalance * 100) / 100,
  };
};

export const listenSharedEntries = (khataId, myEmailRaw, onData, onError) => {
  const myEmail = normalizeEmail(myEmailRaw);
  if (!khataId || !isValidEmail(myEmail)) return () => {};

  let stopped = false;
  const fetchEntries = async () => {
    try {
      const data = await callApi({ action: 'entries', email: myEmail, khataId });
      if (!stopped) onData(data.entries || []);
    } catch (err) {
      if (!stopped && onError) onError(err);
    }
  };

  fetchEntries();
  const timer = setInterval(fetchEntries, POLL_MS);
  return () => {
    stopped = true;
    clearInterval(timer);
  };
};

export const addSharedEntry = async (khataId, { paidBy, amount, splitType, note, date, imageData }, myUser) => {
  const numAmt = parseFloat(amount);
  if (!numAmt || numAmt <= 0) throw new Error('Please enter a valid amount.');
  const myEmail = normalizeEmail(myUser?.email);
  await callApi({
    action: 'add_entry',
    email: myEmail,
    khataId,
    paidBy: normalizeEmail(paidBy || myEmail),
    amount: numAmt,
    splitType: splitType || '50-50',
    note: String(note || '').trim(),
    date: date || new Date().toISOString().slice(0, 10),
    ...(imageData ? { imageData } : {}),
  });
};

export const getSharedEntryImage = async (khataId, entryId, myEmailRaw) => {
  const res = await callApi({
    action: 'get_entry_image',
    email: normalizeEmail(myEmailRaw),
    khataId,
    entryId,
  });
  return res.imageData || null;
};

export const updateSharedEntry = async (khataId, entryId, patch, myUser) => {
  await callApi({
    action: 'update_entry',
    email: normalizeEmail(myUser?.email),
    khataId,
    entryId,
    patch,
  });
};

export const deleteSharedEntry = async (khataId, entryId, myEmailRaw) => {
  await callApi({
    action: 'delete_entry',
    email: normalizeEmail(myEmailRaw),
    khataId,
    entryId,
  });
};

export const getKhataNetForUser = (khata, myEmailRaw) => {
  const myEmail = normalizeEmail(myEmailRaw);
  const raw = Number(khata?.firstMemberNetBalance) || 0;
  if (!khata?.firstMemberEmail) return 0;
  return normalizeEmail(khata.firstMemberEmail) === myEmail ? raw : -raw;
};
