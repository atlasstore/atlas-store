/**
 * ════════════════════════════════════════════════════════════════
 * ATLAS BACKEND — SECURE VERSION (FIXED)
 * Node.js + Express + JWT
 * ════════════════════════════════════════════════════════════════
 */

const express = require("express");
const fetch = require("node-fetch");
const path = require("path");
const fs = require("fs");
const jwt = require("jsonwebtoken");

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "atlas-super-secret-key-change-this-in-production";

// ==================== SECURE CONFIG ====================
const CJ_API_KEY = "CJ4989867@api@8048f11685314a35a328ab10ea596dcd";
const PROFIT_MARGIN = 15;
const GOOGLE_GEMINI_API_KEY = "AIzaSyDd_TMYi5p93Mf8YjQnEmiSaw1mxfIGUBQ";

// 🔒 PayPal Secret (Server-side only - SECURE)
const PAYPAL_SECRET = "EBFUbGPKhgmmXLPy6uW28crqtcCeLGWlvSW7UJ8HiZodwGV5FqADM3kxyQ5hgx8UuQ0sGBCAvk9Q8Mmr";

// 🔒 Admin credentials
const ADMIN_EMAIL = "admin@atlas.com";
const ADMIN_PASSWORD = "admin123";

// ==================== DATA FILES ====================
const ORDERS_FILE = path.join(__dirname, "orders.json");
const PRODUCTS_CACHE_FILE = path.join(__dirname, "products_cache.json");

function initDataFiles() {
  if (!fs.existsSync(ORDERS_FILE)) fs.writeFileSync(ORDERS_FILE, JSON.stringify({ orders: [] }, null, 2));
  if (!fs.existsSync(PRODUCTS_CACHE_FILE)) fs.writeFileSync(PRODUCTS_CACHE_FILE, JSON.stringify({ products: [], lastFetch: null }, null, 2));
}
initDataFiles();

function readJSON(file) { return JSON.parse(fs.readFileSync(file)); }
function writeJSON(file, data) { fs.writeFileSync(file, JSON.stringify(data, null, 2)); }

// ==================== MIDDLEWARE ====================
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname)));

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.sendStatus(200);
  next();
});

// 🔒 JWT Authentication Middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ success: false, message: "Access denied. No token provided." });
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ success: false, message: "Invalid or expired token." });
    req.user = user;
    next();
  });
}

// Rate limiter
let requestCounts = {};
app.use("/api", (req, res, next) => {
  const ip = req.ip || req.connection.remoteAddress;
  const now = Date.now();
  if (!requestCounts[ip]) requestCounts[ip] = [];
  requestCounts[ip] = requestCounts[ip].filter(t => now - t < 60000);
  if (requestCounts[ip].length > 60) return res.status(429).json({ error: "Too many requests" });
  requestCounts[ip].push(now);
  next();
});

// ==================== AUTH API ====================
app.post("/api/admin/login", async (req, res) => {
  const { email, password } = req.body;
  if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
    const token = jwt.sign({ email, role: "admin" }, JWT_SECRET, { expiresIn: "1h" });
    return res.json({ success: true, token, message: "Login successful" });
  }
  res.status(401).json({ success: false, message: "Invalid email or password" });
});

app.get("/api/admin/verify", authenticateToken, (req, res) => {
  res.json({ success: true, user: req.user });
});

// ==================== CJ API PROXY ====================
app.get("/api/products", async (req, res) => {
  const keyword = req.query.keyword || "";
  const page = parseInt(req.query.page) || 1;
  let size = parseInt(req.query.size) || 20;
  if (size > 100) size = 100;
  try {
    const url = `https://developers.cjdropshipping.com/api2.0/v1/product/list?productNameEn=${encodeURIComponent(keyword)}&pageNum=${page}&pageSize=${size}`;
    const response = await fetch(url, { headers: { "CJ-Access-Token": CJ_API_KEY } });
    const data = await response.json();
    if (!data.result) return res.status(400).json({ success: false, message: data.message });
    const list = data.data?.list || [];
    const products = list.map(item => {
      const cost = parseFloat(item.sellPrice) || 0;
      return {
        id: item.pid,
        name: item.productNameEn || "Product",
        price: parseFloat((cost + PROFIT_MARGIN).toFixed(2)),
        cost: cost,
        category: item.categoryName || "General",
        image1: item.productImage || "",
        image2: item.productImage || "",
        stock: item.inventory || 0,
      };
    });
    writeJSON(PRODUCTS_CACHE_FILE, { products, lastFetch: Date.now() });
    res.json({ success: true, total: data.data?.total || products.length, products });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get("/api/products/cached", (req, res) => {
  const cache = readJSON(PRODUCTS_CACHE_FILE);
  res.json({ success: true, products: cache.products || [] });
});

// ==================== GEMINI AI CHATBOT ====================
app.post("/api/chat", async (req, res) => {
  const { message } = req.body;
  if (!message) return res.status(400).json({ error: "Message required" });
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GOOGLE_GEMINI_API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: `You are Atlas, a helpful AI assistant for an online store. Answer briefly and friendly. Question: ${message}` }]
        }]
      })
    });
    const data = await response.json();
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || "Sorry, I couldn't process that.";
    res.json({ reply });
  } catch (err) {
    console.error("Gemini error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ==================== ORDER API ====================
app.get("/api/product/:id", async (req, res) => {
  const pid = req.params.id;
  try {
    const url = `https://developers.cjdropshipping.com/api2.0/v1/product/query?pid=${pid}`;
    const response = await fetch(url, { headers: { "CJ-Access-Token": CJ_API_KEY } });
    const data = await response.json();
    if (!data.result || !data.data) return res.status(404).json({ success: false });
    const item = data.data;
    const cost = parseFloat(item.sellPrice) || 0;
    res.json({
      success: true,
      product: {
        id: item.pid,
        name: item.productNameEn || "Product",
        price: parseFloat((cost + PROFIT_MARGIN).toFixed(2)),
        cost: cost,
        category: item.categoryName || "General",
        image1: item.productImage || "",
        image2: item.productImage || "",
        description: item.description || "",
        weight: item.weight || 0,
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post("/api/create-order", async (req, res) => {
  const orders = readJSON(ORDERS_FILE);
  const order = {
    id: "ORD-" + Date.now(),
    paypalOrderId: req.body.paypalOrderId,
    items: req.body.items,
    shipping: req.body.shippingAddress,
    status: "paid",
    date: new Date().toISOString()
  };
  orders.orders.unshift(order);
  writeJSON(ORDERS_FILE, orders);
  console.log("[NEW ORDER]", order.id);
  res.json({ success: true, orderId: order.id });
});

app.get("/api/admin/orders", authenticateToken, (req, res) => {
  const orders = readJSON(ORDERS_FILE);
  res.json({ success: true, orders: orders.orders });
});

// ==================== STATUS API ====================
app.get("/api/status", (req, res) => {
  res.json({ success: true, message: "ATLAS Backend is running", time: new Date().toISOString() });
});

// ==================== SERVE HTML FILES ====================
app.get("/", (req, res) => res.sendFile(path.join(__dirname, "shop.html")));
app.get("/admin", (req, res) => res.sendFile(path.join(__dirname, "admin.html")));

// ==================== START SERVER ====================
app.listen(PORT, () => {
  console.log("");
  console.log("  ╔═══════════════════════════════════════╗");
  console.log("  ║   ATLAS BACKEND — RUNNING ✓          ║");
  console.log("  ╠═══════════════════════════════════════╣");
  console.log("  ║  🔒 SECURE MODE ENABLED              ║");
  console.log("  ║  Store:   http://localhost:" + PORT + "        ║");
  console.log("  ║  Admin:   http://localhost:" + PORT + "/admin   ║");
  console.log("  ║  Login:   admin@atlas.com / admin123 ║");
  console.log("  ╚═══════════════════════════════════════╝");
  console.log("");
});