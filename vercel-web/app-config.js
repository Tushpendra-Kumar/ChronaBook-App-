// Centralized Brand & Firebase Web Configuration for Vercel Web Portal
window.APP_PORTAL_CONFIG = {
  appName: "ChronaBook",
  tagline: "Your Time. Your Ledger. Your Life.",
  brandBy: "CodeByTushu",
  adminEmail: "tushpendrakumar@gmail.com",
  supportEmail: "codebytushu@gmail.com",
  vercelBaseUrl: "https://chronabook-app-vercel-web.vercel.app",
  apkDownloadUrl: "https://github.com/Tushpendra-Kumar/ChronaBook-App-/releases/latest/download/ChronaBook.apk",
  githubRepoUrl: "https://github.com/Tushpendra-Kumar/ChronaBook-App-",
  planName: "ChronaBook Pro",
  planId: "chronabook_pro",
  priceInr: 49,
  plans: [
    { key: "1m", label: "1 Month", days: 30, amount: 49 },
    { key: "3m", label: "3 Months", days: 90, amount: 99 },
    { key: "6m", label: "6 Months", days: 180, amount: 199 },
    { key: "1y", label: "1 Year", days: 365, amount: 299 }
  ],
  refundWindowDays: 7,
  firebaseConfig: {
    apiKey: "AIzaSyBPTJFPjFWmk62Xe-S8MGwILyqDRJoW_dM",
    authDomain: "chronabook-3cdbd.firebaseapp.com",
    projectId: "chronabook-3cdbd",
    storageBucket: "chronabook-3cdbd.firebasestorage.app",
    messagingSenderId: "471101528252",
    appId: "1:471101528252:web:52651705539d502fbed8b9",
    measurementId: "G-JVP9JZPK3N"
  }
};
