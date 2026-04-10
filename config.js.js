// ════════════════════════════════════════════════════════════════
// config.js — ATLAS Keys System (PUBLIC KEYS ONLY)
// ════════════════════════════════════════════════════════════════

const ATLAS_CONFIG = {

  // ─────────────────────────────────────────────────────────────
  // CJ Dropshipping API Key
  // ─────────────────────────────────────────────────────────────
  CJ_API_KEY: "CJ4989867@api@8048f11685314a35a328ab10ea596dcd",

  // ─────────────────────────────────────────────────────────────
  // PayPal Client ID (Frontend only - safe to expose)
  // Get yours at: developer.paypal.com → My Apps → Client ID
  // ─────────────────────────────────────────────────────────────
  PAYPAL_CLIENT_ID: "AYAXQRU18KZHc-DVF0gC0daAhW0aojz0ndQM32SkVcb4vqAIpUgrq0wk5K0pysMpdK7wE_b_zGRITiIR",

  // ─────────────────────────────────────────────────────────────
  // Profit Margin (USD)
  // ─────────────────────────────────────────────────────────────
  PROFIT_MARGIN: 15,

};

// Make global for shop.html
if (typeof window !== 'undefined') {
  window.ATLAS_CONFIG = ATLAS_CONFIG;
}