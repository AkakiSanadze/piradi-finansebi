/**
 * პირადი ფინანსები - Money & Currency Utility
 * ყველა თანხა ინახება მთელ თეთრებში / ცენტებში (Integer).
 * ლარი და დოლარი არასოდეს იკრიბება პირდაპირ.
 */
(function (global) {
  'use strict';

  const SUPPORTED_CURRENCIES = ['GEL', 'USD'];

  const CURRENCY_SYMBOLS = {
    GEL: '₾',
    USD: '$'
  };

  const CURRENCY_NAMES = {
    GEL: 'ლარი (GEL)',
    USD: 'აშშ დოლარი (USD)'
  };

  /**
   * გარდაქმნის ათწილად რიცხვს ან სტრიქონს მთელ თეთრებში/ცენტებში (Integer).
   * მაგ: 12.50 -> 1250, "12,50" -> 1250, "-45.20" -> -4520
   */
  function toCents(val) {
    if (val === null || val === undefined || val === '') {
      return 0;
    }
    if (typeof val === 'number') {
      if (!Number.isFinite(val)) return 0;
      return Math.round(val * 100);
    }
    if (typeof val === 'string') {
      // ვასუფთავებთ სიმბოლოებისგან (ვალუტა, სივრცეები)
      let cleaned = val
        .replace(/[₾$]/g, '')
        .replace(/\s+/g, '')
        .replace(/,/g, '.');

      const num = parseFloat(cleaned);
      if (Number.isNaN(num) || !Number.isFinite(num)) {
        return 0;
      }
      return Math.round(num * 100);
    }
    return 0;
  }

  /**
   * გარდაქმნის მთელ თეთრებს ათწილად რიცხვად.
   * მაგ: 1250 -> 12.5
   */
  function toMajorUnits(cents) {
    if (typeof cents !== 'number' || !Number.isFinite(cents)) return 0;
    return cents / 100;
  }

  /**
   * აფორმატებს თანხას საჩვენებლად.
   * მაგ: format(1250, 'GEL') -> "12.50 ₾"
   *     format(1250, 'USD') -> "$12.50"
   */
  function format(cents, currency = 'GEL', options = {}) {
    const curr = (currency || 'GEL').toUpperCase();
    const amount = toMajorUnits(cents);
    const absAmount = Math.abs(amount);

    const parts = absAmount.toFixed(2).split('.');
    // ათასეულების დაყოფა სივრცით
    const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    const formattedNum = integerPart + '.' + parts[1];

    const sign = cents < 0 ? '-' : (options.showPositiveSign && cents > 0 ? '+' : '');

    if (curr === 'USD') {
      return `${sign}$${formattedNum}`;
    }
    // GEL
    return `${sign}${formattedNum} ₾`;
  }

  /**
   * უსაფრთხო შეკრება იმავე ვალუტის ფარგლებში
   */
  function add(cents1, cents2, curr1 = 'GEL', curr2 = 'GEL') {
    if (curr1 !== curr2) {
      throw new Error(`ვალუტების შეუსაბამობა: შეუძლებელია ${curr1} და ${curr2} შეკრება`);
    }
    return (cents1 || 0) + (cents2 || 0);
  }

  /**
   * უსაფრთხო გამოკლება იმავე ვალუტის ფარგლებში
   */
  function subtract(cents1, cents2, curr1 = 'GEL', curr2 = 'GEL') {
    if (curr1 !== curr2) {
      throw new Error(`ვალუტების შეუსაბამობა: შეუძლებელია ${curr1} და ${curr2} გამოკლება`);
    }
    return (cents1 || 0) - (cents2 || 0);
  }

  /**
   * ამოწმებს, არის თუ არა ვალუტა მხარდაჭერილი
   */
  function isValidCurrency(curr) {
    return typeof curr === 'string' && SUPPORTED_CURRENCIES.includes(curr.toUpperCase());
  }

  const Money = {
    SUPPORTED_CURRENCIES,
    CURRENCY_SYMBOLS,
    CURRENCY_NAMES,
    toCents,
    toMajorUnits,
    format,
    add,
    subtract,
    isValidCurrency
  };

  // ექსპორტი ბრაუზერის ან Node გარემოსთვის
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Money;
  }
  if (typeof global !== 'undefined') {
    global.PFApp = global.PFApp || {};
    global.PFApp.Money = Money;
  }
})(typeof window !== 'undefined' ? window : globalThis);
