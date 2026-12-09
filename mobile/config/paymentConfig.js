/**
 * ChronaBook Payment, Vercel Portal & Lifetime Premium Configuration
 * End-User Configuration Only (Zero Admin Secrets in APK)
 */

export const PAYMENT_CONFIG = {
  appName: 'ChronaBook',
  planName: 'ChronaBook Lifetime Premium',
  amount: 5,
  currency: 'INR',
  currencySymbol: '₹',
  billingType: 'One-Time Payment (Lifetime Access)',
  refundWindowDays: 7,
  merchantName: 'CodeByTushu',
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
