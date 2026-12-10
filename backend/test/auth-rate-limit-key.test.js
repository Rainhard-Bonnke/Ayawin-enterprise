const test = require("node:test");
const assert = require("node:assert/strict");
const { authRateLimitKey } = require("../src/middleware/security");

function request({ ip, cloudflareIp, cloudflareRay }) {
  const headers = {
    "cf-connecting-ip": cloudflareIp,
    "cf-ray": cloudflareRay,
  };
  return {
    ip,
    get(name) {
      return headers[name.toLowerCase()];
    },
  };
}

test("auth limiter separates clients arriving through the local Cloudflare tunnel proxy", () => {
  const first = authRateLimitKey(request({
    ip: "::ffff:127.0.0.1",
    cloudflareIp: "198.51.100.10",
    cloudflareRay: "ray-one",
  }));
  const second = authRateLimitKey(request({
    ip: "::ffff:127.0.0.1",
    cloudflareIp: "198.51.100.11",
    cloudflareRay: "ray-two",
  }));

  assert.equal(first, "198.51.100.10");
  assert.equal(second, "198.51.100.11");
  assert.notEqual(first, second);
});

test("auth limiter normalizes IPv6 clients to their /64 network", () => {
  const first = authRateLimitKey(request({
    ip: "::ffff:127.0.0.1",
    cloudflareIp: "2001:db8:1234:5678:1111:2222:3333:4444",
    cloudflareRay: "ray-one",
  }));
  const second = authRateLimitKey(request({
    ip: "::ffff:127.0.0.1",
    cloudflareIp: "2001:db8:1234:5678:aaaa:bbbb:cccc:dddd",
    cloudflareRay: "ray-two",
  }));

  assert.equal(first, second);
});

test("auth limiter ignores Cloudflare headers from non-local connections", () => {
  const key = authRateLimitKey(request({
    ip: "203.0.113.20",
    cloudflareIp: "198.51.100.10",
    cloudflareRay: "untrusted-ray",
  }));

  assert.equal(key, "203.0.113.20");
});

test("auth limiter ignores invalid Cloudflare client addresses", () => {
  const key = authRateLimitKey(request({
    ip: "::ffff:127.0.0.1",
    cloudflareIp: "not-an-ip",
    cloudflareRay: "ray-one",
  }));

  assert.equal(key, "127.0.0.1");
});