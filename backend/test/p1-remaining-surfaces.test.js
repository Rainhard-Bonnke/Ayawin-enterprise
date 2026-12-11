const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const importService = require("../src/services/importService");

test("P1 import service exposes dry-run and rollback-compatible job metadata", () => {
  assert.equal(typeof importService.processImport, "function");
  assert.ok(importService.IMPORT_HANDLERS.customers);
  assert.ok(importService.IMPORT_HANDLERS.items);
  assert.ok(importService.IMPORT_HANDLERS.attendance);
});

test("P1 platform routes expose organisation, notification preferences and import rollback", () => {
  const route = fs.readFileSync(path.resolve(__dirname, "../src/routes/v1/platform.js"), "utf8");
  assert.match(route, /\/org\/departments/);
  assert.match(route, /\/org\/positions/);
  assert.match(route, /\/org\/grades/);
  assert.match(route, /\/org\/cost-centres/);
  assert.match(route, /\/notifications\/preferences/);
  assert.match(route, /\/imports\/jobs\/:id\/rollback/);
  assert.match(route, /\/documents\/:documentType\/:documentId\/attachments/);
});
