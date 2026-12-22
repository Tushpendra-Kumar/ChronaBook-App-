const { initializeApp, cert, getApps } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'tushpendrakumar@gmail.com').toLowerCase().trim();
const APP_NAME = process.env.APP_NAME || 'ChronaBook';
const SUBSCRIPTION_PLANS = {
  '1m': { key: '1m', label: '1 Month', durationLabel: '30 Days', days: 30, priceInr: 49, perMonth: 49, badge: null, planName: 'ChronaBook Pro — 1 Month' },
  '3m': { key: '3m', label: '3 Months', durationLabel: '90 Days', days: 90, priceInr: 99, perMonth: 33, badge: null, planName: 'ChronaBook Pro — 3 Months' },
  '6m': { key: '6m', label: '6 Months', durationLabel: '180 Days', days: 180, priceInr: 199, perMonth: 33, badge: 'Popular', planName: 'ChronaBook Pro — 6 Months' },
  '1y': { key: '1y', label: '1 Year', durationLabel: '365 Days', days: 365, priceInr: 299, perMonth: 25, badge: 'BEST VALUE', planName: 'ChronaBook Pro — 1 Year' },
};
const DEFAULT_PLAN_KEY = '1m';
const getPlanByKey = (key) => SUBSCRIPTION_PLANS[String(key || '').toLowerCase().trim()] || SUBSCRIPTION_PLANS[DEFAULT_PLAN_KEY];
const PLAN_NAME = process.env.PLAN_NAME || SUBSCRIPTION_PLANS[DEFAULT_PLAN_KEY].planName;
const PRICE_INR = Number(process.env.PRICE_INR || SUBSCRIPTION_PLANS[DEFAULT_PLAN_KEY].priceInr);
const REFUND_WINDOW_DAYS = Number(process.env.REFUND_WINDOW_DAYS || 7);

let _app = null;
let _db = null;
let _auth = null;

function parseServiceAccount() {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
  if (!raw) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON environment variable is not configured.');
  }

  let jsonStr = raw;
  if (!raw.startsWith('{')) {
    // Support base64-encoded service account JSON
    jsonStr = Buffer.from(raw, 'base64').toString('utf8');
  }

  const parsed = JSON.parse(jsonStr);
  if (parsed.private_key && typeof parsed.private_key === 'string') {
    parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
  }
  return parsed;
}

function getFirebaseAdmin() {
  if (!_app) {
    const apps = getApps();
    if (apps.length > 0) {
      _app = apps[0];
    } else {
      const sa = parseServiceAccount();
      _app = initializeApp({ credential: cert(sa) });
    }
    _db = getFirestore(_app);
    _auth = getAuth(_app);
  }
  return { app: _app, db: _db, auth: _auth };
}

function applyCors(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-webhook-signature, x-webhook-timestamp');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return true;
  }
  return false;
}

async function verifyBearerToken(req) {
  const header = req.headers.authorization || req.headers.Authorization || '';
  if (!header.startsWith('Bearer ')) {
    const err = new Error('Missing Authorization Bearer token.');
    err.statusCode = 401;
    throw err;
  }
  const idToken = header.slice(7).trim();
  if (!idToken) {
    const err = new Error('Empty Bearer token.');
    err.statusCode = 401;
    throw err;
  }
  const { auth } = getFirebaseAdmin();
  try {
    const decoded = await auth.verifyIdToken(idToken);
    return decoded;
  } catch (e) {
    const err = new Error('Invalid or expired Firebase ID token.');
    err.statusCode = 401;
    throw err;
  }
}

async function verifyAdminRequest(req) {
  const decoded = await verifyBearerToken(req);
  const email = (decoded.email || '').toLowerCase().trim();
  if (email !== ADMIN_EMAIL) {
    const err = new Error('Forbidden: Admin privileges required.');
    err.statusCode = 403;
    throw err;
  }
  return decoded;
}

module.exports = {
  ADMIN_EMAIL,
  APP_NAME,
  PLAN_NAME,
  PRICE_INR,
  SUBSCRIPTION_PLANS,
  DEFAULT_PLAN_KEY,
  getPlanByKey,
  REFUND_WINDOW_DAYS,
  FieldValue,
  getFirebaseAdmin,
  applyCors,
  verifyBearerToken,
  verifyAdminRequest,
};
