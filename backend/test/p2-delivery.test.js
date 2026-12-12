const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("P2.3 migration adds proof, dispatch, load sheet and re-delivery fields", () => {
  const sql = fs.readFileSync(path.resolve(__dirname, "../migrations/156_p2_delivery_completion.sql"), "utf8");
  assert.match(sql, /otp_code/);
  assert.match(sql, /recipient_name/);
  assert.match(sql, /gps_latitude/);
  assert.match(sql, /redelivery_of/);
  assert.match(sql, /erp_delivery_dispatches/);
  assert.match(sql, /erp_delivery_load_sheets/);
});

test("P2.3 sales routes expose dispatch, load, failed and re-delivery operations", () => {
  const route = fs.readFileSync(path.resolve(__dirname, "../src/routes/v1/sales.js"), "utf8");
  assert.match(route, /deliveries\/:id\/dispatch/);
  assert.match(route, /deliveries\/:id\/load-sheet/);
  assert.match(route, /deliveries\/:id\/fail/);
  assert.match(route, /deliveries\/:id\/redelivery/);
});

test("P2.3 document engine includes delivery documents", () => {
  const engine = fs.readFileSync(path.resolve(__dirname, "../src/services/documentEngine.js"), "utf8");
  assert.match(engine, /pick_list/);
  assert.match(engine, /load_sheet/);
  assert.match(engine, /proof_of_delivery/);
  assert.match(engine, /route_settlement_sheet/);
});
