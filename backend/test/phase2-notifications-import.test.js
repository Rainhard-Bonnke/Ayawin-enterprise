const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("Phase 2 in-app notification persistence exists", () => {
  const migration = fs.readFileSync(path.resolve(__dirname, "../migrations/137_phase2_platform_persistence.sql"), "utf8");
  assert.match(migration, /CREATE TABLE IF NOT EXISTS erp_notifications/);
  assert.match(migration, /unread BOOLEAN NOT NULL DEFAULT TRUE/);
});

test("Phase 2 import jobs persist status, report, backup and rollback columns", () => {
  const migration = fs.readFileSync(path.resolve(__dirname, "../migrations/137_phase2_platform_persistence.sql"), "utf8");
  assert.match(migration, /CREATE TABLE IF NOT EXISTS erp_import_jobs/);
  for (const column of ["status", "row_count", "error_count", "report", "backup_key", "applied_at", "rolled_back_at"]) {
    assert.match(migration, new RegExp(column));
  }
});

test("notification reminder service uses its persisted table rather than module maps", () => {
  const service = fs.readFileSync(path.resolve(__dirname, "../src/services/notificationReminderService.js"), "utf8");
  assert.doesNotMatch(service, /new Map|new Set/);
  assert.match(service, /erp_notification_reminders/);
});

test("fake-service guard source rejects module-level business Maps, Sets and arrays", () => {
  const service = fs.readFileSync(path.resolve(__dirname, "../src/services/notificationReminderService.js"), "utf8");
  assert.doesNotMatch(service, /new Map|new Set|const .*\[\]/);
});
