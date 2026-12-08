/**
 * Payment Configuration
 * One-time ₹5 Lifetime Premium Setup
 */

module.exports = {
  planName: 'ChronaBook Lifetime Premium',
  amount: 5,
  currency: 'INR',
  currencySymbol: '₹',
  billingType: 'One-Time Lifetime Access',
  // Configurable UPI ID (can also be overridden via environment variable)
  defaultUpiId: process.env.ADMIN_UPI_ID || 'tushpendrakumar@okaxis',
  merchantName: 'CodeByTushu',
  supportEmail: 'tushpendrakumar@gmail.com',
};
