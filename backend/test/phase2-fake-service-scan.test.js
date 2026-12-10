const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");

test("Phase 2 fake-service guard passes on backend services", () => {
  const script = path.resolve(__dirname, "../scripts/scan-fake-services.cjs");
  const result = spawnSync(process.execPath, [script], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stdout || result.stderr);
  assert.match(result.stdout, /"ok":true/);
});
