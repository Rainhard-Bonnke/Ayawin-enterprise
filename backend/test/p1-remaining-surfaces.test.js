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

test("P1 document viewer exposes approval history and P1.4 reapplies tenant RLS", () => {
  const viewer = fs.readFileSync(
    path.resolve(__dirname, "../../src/features/documents/DocumentViewer.tsx"),
    "utf8",
  );
  const route = fs.readFileSync(path.resolve(__dirname, "../src/routes/v1/platform.js"), "utf8");
  const rlsMigration = fs.readFileSync(
    path.resolve(__dirname, "../migrations/162_p1_rls_and_application_role_completion.sql"),
    "utf8",
  );
  assert.match(viewer, /Approval timeline/);
  assert.match(viewer, /approval-history/);
  assert.match(route, /approval-history/);
  assert.match(route, /getApprovalRequestForDocument/);
  assert.match(rlsMigration, /FORCE ROW LEVEL SECURITY/);
  assert.match(rlsMigration, /ayawin_app/);
  assert.match(rlsMigration, /ayawin_worker/);
  assert.match(rlsMigration, /ayawin_migrations/);
});
