/**
 * ChronaBook Payment, Vercel Portal & Lifetime Premium Configuration
 * End-User Configuration Only (Zero Admin Secrets in APK)
 */

export const SUBSCRIPTION_PLANS = [
  { key: '1m', label: '1 Month', durationLabel: '30 Days', days: 30, amount: 49, perMonth: 49, badge: null, planName: 'ChronaBook Pro — 1 Month' },
  { key: '3m', label: '3 Months', durationLabel: '90 Days', days: 90, amount: 99, perMonth: 33, badge: '33% OFF', planName: 'ChronaBook Pro — 3 Months' },
  { key: '6m', label: '6 Months', durationLabel: '180 Days', days: 180, amount: 199, perMonth: 33, badge: 'POPULAR', planName: 'ChronaBook Pro — 6 Months' },
  { key: '1y', label: '1 Year', durationLabel: '365 Days', days: 365, amount: 299, perMonth: 25, badge: 'BEST VALUE', planName: 'ChronaBook Pro — 1 Year' },
];

export const PAYMENT_CONFIG = {
  appName: 'ChronaBook',
  planName: 'ChronaBook Pro',
  amount: 49,
  currency: 'INR',
  currencySymbol: '₹',
  billingType: 'Flexible Pro Passes (1M / 3M / 6M / 1Y)',
  refundWindowDays: 7,
  merchantName: 'ChronaBook',
  vercelBaseUrl: 'https://chronabook-app-vercel-web.vercel.app',
  apkDownloadUrl: 'https://github.com/Tushpendra-Kumar/ChronaBook-App-/releases/latest/download/ChronaBook.apk',
  firebaseProjectId: 'chronabook-3cdbd',
  features: [
    {
      id: 'wallet',
      title: 'Premium Private Wallet',
      desc: 'AES-256 Encrypted luxury wallet with custom categories, audit log & 30-day recycle bin'
    },
    {
      id: 'app_lock',
      title: 'Biometric App Lock',
      desc: 'Fingerprint, Face Unlock & PIN security protection for your private records'
    },
    {
      id: 'backup_sync',
      title: 'Advanced Cloud Backup & Sync',
      desc: 'Seamless multi-device synchronization & permanent cloud data restore'
    },
    {
      id: 'analytics',
      title: 'Financial Analytics & Smart Insights',
      desc: 'Interactive cashflow charts, monthly expense breakdowns & AI saving suggestions'
    },
    {
      id: 'reports',
      title: 'PDF & Excel Export Reports',
      desc: '1-click financial statements and tax expense reports ready for download'
    },
    {
      id: 'storage',
      title: 'Unlimited High-Res Storage',
      desc: 'Store unlimited receipts, bills, documents & media with zero compression'
    },
    {
      id: 'reminders',
      title: 'Smart Automated Reminders',
      desc: 'Recurring push alerts for bills, EMIs, medications & family routines'
    },
    {
      id: 'lifetime',
      title: 'Lifetime Updates & Support',
      desc: 'All future premium features & app updates included forever with zero recurring fees'
    }
  ]
};
