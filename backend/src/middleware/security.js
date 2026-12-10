const rateLimit = require("express-rate-limit");
const helmet = require("helmet");
const ipaddr = require("ipaddr.js");

function normalizedIpKey(value) {
  if (typeof value !== "string" || !ipaddr.isValid(value)) return "unknown";
  const address = ipaddr.process(value);
  if (address.kind() === "ipv4") return address.toString();
  const bytes = address.toByteArray();
  for (let index = 8; index < bytes.length; index += 1) bytes[index] = 0;
  return `${ipaddr.fromByteArray(bytes).toNormalizedString()}/64`;
}

function authRateLimitKey(req) {
  const connectionAddress = req.ip;
  const isLocalProxy = typeof connectionAddress === "string"
    && ipaddr.isValid(connectionAddress)
    && ipaddr.process(connectionAddress).range() === "loopback";
  const cloudflareAddress = req.get?.("cf-connecting-ip");
  if (isLocalProxy && req.get?.("cf-ray") && cloudflareAddress && ipaddr.isValid(cloudflareAddress)) {
    return normalizedIpKey(cloudflareAddress);
  }
  return normalizedIpKey(connectionAddress);
}

function isMpesaCallbackRequest(req) {
  const path = String(req.originalUrl || req.path || "").split("?")[0];
  return path.startsWith("/api/v1/callbacks/mpesa/")
    || path === "/api/v1/integrations/mpesa/callback";
}

const apiLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 60_000,
  max: Number(process.env.RATE_LIMIT_MAX) || 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests" },
  skip: isMpesaCallbackRequest,
});

const mpesaCallbackLimiter = rateLimit({
  windowMs: Number(process.env.MPESA_CALLBACK_RATE_LIMIT_WINDOW_MS) || 60_000,
  max: Number(process.env.MPESA_CALLBACK_RATE_LIMIT_MAX) || 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many M-Pesa callbacks" },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX) || 20,
  keyGenerator: authRateLimitKey,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many authentication attempts" },
});

function applySecurity(app) {
  app.use(
    helmet({
      contentSecurityPolicy: process.env.NODE_ENV === "production",
      hsts: process.env.NODE_ENV === "production",
    }),
  );
  app.use("/api/v1/callbacks/mpesa", mpesaCallbackLimiter);
  app.use("/api/v1/integrations/mpesa/callback", mpesaCallbackLimiter);
  app.use("/api/v1", apiLimiter);
  app.use("/api/v1/auth/login", authLimiter);
  app.use("/api/v1/auth/mfa/verify", authLimiter);
}

module.exports = { applySecurity, apiLimiter, authLimiter, authRateLimitKey, isMpesaCallbackRequest, mpesaCallbackLimiter };
