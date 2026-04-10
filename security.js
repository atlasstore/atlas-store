// ════════════════════════════════════════════════════════════════
// security.js — ATLAS Security & Sanitization
// ════════════════════════════════════════════════════════════════

const AtlasSecurity = {
  // منع هجمات XSS
  sanitize: function(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
      .slice(0, 500);
  },

  // التحقق من صحة الإيميل
  isValidEmail: function(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  },

  // منع محاولات تخزين كميات ضخمة في localStorage
  safeStorage: {
    set: function(key, value, maxSizeKB = 500) {
      try {
        const str = JSON.stringify(value);
        if (str.length > maxSizeKB * 1024) {
          console.warn(`[Security] ${key} exceeds ${maxSizeKB}KB`);
          return false;
        }
        localStorage.setItem(key, str);
        return true;
      } catch(e) { return false; }
    },
    get: function(key, defaultValue = null) {
      try {
        const val = localStorage.getItem(key);
        return val ? JSON.parse(val) : defaultValue;
      } catch(e) { return defaultValue; }
    }
  }
};

// جعل المتغير عاماً ليستخدمه shop.html
if (typeof window !== 'undefined') {
  window.AtlasSecurity = AtlasSecurity;
}