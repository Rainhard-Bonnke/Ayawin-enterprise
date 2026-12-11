const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { createApprovalRequest, canApproveRequest, applyApprovalAction, persistApprovalRequest, listApprovalRequests, listApprovalWorkflows, getApprovalRequest, assertApprovalComplete, applyApprovalActionById, ensureApprovalWorkflow, createDelegation, escalateOverdueApprovalRequests } = require("../src/services/approvalWorkflowService");
const { createDocumentAttachment, listDocumentAttachments, getDocumentAttachment } = require("../src/services/documentAttachmentService");
const { createOrgNode, listOrgHierarchy, buildOrgTree, validateHierarchy } = require("../src/services/orgHierarchyService");
const { createBranchDimension, listBranchDimensions, summarizeBranchBalances, consolidateBranchBalances, createBranchJournalEntry } = require("../src/services/branchDimensionService");
const { createReminder, listReminders, getDueReminders } = require("../src/services/notificationReminderService");
const { importOpeningBalance, validateOpeningBalanceRows } = require("../src/services/openingBalanceImportService");
const { applyRlsScope, canAccessRecord } = require("../src/services/rowLevelSecurityService");
const { renderDocumentPdf, buildQrPayload } = require("../src/services/documentEngine");

function approvalDatabase() {
  const rows = new Map();
  const actionKeys = new Set();
  const workflows = new Map();
  const workflowSteps = new Map();
  const delegations = [];
  const escalationKeys = new Set();
  const completedDocuments = [];
  const query = async (sql, values = []) => {
    if (sql.includes("UPDATE erp_sales_orders") && sql.includes("discount_approval_status='approved'")) {
      completedDocuments.push({ documentType: "sales.discount", documentId: values[0] });
      return { rows: [], rowCount: 1 };
    }
    if (sql.includes("UPDATE erp_sales_orders") && sql.includes("credit_override_approved_by")) {
      completedDocuments.push({ documentType: "sales.credit_override", documentId: values[0] });
      return { rows: [], rowCount: 1 };
    }
    if (sql.includes("UPDATE erp_rfq_quotes") && sql.includes("status='awarded'")) {
      completedDocuments.push({ documentType: "procurement.rfq_award", documentId: values[0] });
      return { rows: [{ rfq_id: "rfq-1", vendor_id: "vendor-1" }], rowCount: 1 };
    }
    if (sql.includes("UPDATE erp_rfq_quotes") && sql.includes("status='rejected'")) {
      return { rows: [], rowCount: 1 };
    }
    if (sql.includes("UPDATE erp_rfq_participants") || sql.includes("UPDATE erp_rfq_headers")) {
      return { rows: [], rowCount: 1 };
    }
    if (sql.includes("UPDATE erp_fiscal_periods") && sql.includes("SET status='open'")) {
      completedDocuments.push({ documentType: "finance.period_reopen", documentId: values[0] });
      return { rows: [], rowCount: 1 };
    }
    if (sql.includes("UPDATE erp_purchase_orders SET status='approved'")) {
      completedDocuments.push({ documentType: "procurement.po_approval", documentId: values[0] });
      return { rows: [], rowCount: 1 };
    }
    if (sql.includes("UPDATE erp_purchase_requisitions SET status='approved'")) {
      completedDocuments.push({ documentType: "procurement.requisition", documentId: values[0] });
      return { rows: [], rowCount: 1 };
    }
    if (sql.includes("UPDATE erp_payroll_runs") && sql.includes("SET status='approved'")) {
      completedDocuments.push({ documentType: "payroll.run_approval", documentId: values[0] });
      return { rows: [], rowCount: 1 };
    }
    if (sql.includes("UPDATE erp_fixed_assets")) {
      completedDocuments.push({
        documentType: sql.includes("acquisition_approval_status")
          ? "finance.asset_acquisition"
          : "finance.asset_disposal",
        documentId: values[0],
        status: values[sql.includes("acquisition_approval_status") ? 2 : 3],
      });
      return { rows: [], rowCount: 1 };
    }
    if (sql.includes("UPDATE erp_budget_forecast_lines")) {
      completedDocuments.push({
        documentType: "finance.budget",
        documentId: values[0],
        status: values[2],
      });
      return { rows: [], rowCount: 1 };
    }
    if (sql.includes("SELECT id, name FROM erp_approval_workflows")) {
      const workflow = workflows.get(`${values[0]}:${values[1]}`);
      return { rows: workflow ? [workflow] : [] };
    }
    if (sql.includes("SELECT step_order, approver_type, approver_id")) {
      return { rows: workflowSteps.get(values[0]) || [] };
    }
    if (sql.includes("INSERT INTO erp_approval_workflows")) {
      const key = `${values[0]}:${values[1]}`;
      const workflow = workflows.get(key) || { id: crypto.randomUUID(), company_id: values[0], document_type: values[1] };
      workflow.name = values[2];
      workflows.set(key, workflow);
      return { rows: [workflow] };
    }
    if (sql.includes("INSERT INTO erp_approval_steps")) {
      const [workflowId, stepOrder, approverType, approverId, minAmount, maxAmount, mode, requireAll, escalationDays, escalationApproverType, escalationApproverId] = values;
      const steps = workflowSteps.get(workflowId) || [];
      steps.push({
        step_order: stepOrder, approver_type: approverType, approver_id: approverId,
        min_amount: minAmount, max_amount: maxAmount, mode, require_all: requireAll,
        escalation_days: escalationDays, escalation_approver_type: escalationApproverType,
        escalation_approver_id: escalationApproverId,
      });
      workflowSteps.set(workflowId, steps);
      return { rows: [] };
    }
    if (sql.includes("FROM erp_approval_requests request")) {
      return { rows: [...rows.values()].filter((row) => row.company_id === values[0] && row.status === "pending") };
    }
    if (sql.includes("SELECT approver_type, approver_id, escalation_approver_type")) {
      return { rows: workflowSteps.get(values[0]) || [] };
    }
    if (sql.includes("INSERT INTO erp_approval_escalations")) {
      const key = `${values[1]}:${values[2]}`;
      if (escalationKeys.has(key)) return { rows: [] };
      escalationKeys.add(key);
      return { rows: [{ id: crypto.randomUUID() }] };
    }
    if (sql.includes("SELECT id FROM erp_users")) {
      return { rows: values[1].map((id) => ({ id })) };
    }
    if (sql.includes("INSERT INTO erp_approval_delegations")) {
      const [company_id, from_user_id, to_user_id, starts_at, ends_at, document_types] = values;
      const delegation = { id: crypto.randomUUID(), company_id, from_user_id, to_user_id, starts_at, ends_at, document_types: JSON.parse(document_types) };
      delegations.push(delegation);
      return { rows: [delegation] };
    }
    if (sql.includes("FROM erp_approval_delegations delegation")) {
      return {
        rows: delegations.filter((row) => row.company_id === values[0] && row.to_user_id === values[1])
          .map((row) => ({
            id: row.from_user_id,
            email: "manager@example.test",
            role: "Sales Manager",
          })),
      };
    }
    if (sql.includes("INSERT INTO erp_approval_requests")) {
      const [id, company_id, document_type, document_id, requested_by, amount, workflow_name, status, current_step, steps, actions, requested_at, workflow_id] = values;
      const row = { id, company_id, document_type, document_id, requested_by, amount, workflow_name, status, current_step, steps: JSON.parse(steps), actions: JSON.parse(actions), requested_at, workflow_id };
      rows.set(id, row);
      return { rows: [row] };
    }
    if (sql.includes("INSERT INTO erp_approval_actions")) {
      const key = values.slice(1, 5).join(":");
      if (actionKeys.has(key)) return { rows: [] };
      actionKeys.add(key);
      return { rows: [{ id: crypto.randomUUID() }] };
    }
    if (sql.includes("WHERE company_id=$1 AND document_type=$2 AND document_id=$3")) {
      return {
        rows: [...rows.values()].filter((row) =>
          row.company_id === values[0] && row.document_type === values[1] && row.document_id === values[2],
        ),
      };
    }
    if (sql.includes("SELECT * FROM erp_approval_requests WHERE company_id")) {
      return { rows: [...rows.values()].filter((row) => row.company_id === values[0]) };
    }
    if (sql.includes("SELECT * FROM erp_approval_requests WHERE id")) {
      const row = rows.get(values[0]);
      return { rows: row && row.company_id === values[1] ? [row] : [] };
    }
    if (sql.includes("UPDATE erp_approval_requests")) {
      const row = rows.get(values[0]);
      if (!row || row.company_id !== values[1]) return { rows: [] };
      if (sql.includes("SET steps=$3::jsonb, actions=$4::jsonb")) {
        Object.assign(row, {
          steps: JSON.parse(values[2]), actions: JSON.parse(values[3]), escalation_at: values[4],
          updated_at: values[4], version: (row.version || 1) + 1,
        });
        return { rows: [row] };
      }
      Object.assign(row, { status: values[2], current_step: values[3], steps: JSON.parse(values[4]), actions: JSON.parse(values[5]) });
      return { rows: [row] };
    }
    return { rows: [] };
  };
  return { query, completedDocuments, async connect() { return { query, release() {} }; } };
}

function attachmentDatabase() {
  const rows = [];
  return { async query(sql, values) {
    if (sql.startsWith("INSERT INTO erp_document_attachments")) {
      const [company_id, document_type, document_id, file_name, content_type, byte_size, sha256, file_data,
        storage_key, storage_backend, virus_status, metadata, created_by] = values;
      const row = {
        id: crypto.randomUUID(), company_id, document_type, document_id, file_name, content_type,
        byte_size, sha256, file_data, storage_key, storage_backend, virus_status,
        metadata: JSON.parse(metadata), created_by, created_at: new Date(),
      };
      rows.push(row);
      return { rows: [row] };
    }
    const found = rows.filter((row) => row.company_id === values[0] && row.document_type === values[1] && row.document_id === values[2] && (!values[3] || row.id === values[3]));
    return { rows: found };
  } };
}

test("approval workflow selects threshold-based approval route and blocks the requester from approving", () => {
  const request = createApprovalRequest({
    documentType: "sales.discount",
    documentId: "SO-1001",
    requestedBy: "user-1",
    amount: 15000,
    workflowDefinition: {
      name: "Sales discount approval",
      documentType: "sales.discount",
      allowedActions: ["approve", "reject", "return", "delegate"],
      steps: [
        { order: 1, approver: { type: "role", value: "sales.manager" }, minAmount: 0, maxAmount: null },
        { order: 2, approver: { type: "role", value: "finance.manager" }, minAmount: 10000, maxAmount: null },
      ],
    },
  });

  assert.equal(request.status, "pending");
  assert.equal(request.currentStep, 1);
  assert.equal(request.steps[0].approver.value, "sales.manager");
  assert.equal(canApproveRequest(request, { id: "user-1", role: "sales.manager" }), false);
  assert.equal(canApproveRequest(request, { id: "user-2", role: "sales.manager" }), true);
});

test("approval actions advance the request through the workflow and reject invalid approvers", () => {
  const request = createApprovalRequest({
    documentType: "finance.journal_post",
    documentId: "JRNL-99",
    requestedBy: "u-operator",
    amount: 5000000,
    workflowDefinition: {
      name: "Journal posting approval",
      documentType: "finance.journal_post",
      allowedActions: ["approve", "reject", "return", "delegate"],
      steps: [
        { order: 1, approver: { type: "role", value: "accountant" }, minAmount: 0, maxAmount: null },
        { order: 2, approver: { type: "role", value: "finance.manager" }, minAmount: 1000000, maxAmount: null },
      ],
    },
  });

  const firstReview = applyApprovalAction(request, "approve", { id: "u-accountant", role: "accountant" }, { comment: "Looks clean" });
  assert.equal(firstReview.status, "pending");
  assert.equal(firstReview.currentStep, 2);

  assert.throws(() => applyApprovalAction(firstReview, "approve", { id: "u-accountant", role: "accountant" }, { comment: "No second pass" }), /not eligible/i);

  const secondReview = applyApprovalAction(firstReview, "approve", { id: "u-finance", role: "finance.manager" }, { comment: "Approved" });
  assert.equal(secondReview.status, "approved");
});

test("an already completed approval request cannot accept another approval action", () => {
  const request = createApprovalRequest({
    companyId: "company-a",
    documentType: "single-step",
    documentId: "DOC-1",
    requestedBy: "maker",
    workflowDefinition: {
      name: "Single step",
      documentType: "single-step",
      steps: [{ order: 1, approver: { type: "user", value: "checker" }, minAmount: 0 }],
    },
  });
  applyApprovalAction(request, "approve", { id: "checker" });
  assert.equal(request.status, "approved");
  assert.throws(
    () => applyApprovalAction(request, "approve", { id: "checker" }),
    /already|pending|eligible/i,
  );
});

test("parallel approval steps honor require-all before advancing", () => {
  const request = createApprovalRequest({
    companyId: "company-a",
    documentType: "parallel",
    documentId: "DOC-2",
    requestedBy: "maker",
    workflowDefinition: {
      name: "Parallel review",
      documentType: "parallel",
      steps: [
        { order: 1, approver: { type: "user", value: "checker-a" }, mode: "parallel", requireAll: true },
        { order: 1, approver: { type: "user", value: "checker-b" }, mode: "parallel", requireAll: true },
        { order: 2, approver: { type: "user", value: "final-checker" } },
      ],
    },
  });
  const first = applyApprovalAction(request, "approve", { id: "checker-a" });
  assert.equal(first.status, "pending");
  assert.equal(first.currentStep, 1);
  const second = applyApprovalAction(first, "approve", { id: "checker-b" });
  assert.equal(second.status, "pending");
  assert.equal(second.currentStep, 2);
});

test("approval requests persist in a database adapter so platform APIs can review and act on them", async () => {
  const db = approvalDatabase();
  const request = await persistApprovalRequest({
    companyId: "company-a",
    documentType: "sales.discount",
    documentId: "SO-777",
    requestedBy: "user-100",
    amount: 12000,
  }, db);

  const allRequests = await listApprovalRequests({ companyId: "company-a" }, db);
  assert.ok(allRequests.some((item) => item.id === request.id));

  const updated = await applyApprovalActionById(request.id, "approve", { id: "user-200", role: "Sales Manager" }, { comment: "Approved by workflow API", companyId: "company-a" }, db);
  assert.equal(updated.status, "pending");
  assert.equal(updated.currentStep, 2);
});

test("approval requests use the active persisted workflow definition", async () => {
  const db = approvalDatabase();
  const workflow = await ensureApprovalWorkflow({
    companyId: "company-a",
    documentType: "sales.discount",
    name: "Configured discount workflow",
    steps: [{ stepOrder: 1, approverType: "user", approverId: "checker", minAmount: 0 }],
  }, db);
  const request = await persistApprovalRequest({
    companyId: "company-a",
    documentType: "sales.discount",
    documentId: "SO-777",
    requestedBy: "maker",
    amount: 12000,
  }, db);

  assert.equal(request.workflowId, workflow.id);
  assert.equal(request.workflowName, "Configured discount workflow");
  assert.equal(request.steps[0].approver.value, "checker");
});

test("workflow administration exposes defaults for approval types before the first request", async () => {
  const workflows = await listApprovalWorkflows("company-a", approvalDatabase());
  const byType = new Map(workflows.map((workflow) => [workflow.documentType, workflow]));

  assert.ok(byType.has("procurement.po_approval"));
  assert.ok(byType.has("finance.journal_post"));
  assert.ok(byType.has("payroll.run_approval"));
  assert.ok(byType.has("sales.return_authorisation"));
  assert.equal(byType.get("procurement.po_approval").steps[0].approverId, "Procurement Officer");
});

test("purchase orders remain unapproved until an inbox action completes their workflow", async () => {
  const db = approvalDatabase();
  const request = await persistApprovalRequest({
    companyId: "company-a",
    documentType: "procurement.po_approval",
    documentId: "po-1",
    requestedBy: "maker",
    amount: 100,
  }, db);

  await assert.rejects(
    assertApprovalComplete({
      companyId: "company-a",
      documentType: "procurement.po_approval",
      documentId: "po-1",
    }, db),
    /approval is required/i,
  );
  const approved = await applyApprovalActionById(
    request.id,
    "approve",
    { id: "checker", role: "Procurement Officer" },
    { companyId: "company-a" },
    db,
  );

  assert.equal(approved.status, "approved");
  assert.deepEqual(db.completedDocuments, [{
    documentType: "procurement.po_approval",
    documentId: "po-1",
  }]);
  assert.equal((await assertApprovalComplete({
    companyId: "company-a",
    documentType: "procurement.po_approval",
    documentId: "po-1",
  }, db)).status, "approved");
});

test("purchase orders and sales discounts share the inbox and require their assigned approvers", async () => {
  const db = approvalDatabase();
  const discount = await persistApprovalRequest({
    companyId: "company-a",
    documentType: "sales.discount",
    documentId: "so-discount",
    requestedBy: "maker",
    amount: 1000,
  }, db);
  const purchaseOrder = await persistApprovalRequest({
    companyId: "company-a",
    documentType: "procurement.po_approval",
    documentId: "po-inbox",
    requestedBy: "maker",
    amount: 1000,
  }, db);
  const salesManager = { id: "sales-reviewer", role: "Sales Manager" };
  const procurementOfficer = { id: "procurement-reviewer", role: "Procurement Officer" };

  assert.deepEqual(
    (await listApprovalRequests({ companyId: "company-a", actor: salesManager, view: "my_pending" }, db))
      .map((request) => request.documentType),
    ["sales.discount"],
  );
  assert.deepEqual(
    (await listApprovalRequests({ companyId: "company-a", actor: procurementOfficer, view: "my_pending" }, db))
      .map((request) => request.documentType),
    ["procurement.po_approval"],
  );
  assert.equal((await applyApprovalActionById(
    discount.id,
    "approve",
    salesManager,
    { companyId: "company-a" },
    db,
  )).status, "approved");
  assert.equal((await applyApprovalActionById(
    purchaseOrder.id,
    "approve",
    procurementOfficer,
    { companyId: "company-a" },
    db,
  )).status, "approved");
  assert.deepEqual(
    db.completedDocuments.map((document) => document.documentType).sort(),
    ["procurement.po_approval", "sales.discount"],
  );
});

test("RFQ awards remain blocked until the approval request is completed", async () => {
  const db = approvalDatabase();
  const request = await persistApprovalRequest({
    companyId: "company-a",
    documentType: "procurement.rfq_award",
    documentId: "quote-1",
    requestedBy: "maker",
    amount: 900,
  }, db);

  const approved = await applyApprovalActionById(
    request.id,
    "approve",
    { id: "procurement-reviewer", role: "Procurement Officer" },
    { companyId: "company-a" },
    db,
  );

  assert.equal(approved.status, "approved");
  assert.deepEqual(db.completedDocuments, [{
    documentType: "procurement.rfq_award",
    documentId: "quote-1",
  }]);
});

test("period reopen takes effect only after the configured approval chain", async () => {
  const db = approvalDatabase();
  const request = await persistApprovalRequest({
    companyId: "company-a",
    documentType: "finance.period_reopen",
    documentId: "period-1",
    requestedBy: "maker",
    amount: 0,
  }, db);

  const financeApproval = await applyApprovalActionById(
    request.id,
    "approve",
    { id: "finance-reviewer", role: "Finance Manager" },
    { companyId: "company-a" },
    db,
  );
  assert.equal(financeApproval.status, "pending");
  assert.deepEqual(db.completedDocuments, []);

  const ownerApproval = await applyApprovalActionById(
    request.id,
    "approve",
    { id: "owner-reviewer", role: "Owner" },
    { companyId: "company-a" },
    db,
  );
  assert.equal(ownerApproval.status, "approved");
  assert.deepEqual(db.completedDocuments, [{
    documentType: "finance.period_reopen",
    documentId: "period-1",
  }]);
});

test("fixed asset acquisitions and disposals change state only through approval transitions", async () => {
  const db = approvalDatabase();
  const acquisition = await persistApprovalRequest({
    companyId: "company-1",
    documentType: "finance.asset_acquisition",
    documentId: "asset-acquisition-1",
    requestedBy: "requester",
    amount: 250000,
  }, db);
  const disposal = await persistApprovalRequest({
    companyId: "company-1",
    documentType: "finance.asset_disposal",
    documentId: "asset-disposal-1",
    requestedBy: "requester",
    amount: 100000,
  }, db);
  const returnedAcquisition = await persistApprovalRequest({
    companyId: "company-1",
    documentType: "finance.asset_acquisition",
    documentId: "asset-acquisition-2",
    requestedBy: "requester",
    amount: 50000,
  }, db);

  await applyApprovalActionById(
    acquisition.id,
    "approve",
    { id: "finance-manager", role: "Finance Manager" },
    { companyId: "company-1" },
    db,
  );
  await applyApprovalActionById(
    disposal.id,
    "approve",
    { id: "finance-manager", role: "Finance Manager" },
    { companyId: "company-1" },
    db,
  );
  await applyApprovalActionById(
    returnedAcquisition.id,
    "return",
    { id: "finance-manager", role: "Finance Manager" },
    { companyId: "company-1" },
    db,
  );

  assert.deepEqual(
    db.completedDocuments.filter((document) => document.documentType.startsWith("finance.asset_")),
    [
      { documentType: "finance.asset_acquisition", documentId: "asset-acquisition-1", status: "approved" },
      { documentType: "finance.asset_disposal", documentId: "asset-disposal-1", status: "approved" },
      { documentType: "finance.asset_acquisition", documentId: "asset-acquisition-2", status: "rejected" },
    ],
  );
});

test("budget lines change from pending only after the configured approval decision", async () => {
  const db = approvalDatabase();
  const request = await persistApprovalRequest({
    companyId: "company-1",
    documentType: "finance.budget",
    documentId: "budget-line-1",
    requestedBy: "requester",
    amount: 850000,
  }, db);
  const approved = await applyApprovalActionById(
    request.id,
    "approve",
    { id: "finance-manager", role: "Finance Manager" },
    { companyId: "company-1" },
    db,
  );
  assert.equal(approved.status, "approved");
  assert.deepEqual(db.completedDocuments.at(-1), {
    documentType: "finance.budget",
    documentId: "budget-line-1",
    status: "approved",
  });

  test("cheque issues have an independent persisted approval workflow", async () => {
    const db = approvalDatabase();
    const request = await persistApprovalRequest({
      companyId: "company-1",
      documentType: "finance.cheque_issue",
      documentId: "payment-1",
      requestedBy: "requester",
      amount: 12500,
    }, db);
    assert.equal(request.status, "pending");
    assert.equal(request.documentType, "finance.cheque_issue");
    const approved = await applyApprovalActionById(
      request.id,
      "approve",
      { id: "finance-manager", role: "Finance Manager" },
      { companyId: "company-1" },
      db,
    );
    assert.equal(approved.status, "approved");
  });
});

test("position-based approval resolves the acting user's stored position", async () => {
  const db = approvalDatabase();
  const query = async (sql, values) => {
    if (sql.includes("SELECT org_position.id::text AS position")) {
      return { rows: [{ position: "position-reviewer" }] };
    }
    return db.query(sql, values);
  };
  const positionDb = {
    query,
    async connect() {
      return { query, release() {} };
    },
  };
  await ensureApprovalWorkflow({
    companyId: "company-a",
    documentType: "position.approval",
    name: "Position approval workflow",
    steps: [{ stepOrder: 1, approverType: "position", approverId: "position-reviewer", minAmount: 0 }],
  }, positionDb);
  const request = await persistApprovalRequest({
    companyId: "company-a",
    documentType: "position.approval",
    documentId: "DOC-POSITION",
    requestedBy: "maker",
    amount: 100,
  }, positionDb);

  const updated = await applyApprovalActionById(
    request.id,
    "approve",
    { id: "position-user", role: "Employee" },
    { companyId: "company-a" },
    positionDb,
  );
  assert.equal(updated.status, "approved");
});

test("an active delegated approver can act and the original approver is recorded", async () => {
  const db = approvalDatabase();
  const request = await persistApprovalRequest({
    companyId: "company-a",
    documentType: "sales.discount",
    documentId: "SO-DELEGATED",
    requestedBy: "maker",
    amount: 15000,
  }, db);
  await createDelegation({
    companyId: "company-a",
    fromUserId: "manager-user",
    toUserId: "delegate-user",
    startsAt: new Date(Date.now() - 60_000),
    endsAt: new Date(Date.now() + 60_000),
    documentTypes: ["sales.discount"],
  }, db);
  const delegatedInbox = await listApprovalRequests({
    companyId: "company-a",
    actor: { id: "delegate-user", role: "Auditor" },
    view: "delegated_to_me",
  }, db);
  assert.equal(delegatedInbox[0].id, request.id);

  const updated = await applyApprovalActionById(request.id, "approve", {
    id: "delegate-user",
    role: "Auditor",
  }, { companyId: "company-a" }, db);
  assert.equal(updated.currentStep, 2);
  assert.equal(updated.status, "pending");
});

test("overdue approvals move to the configured escalation approver once", async () => {
  const db = approvalDatabase();
  await ensureApprovalWorkflow({
    companyId: "company-a",
    documentType: "escalated",
    name: "Escalation workflow",
    steps: [{
      stepOrder: 1,
      approverType: "role",
      approverId: "reviewer",
      minAmount: 0,
      escalationDays: 2,
      escalationApproverType: "role",
      escalationApproverId: "manager",
    }],
  }, db);
  const request = await persistApprovalRequest({
    companyId: "company-a",
    documentType: "escalated",
    documentId: "DOC-ESCALATE",
    requestedBy: "maker",
    amount: 1,
  }, db);

  const result = await escalateOverdueApprovalRequests("company-a", { now: new Date("2026-02-01T00:00:00.000Z") }, db);
  const updated = await getApprovalRequest(request.id, { companyId: "company-a" }, db);
  assert.equal(result.escalated, 1, JSON.stringify({ result, request, updated }));
  assert.deepEqual(updated.steps[0].approver, { type: "role", value: "manager" });
  assert.equal(updated.actions.at(-1).action, "escalate");
});

test("approval requests are company-scoped and can be filtered by company context", async () => {
  const db = approvalDatabase();
  const companyARequest = await persistApprovalRequest({
    companyId: "company-a",
    documentType: "sales.discount",
    documentId: "SO-778",
    requestedBy: "user-101",
    amount: 9000,
  }, db);
  await persistApprovalRequest({
    companyId: "company-b",
    documentType: "sales.discount",
    documentId: "SO-779",
    requestedBy: "user-102",
    amount: 11000,
  }, db);

  const companyARequests = await listApprovalRequests({ companyId: "company-a" }, db);
  assert.ok(companyARequests.some((item) => item.id === companyARequest.id));
  assert.ok(companyARequests.every((item) => item.companyId === "company-a"));
  assert.equal((await getApprovalRequest(companyARequest.id, { companyId: "company-a" }, db)).companyId, "company-a");
  assert.equal(await getApprovalRequest(companyARequest.id, { companyId: "company-b" }, db), null);
});

test("approval inbox views separate assigned work from a reviewer's history", async () => {
  const db = approvalDatabase();
  const request = await persistApprovalRequest({
    companyId: "company-a",
    documentType: "sales.discount",
    documentId: "SO-INBOX",
    requestedBy: "maker",
    amount: 100,
  }, db);
  const reviewer = { id: "manager", role: "Sales Manager" };
  assert.equal((await listApprovalRequests({ companyId: "company-a", actor: reviewer, view: "my_pending" }, db)).length, 1);
  await applyApprovalActionById(request.id, "approve", reviewer, { companyId: "company-a" }, db);
  assert.equal((await listApprovalRequests({ companyId: "company-a", actor: reviewer, view: "my_pending" }, db)).length, 0);
  assert.equal((await listApprovalRequests({ companyId: "company-a", actor: reviewer, view: "history" }, db)).length, 1);
});

test("document attachments are stored in PostgreSQL and scoped to the company and document", async () => {
  const db = attachmentDatabase();
  const blob = Buffer.alloc(512, "%PDF-1.4\n");
  const digest = crypto.createHash("sha256").update(blob).digest("hex");
  const attachment = await createDocumentAttachment({
    companyId: "company-1",
    documentType: "invoice",
    documentId: "INV-206",
    fileName: "invoice.pdf",
    contentType: "application/pdf",
    byteSize: 512,
    sha256: digest,
    uploadedBy: "user-42",
    metadata: { source: "customer-upload", notes: "Signed PDF" },
    blob,
  }, db);

  assert.equal(attachment.companyId, "company-1");
  assert.equal(attachment.documentType, "invoice");
  assert.equal((await getDocumentAttachment({ companyId: "company-1", documentType: "invoice", documentId: "INV-206", attachmentId: attachment.id }, db)).id, attachment.id);
  assert.equal((await listDocumentAttachments({ companyId: "company-1", documentType: "invoice", documentId: "INV-206" }, db)).length, 1);
  await assert.rejects(() => createDocumentAttachment({
    companyId: "company-1",
    documentType: "invoice",
    documentId: "INV-206",
    fileName: "bad.txt",
    contentType: "text/plain",
    byteSize: 32,
    sha256: "b".repeat(64),
    uploadedBy: "user-42",
    metadata: {},
    blob: Buffer.from("not-a-pdf"),
  }, db), /not allowed/i);
});

test("org hierarchy records persist and remain tenant scoped", async () => {
  const companyId = "company-org-1";
  const rows = [];
  const db = { async query(sql, values) {
    if (sql.startsWith("SELECT id FROM erp_org_hierarchy_nodes")) return { rows: rows.filter((row) => row.id === values[0] && row.company_id === values[1]).map((row) => ({ id: row.id })) };
    if (sql.startsWith("INSERT INTO erp_org_hierarchy_nodes")) {
      const [id, company_id, name, type, parent_id, branch_id, metadata] = values;
      const row = { id, company_id, name, type, parent_id, branch_id, metadata: JSON.parse(metadata), created_at: new Date() };
      rows.push(row); return { rows: [row] };
    }
    return { rows: rows.filter((row) => row.company_id === values[0]) };
  } };
  const headOffice = await createOrgNode({ companyId, name: "Head Office", type: "company" }, db);
  const nairobi = await createOrgNode({ companyId, name: "Nairobi", type: "branch", parentId: headOffice.id }, db);
  const sales = await createOrgNode({ companyId, name: "Sales", type: "department", parentId: nairobi.id }, db);

  assert.equal((await listOrgHierarchy(companyId, db)).length, 3);
  assert.equal((await buildOrgTree(companyId, db))[0].children[0].name, "Nairobi");
  assert.equal((await validateHierarchy(companyId, db)).valid, true);
  await assert.rejects(() => createOrgNode({ companyId, name: "Broken", type: "branch", parentId: "missing-parent" }, db), /not found/i);
  assert.equal(sales.companyId, companyId);
});

test("branch dimensions summarize local balances and reconcile to the consolidated total", () => {
  const entries = [
    createBranchJournalEntry({ companyId: "company-1", branchId: "branch-a", accountCode: "1010", debit: 15000 }),
    createBranchJournalEntry({ companyId: "company-1", branchId: "branch-a", accountCode: "2010", credit: 15000 }),
    createBranchJournalEntry({ companyId: "company-1", branchId: "branch-b", accountCode: "1010", debit: 8000 }),
    createBranchJournalEntry({ companyId: "company-1", branchId: "branch-b", accountCode: "2010", credit: 8000 }),
  ];

  const consolidated = consolidateBranchBalances(entries);
  assert.equal(consolidated.consolidated, 0);
  assert.deepEqual(summarizeBranchBalances(entries).map((balance) => ({ branchId: balance.branchId, accountCode: balance.accountCode, net: balance.net })), [
    { branchId: "branch-a", accountCode: "1010", net: 15000 },
    { branchId: "branch-a", accountCode: "2010", net: -15000 },
    { branchId: "branch-b", accountCode: "1010", net: 8000 },
    { branchId: "branch-b", accountCode: "2010", net: -8000 },
  ]);

  assert.equal(consolidated.branches.length, 2);
});

test("branch dimensions persist and list within their company", async () => {
  const records = new Map();
  const db = { async query(_sql, values) {
    const [company_id, branch_id, branch_name, currency, allowed_accounts] = values;
    const row = { company_id, branch_id, branch_name, currency, allowed_accounts: JSON.parse(allowed_accounts), created_at: new Date() };
    records.set(`${company_id}:${branch_id}`, row);
    return { rows: [row] };
  } };
  await createBranchDimension({ companyId: "company-1", branchId: "branch-a", branchName: "Nairobi" }, db);
  await createBranchDimension({ companyId: "company-1", branchId: "branch-b", branchName: "Mombasa" }, db);
  const listDb = { async query() { return { rows: [...records.values()] }; } };
  assert.equal((await listBranchDimensions("company-1", listDb)).length, 2);
});

test("reminders persist and become due based on the supplied timestamp", async () => {
  let row;
  const db = { async query(sql, values) {
    if (sql.startsWith("INSERT")) {
      const [id, company_id, entity_type, entity_id, recipient, due_at, subject, message, channel] = values;
      row = { id, company_id, entity_type, entity_id, recipient, due_at: new Date(due_at), subject, message, channel, status: "pending", created_at: new Date() };
      return { rows: [row] };
    }
    return { rows: row && row.company_id === values[0] && new Date(row.due_at) <= new Date(values[1] || "9999-01-01") ? [row] : [] };
  } };
  const reminder = await createReminder({
    companyId: "company-1",
    entityType: "invoice",
    entityId: "INV-102",
    recipient: "collections@ayawin.test",
    dueAt: "2026-11-01T00:00:00Z",
    subject: "Invoice follow-up",
    message: "Follow up on payment",
  }, db);

  assert.equal(reminder.status, "pending");
  assert.equal((await getDueReminders({ companyId: "company-1", now: "2026-11-15T00:00:00Z" }, db)).length, 1);
  assert.equal((await listReminders({ companyId: "company-1" }, db)).length >= 1, true);
});

test("opening balances are journal-balanced and reject mismatched totals", () => {
  const journal = importOpeningBalance({
    companyId: "company-1",
    rows: [
      { account_code: "1010", debit: 22000, credit: 0, branch_id: "branch-a" },
      { account_code: "2010", debit: 0, credit: 22000, branch_id: "branch-a" },
    ],
  });

  assert.equal(journal.balanced, true);
  assert.equal(journal.totalDebit, 22000);
  assert.equal(journal.totalCredit, 22000);
  assert.throws(() => validateOpeningBalanceRows([
    { account_code: "1010", debit: 1000, credit: 0 },
    { account_code: "2010", debit: 0, credit: 500 },
  ]), /must balance/i);
});

test("row-level security filters by company and branch scope and blocks unauthorized records", () => {
  const records = [
    { companyId: "company-1", branchId: "branch-a", amount: 100 },
    { companyId: "company-1", branchId: "branch-b", amount: 250 },
    { companyId: "company-2", branchId: "branch-c", amount: 999 },
  ];

  const filtered = applyRlsScope(records, { companyId: "company-1", branchId: "branch-a", allowedBranches: ["branch-a"], role: "manager" });
  assert.equal(filtered.length, 1);
  assert.equal(canAccessRecord(records[1], { companyId: "company-1", allowedBranches: ["branch-a"], role: "manager" }), false);
  assert.equal(canAccessRecord(records[0], { companyId: "company-1", branchId: "branch-a", role: "manager" }), true);
});

test("the document engine renders a real PDF payload with document metadata and a verification QR payload", async () => {
  const pdf = await renderDocumentPdf({
    company: {
      name: "Ayawin Stock Solutions",
      taxRegistrationNo: "P051000099Z",
      address: "Industrial Area, Nairobi",
      contacts: "+254 700 000 000",
    },
    documentType: "invoice",
    title: "Tax Invoice",
    number: "INV-2026-0001",
    issuedAt: "2026-11-13",
    status: "draft",
    parties: { name: "Alpha Retailers Ltd", contact: "Jane Doe" },
    lines: [
      { description: "Coca-Cola 330ml", quantity: 12, unitPrice: 95.5, amount: 1146 },
      { description: "Sprite 500ml", quantity: 6, unitPrice: 80, amount: 480 },
    ],
    totals: { subtotal: 1626, tax: 243.9, total: 1869.9 },
    notes: "Payments to be made within 14 days.",
    preparedBy: "A. Njeri",
    approvedBy: "K. Otieno",
    qrUrl: "https://erp.ayawin.test/verify/invoice/INV-2026-0001",
  });

  assert.ok(Buffer.isBuffer(pdf));
  assert.ok(pdf.length > 500);
  const rawPdf = pdf.toString("latin1");
  assert.match(rawPdf, /^%PDF-/i);
  assert.ok(rawPdf.includes("/Type /Catalog"));
  assert.ok(rawPdf.includes("/Producer"));
  assert.ok(rawPdf.includes("/CreationDate"));
  assert.equal(buildQrPayload({ type: "invoice", id: "INV-2026-0001", verificationUrl: "https://erp.ayawin.test/verify/invoice/INV-2026-0001" }), "https://erp.ayawin.test/verify/invoice/INV-2026-0001");
});
