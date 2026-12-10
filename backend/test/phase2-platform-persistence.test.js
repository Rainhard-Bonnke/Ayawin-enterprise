const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const migration137 = fs.readFileSync(path.resolve(__dirname, "../migrations/137_phase2_platform_persistence.sql"), "utf8").replace(/\r\n/g, "\n");
const migration145 = fs.readFileSync(path.resolve(__dirname, "../migrations/145_approval_escalation.sql"), "utf8").replace(/\r\n/g, "\n");

test("Phase 2 migration contains approval, attachment, dimension, document, notification and import persistence", () => {
  for (const table of [
    "erp_approval_workflows",
    "erp_approval_steps",
    "erp_approval_delegations",
    "erp_approval_actions",
    "erp_org_grades",
    "erp_cost_centres",
    "erp_dimension_gl_balances",
    "erp_documents",
    "erp_notifications",
    "erp_import_jobs",
  ]) {
    assert.match(migration137, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
  }
  assert.match(migration137, /ALTER TABLE erp_document_attachments/);
  assert.match(migration137, /storage_key/);
  assert.match(migration137, /virus_status/);
});

test("approval action insert is unique and uses the request row lock transaction", () => {
  const service = fs.readFileSync(path.resolve(__dirname, "../src/services/approvalWorkflowService.js"), "utf8");
  assert.match(service, /FOR UPDATE/);
  assert.match(service, /erp_approval_actions/);
  assert.match(service, /ON CONFLICT \(request_id, step_order, actor_id, action\) DO NOTHING/);
});

test("approval escalation target configuration and event history are tenant scoped", () => {
  assert.match(migration145, /escalation_approver_type TEXT/);
  assert.match(migration145, /CREATE TABLE IF NOT EXISTS erp_approval_escalations/);
  assert.match(migration145, /ALTER TABLE erp_approval_workflows ENABLE ROW LEVEL SECURITY/);
  assert.match(migration145, /ALTER TABLE erp_approval_steps ENABLE ROW LEVEL SECURITY/);
  assert.match(migration145, /ALTER TABLE erp_approval_escalations ENABLE ROW LEVEL SECURITY/);
});

test("requester cannot approve and concurrent duplicate actions are protected", () => {
  const service = require("../src/services/approvalWorkflowService");
  const request = {
    id: "approval-test",
    requestedBy: "requester-user",
    currentStep: 1,
    status: "pending",
    steps: [{ order: 1, approver: { type: "role", value: "Sales Manager" }, status: "pending" }],
    actions: [],
  };
  assert.throws(() => service.applyApprovalAction(request, "approve", { id: "requester-user", role: "Sales Manager" }), /eligible|approve|requester/i);
  assert.equal(service.canApproveRequest(request, { id: "reviewer-user", role: "Sales Manager" }), true);
});

test("document attachment service persists metadata and validates size/type", () => {
  const attachment = require("../src/services/documentAttachmentService");
  assert.ok(attachment.ALLOWED_MIME_TYPES.has("application/pdf"));
  assert.equal(attachment.MAX_ATTACHMENT_BYTES, 5 * 1024 * 1024);
});
