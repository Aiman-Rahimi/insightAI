// js/currencies.js — Full currency registry with symbols, codes, names
// Selected currency is stored in window.AppCurrency

window.CURRENCIES = [
  // Major (shown by default in picker)
  { code: 'USD', symbol: '$',    name: 'US Dollar',        major: true },
  { code: 'MYR', symbol: 'RM',   name: 'Malaysian Ringgit',major: true },
  { code: 'SGD', symbol: 'S$',   name: 'Singapore Dollar', major: true },
  { code: 'EUR', symbol: '€',    name: 'Euro',             major: true },
  { code: 'GBP', symbol: '£',    name: 'British Pound',    major: true },
  { code: 'JPY', symbol: '¥',    name: 'Japanese Yen',     major: true },
  { code: 'AUD', symbol: 'A$',   name: 'Australian Dollar',major: true },
  { code: 'CAD', symbol: 'C$',   name: 'Canadian Dollar',  major: true },
  { code: 'IDR', symbol: 'Rp',   name: 'Indonesian Rupiah',major: true },
  { code: 'THB', symbol: '฿',    name: 'Thai Baht',        major: true },
  { code: 'PHP', symbol: '₱',    name: 'Philippine Peso',  major: true },
  { code: 'VND', symbol: '₫',    name: 'Vietnamese Dong',  major: true },
  { code: 'INR', symbol: '₹',    name: 'Indian Rupee',     major: true },
  { code: 'CNY', symbol: '¥',    name: 'Chinese Yuan',     major: true },
  { code: 'KRW', symbol: '₩',    name: 'South Korean Won', major: true },
  { code: 'AED', symbol: 'د.إ',  name: 'UAE Dirham',       major: false },
  { code: 'SAR', symbol: '﷼',    name: 'Saudi Riyal',      major: false },
  { code: 'CHF', symbol: 'Fr',   name: 'Swiss Franc',      major: false },
  { code: 'BRL', symbol: 'R$',   name: 'Brazilian Real',   major: false },
  { code: 'MXN', symbol: 'Mex$', name: 'Mexican Peso',     major: false },
  { code: 'ZAR', symbol: 'R',    name: 'South African Rand',major: false },
  { code: 'NGN', symbol: '₦',    name: 'Nigerian Naira',   major: false },
  { code: 'EGP', symbol: 'E£',   name: 'Egyptian Pound',   major: false },
  { code: 'PKR', symbol: '₨',    name: 'Pakistani Rupee',  major: false },
  { code: 'BDT', symbol: '৳',    name: 'Bangladeshi Taka', major: false },
  { code: 'MMK', symbol: 'K',    name: 'Myanmar Kyat',     major: false },
  { code: 'KHR', symbol: '៛',    name: 'Cambodian Riel',   major: false },
  { code: 'LAK', symbol: '₭',    name: 'Lao Kip',          major: false },
  { code: 'BND', symbol: 'B$',   name: 'Brunei Dollar',    major: false },
  { code: 'NZD', symbol: 'NZ$',  name: 'New Zealand Dollar',major: false },
  { code: 'HKD', symbol: 'HK$',  name: 'Hong Kong Dollar', major: false },
  { code: 'TWD', symbol: 'NT$',  name: 'Taiwan Dollar',    major: false },
  { code: 'PLN', symbol: 'zł',   name: 'Polish Złoty',     major: false },
  { code: 'SEK', symbol: 'kr',   name: 'Swedish Krona',    major: false },
  { code: 'NOK', symbol: 'kr',   name: 'Norwegian Krone',  major: false },
  { code: 'DKK', symbol: 'kr',   name: 'Danish Krone',     major: false },
];

// Default selected currency
window.AppCurrency = window.CURRENCIES.find(c => c.code === 'USD');

/**
 * Format a number as currency string
 * @param {number} value
 * @param {object} currency - optional override, defaults to AppCurrency
 * @param {boolean} compact - use compact notation (K, M, B)
 */
window.formatCurrency = function(value, currency, compact = false) {
  const cur = currency || window.AppCurrency;
  if (!cur) return value.toLocaleString();

  if (compact) {
    let formatted, suffix = '';
    if (Math.abs(value) >= 1e9) {
      formatted = (value / 1e9).toFixed(2).replace(/\.?0+$/, '');
      suffix = 'B';
    } else if (Math.abs(value) >= 1e6) {
      formatted = (value / 1e6).toFixed(2).replace(/\.?0+$/, '');
      suffix = 'M';
    } else if (Math.abs(value) >= 1e3) {
      formatted = (value / 1e3).toFixed(1).replace(/\.?0+$/, '');
      suffix = 'K';
    } else {
      formatted = value.toFixed(2).replace(/\.?0+$/, '');
    }
    return `${cur.symbol}${formatted}${suffix}`;
  }

  // JPY, KRW, VND, KHR, LAK, MMK — no decimal places
  const noDecimal = ['JPY','KRW','VND','KHR','LAK','MMK','IDR'];
  const decimals = noDecimal.includes(cur.code) ? 0 : 2;

  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: cur.code,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    }).format(value);
  } catch {
    // Fallback for custom currencies not in Intl
    const num = value.toFixed(decimals).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return `${cur.symbol}${num}`;
  }
};
