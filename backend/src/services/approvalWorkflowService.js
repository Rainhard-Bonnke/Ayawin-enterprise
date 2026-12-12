const pool = require("../db");
const leaveApproval = require("./leaveApprovalService");

async function withCompanyDb(companyId, db, work) {
  if (db === pool && typeof pool.withTenantTransaction === "function") {
    return pool.withTenantTransaction(companyId, work);
  }
  return work(db);
}

const DEFAULT_WORKFLOWS = Object.freeze({
  "sales.discount": {
    name: "Sales discount approval",
    documentType: "sales.discount",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Sales Manager" }, minAmount: 0, maxAmount: null, mode: "sequential" },
      { order: 2, approver: { type: "role", value: "Finance Manager" }, minAmount: 10000, maxAmount: null, mode: "sequential" },
    ],
  },
  "sales.credit_override": {
    name: "Credit override approval",
    documentType: "sales.credit_override",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Sales Manager" }, minAmount: 0, maxAmount: null, mode: "sequential" },
      { order: 2, approver: { type: "role", value: "Finance Manager" }, minAmount: 50000, maxAmount: null, mode: "sequential" },
    ],
  },
  "procurement.po_approval": {
    name: "Purchase order approval",
    documentType: "procurement.po_approval",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Procurement Officer" }, minAmount: 0, maxAmount: null, mode: "sequential" },
      { order: 2, approver: { type: "role", value: "Finance Manager" }, minAmount: 250000, maxAmount: null, mode: "sequential" },
    ],
  },
  "procurement.requisition": {
    name: "Purchase requisition approval",
    documentType: "procurement.requisition",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Procurement Officer" }, minAmount: 0, maxAmount: null, mode: "sequential" },
      { order: 2, approver: { type: "role", value: "Finance Manager" }, minAmount: 250000, maxAmount: null, mode: "sequential" },
    ],
  },
  "procurement.rfq_award": {
    name: "RFQ award approval",
    documentType: "procurement.rfq_award",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Procurement Officer" }, minAmount: 0, maxAmount: null, mode: "sequential" },
      { order: 2, approver: { type: "role", value: "Finance Manager" }, minAmount: 250000, maxAmount: null, mode: "sequential" },
    ],
  },
  "finance.supplier_payment_batch": {
    name: "Supplier payment batch approval",
    documentType: "finance.supplier_payment_batch",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Finance Manager" }, minAmount: 0, maxAmount: null, mode: "sequential" },
    ],
  },
  "finance.expense_claim": {
    name: "Expense claim approval",
    documentType: "finance.expense_claim",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Finance Manager" }, minAmount: 0, maxAmount: null, mode: "sequential" },
    ],
  },
  "hr.leave_application": {
    name: "Leave application approval",
    documentType: "hr.leave_application",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "HR Officer" }, minAmount: 0, maxAmount: null, mode: "sequential" },
    ],
  },
  "hr.employee_claim": {
    name: "Employee claim approval",
    documentType: "hr.employee_claim",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "HR Officer" }, minAmount: 0, maxAmount: null, mode: "sequential" },
      { order: 2, approver: { type: "role", value: "Finance Manager" }, minAmount: 25000, maxAmount: null, mode: "sequential" },
    ],
  },
  "inventory.stock_adjustment": {
    name: "Stock adjustment approval",
    documentType: "inventory.stock_adjustment",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Storekeeper" }, minAmount: 0, maxAmount: null, mode: "sequential" },
      { order: 2, approver: { type: "role", value: "Finance Manager" }, minAmount: 50000, maxAmount: null, mode: "sequential" },
    ],
  },
  "inventory.stocktake_variance": {
    name: "Stocktake variance approval",
    documentType: "inventory.stocktake_variance",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Storekeeper" }, minAmount: 0, maxAmount: null, mode: "sequential" },
      { order: 2, approver: { type: "role", value: "Finance Manager" }, minAmount: 50000, maxAmount: null, mode: "sequential" },
    ],
  },
  "inventory.transfer_discrepancy": {
    name: "Transfer discrepancy approval",
    documentType: "inventory.transfer_discrepancy",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Storekeeper" }, minAmount: 0, maxAmount: null, mode: "sequential" },
      { order: 2, approver: { type: "role", value: "Finance Manager" }, minAmount: 50000, maxAmount: null, mode: "sequential" },
    ],
  },
  "finance.budget": {
    name: "Budget approval",
    documentType: "finance.budget",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Finance Manager" }, minAmount: 0, maxAmount: null, mode: "sequential" },
    ],
  },
  "finance.asset_acquisition": {
    name: "Asset acquisition approval",
    documentType: "finance.asset_acquisition",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Finance Manager" }, minAmount: 0, maxAmount: null, mode: "sequential" },
    ],
  },
  "finance.asset_disposal": {
    name: "Asset disposal approval",
    documentType: "finance.asset_disposal",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Finance Manager" }, minAmount: 0, maxAmount: null, mode: "sequential" },
    ],
  },
  "finance.period_reopen": {
    name: "Period reopen approval",
    documentType: "finance.period_reopen",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Finance Manager" }, minAmount: 0, maxAmount: null, mode: "sequential" },
      { order: 2, approver: { type: "role", value: "Owner" }, minAmount: 0, maxAmount: null, mode: "sequential" },
    ],
  },
  "sales.promotion": {
    name: "Promotion approval",
    documentType: "sales.promotion",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Sales Manager" }, minAmount: 0, maxAmount: null, mode: "sequential" },
      { order: 2, approver: { type: "role", value: "Finance Manager" }, minAmount: 0, maxAmount: null, mode: "sequential" },
    ],
  },
  "sales.price_override": {
    name: "Price override approval",
    documentType: "sales.price_override",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Sales Manager" }, minAmount: 0, maxAmount: null, mode: "sequential" },
      { order: 2, approver: { type: "role", value: "Finance Manager" }, minAmount: 10000, maxAmount: null, mode: "sequential" },
    ],
  },
  "sales.return_authorisation": {
    name: "Sales return authorisation approval",
    documentType: "sales.return_authorisation",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Sales Manager" }, minAmount: 0, maxAmount: null, mode: "sequential" },
    ],
  },
  "sales.refund": {
    name: "Sales refund dual approval",
    documentType: "sales.refund",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Finance Manager" }, minAmount: 0, maxAmount: null, mode: "sequential" },
      { order: 2, approver: { type: "role", value: "Owner" }, minAmount: 0, maxAmount: null, mode: "sequential" },
    ],
  },
  "sales.bad_debt_writeoff": {
    name: "Bad-debt write-off approval",
    documentType: "sales.bad_debt_writeoff",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Finance Manager" }, minAmount: 0, maxAmount: null, mode: "sequential" },
      { order: 2, approver: { type: "role", value: "Owner" }, minAmount: 100000, maxAmount: null, mode: "sequential" },
    ],
  },
  "finance.petty_cash_replenishment": {
    name: "Petty cash replenishment approval",
    documentType: "finance.petty_cash_replenishment",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Finance Manager" }, minAmount: 0, maxAmount: null, mode: "sequential" },
    ],
  },
  "finance.cheque_issue": {
    name: "Cheque issue approval",
    documentType: "finance.cheque_issue",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Finance Manager" }, minAmount: 0, maxAmount: null, mode: "sequential" },
    ],
  },
  "finance.journal_post": {
    name: "Journal posting approval",
    documentType: "finance.journal_post",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Accountant" }, minAmount: 0, maxAmount: null, mode: "sequential" },
      { order: 2, approver: { type: "role", value: "Finance Manager" }, minAmount: 1000000, maxAmount: null, mode: "sequential" },
    ],
  },
  "payroll.run_approval": {
    name: "Payroll run approval",
    documentType: "payroll.run_approval",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "HR Officer" }, minAmount: 0, maxAmount: null, mode: "sequential" },
      { order: 2, approver: { type: "role", value: "Finance Manager" }, minAmount: 500000, maxAmount: null, mode: "sequential" },
    ],
  },
  "fleet.route_closure": {
    name: "Route closure approval",
    documentType: "fleet.route_closure",
    allowedActions: ["approve", "reject", "return", "delegate"],
    steps: [
      { order: 1, approver: { type: "role", value: "Sales Manager" }, minAmount: 0, maxAmount: null, mode: "sequential" },
    ],
  },
});

function inferWorkflow(documentType) {
  return DEFAULT_WORKFLOWS[documentType] || null;
}

function resolveWorkflowSteps(workflow, amount = 0) {
  if (!workflow || !Array.isArray(workflow.steps) || workflow.steps.length === 0) {
    return [];
  }

  return [...workflow.steps]
    .filter((step) => {
      const lowerBound = Number(step.minAmount ?? 0);
      const upperBound = step.maxAmount == null ? Number.POSITIVE_INFINITY : Number(step.maxAmount);
      return Number(amount) >= lowerBound && Number(amount) <= upperBound;
    })
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

function createApprovalRequest({ companyId = null, documentType, documentId, requestedBy, amount = 0, workflowDefinition = null, workflowId = null, requestId = null }) {
  const workflow = workflowDefinition || inferWorkflow(documentType);
  if (!workflow) {
    throw new Error(`No approval workflow is configured for ${documentType}`);
  }

  const steps = resolveWorkflowSteps(workflow, amount);
  if (steps.length === 0) {
    throw new Error(`No approval route is configured for ${documentType} at amount ${amount}`);
  }

  const id = String(requestId || `approval_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);
  const request = {
    id,
    companyId: companyId == null ? null : String(companyId),
    documentType: workflow.documentType,
    documentId,
    requestedBy,
    amount,
    workflowId,
    workflowName: workflow.name,
    status: "pending",
    currentStep: steps[0].order,
    steps: steps.map((step) => ({ ...step, status: step.order === steps[0].order ? "pending" : "queued" })),
    actions: [],
    requestedAt: new Date().toISOString(),
  };

  return request;
}

function mapApprovalRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    companyId: row.company_id,
    documentType: row.document_type,
    documentId: row.document_id,
    requestedBy: row.requested_by,
    amount: Number(row.amount),
    workflowId: row.workflow_id || null,
    workflowName: row.workflow_name,
    status: row.status,
    currentStep: row.current_step,
    steps: row.steps,
    actions: row.actions,
    requestedAt: row.requested_at,
  };
}

async function loadActiveApprovalWorkflow(companyId, documentType, db) {
  const workflowResult = await db.query(
    `SELECT id, name FROM erp_approval_workflows
     WHERE company_id=$1 AND document_type=$2 AND active=TRUE`,
    [companyId, documentType],
  );
  const workflow = workflowResult.rows[0];
  if (!workflow) return null;

  const stepsResult = await db.query(
    `SELECT step_order, approver_type, approver_id, min_amount, max_amount,
            mode, require_all, escalation_days, escalation_approver_type, escalation_approver_id
     FROM erp_approval_steps WHERE workflow_id=$1 ORDER BY step_order, id`,
    [workflow.id],
  );
  return {
    id: workflow.id,
    name: workflow.name,
    documentType,
    steps: stepsResult.rows.map((step) => ({
      order: Number(step.step_order),
      approver: { type: step.approver_type, value: step.approver_id },
      minAmount: Number(step.min_amount),
      maxAmount: step.max_amount == null ? null : Number(step.max_amount),
      mode: step.mode,
      requireAll: step.require_all,
      escalationDays: step.escalation_days,
      escalationApproverType: step.escalation_approver_type,
      escalationApproverId: step.escalation_approver_id,
      escalationApprover: step.escalation_approver_type
        ? { type: step.escalation_approver_type, value: step.escalation_approver_id }
        : null,
    })),
  };
}

async function persistApprovalRequest(input, db = pool) {
  if (!input.companyId) throw new Error("companyId is required to create an approval request");
  if (db === pool) {
    return withCompanyDb(input.companyId, db, (client) => persistApprovalRequest(input, client));
  }
  await db.query(
    "SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))",
    [String(input.companyId), `${input.documentType}:${input.documentId}`],
  );
  const existing = await db.query(
    `SELECT * FROM erp_approval_requests
     WHERE company_id=$1 AND document_type=$2 AND document_id=$3
       AND status IN ('pending','approved')
     ORDER BY requested_at DESC LIMIT 1`,
    [input.companyId, input.documentType, input.documentId],
  );
  if (existing.rows[0]) return mapApprovalRow(existing.rows[0]);
  let workflowDefinition = input.workflowDefinition || await loadActiveApprovalWorkflow(input.companyId, input.documentType, db);
  if (!workflowDefinition) {
    const defaults = inferWorkflow(input.documentType);
    if (!defaults) throw new Error(`No approval workflow is configured for ${input.documentType}`);
    await ensureApprovalWorkflow({
      companyId: input.companyId,
      documentType: defaults.documentType,
      name: defaults.name,
      steps: defaults.steps.map((step) => ({
        stepOrder: step.order,
        approverType: step.approver.type,
        approverId: step.approver.value,
        minAmount: step.minAmount,
        maxAmount: step.maxAmount,
        mode: step.mode,
        requireAll: step.requireAll,
        escalationDays: step.escalationDays,
      })),
    }, db);
    workflowDefinition = await loadActiveApprovalWorkflow(input.companyId, input.documentType, db);
  }
  if (!workflowDefinition) throw new Error(`Approval workflow for ${input.documentType} could not be loaded`);
  const request = createApprovalRequest({
    ...input,
    workflowDefinition,
    workflowId: workflowDefinition.id || null,
  });
  const result = await db.query(
    `INSERT INTO erp_approval_requests
      (id, company_id, document_type, document_id, requested_by, amount, workflow_name, status, current_step, steps, actions, requested_at, workflow_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,$12,$13)
     RETURNING *`,
    [request.id, request.companyId, request.documentType, request.documentId, request.requestedBy,
      request.amount, request.workflowName, request.status, request.currentStep,
      JSON.stringify(request.steps), JSON.stringify(request.actions), request.requestedAt, request.workflowId],
  );
  return mapApprovalRow(result.rows[0]);
}

async function listApprovalRequests({ companyId, actor, view = "all" } = {}, db = pool) {
  if (!companyId) throw new Error("companyId is required to list approval requests");
  if (!["all", "my_pending", "delegated_to_me", "history"].includes(view)) {
    throw new Error("view must be all, my_pending, delegated_to_me or history");
  }
  if (view !== "all" && !actor?.id) throw new Error("actor is required for filtered approval inbox views");
  return withCompanyDb(companyId, db, async (client) => {
    const result = await client.query("SELECT * FROM erp_approval_requests WHERE company_id = $1 ORDER BY requested_at DESC", [companyId]);
    const requests = result.rows.map(mapApprovalRow);
    if (view === "all") return requests;
    if (view === "my_pending") {
      let inboxActor = actor;
      if (!actor.position) {
        const position = await client.query(
          `SELECT org_position.id::text AS position
           FROM erp_users user_row
           JOIN erp_employees employee
             ON employee.user_id=user_row.id AND employee.company_id=user_row.company_id
             AND employee.is_active=TRUE AND employee.is_deleted=FALSE
           JOIN erp_org_positions org_position
             ON org_position.id=employee.position_id AND org_position.company_id=employee.company_id
           WHERE user_row.id=$1 AND user_row.company_id=$2
           ORDER BY employee.updated_at DESC LIMIT 1`,
          [actor.id, companyId],
        );
        if (position.rows[0]?.position) inboxActor = { ...actor, position: position.rows[0].position };
      }
      return requests.filter((request) => canApproveRequest(request, inboxActor));
    }
    if (view === "history") {
      return requests.filter((request) => request.actions.some((action) => action.actorId === actor.id));
    }

    const delegations = await client.query(
      `SELECT source.id, source.email, role.name AS role, position.id AS position, delegation.document_types
       FROM erp_approval_delegations delegation
       JOIN erp_users source ON source.id=delegation.from_user_id
       LEFT JOIN erp_roles role ON role.id=source.role_id
       LEFT JOIN LATERAL (
         SELECT org_position.id::text AS id
         FROM erp_employees employee
         JOIN erp_org_positions org_position
           ON org_position.id=employee.position_id AND org_position.company_id=employee.company_id
         WHERE employee.company_id=source.company_id AND employee.user_id=source.id
           AND employee.is_active=TRUE AND employee.is_deleted=FALSE
         ORDER BY employee.updated_at DESC LIMIT 1
       ) position ON TRUE
       WHERE delegation.company_id=$1 AND delegation.to_user_id=$2
         AND delegation.active=TRUE AND delegation.starts_at <= NOW()
         AND delegation.ends_at >= NOW()
         AND source.status='active' AND source.is_deleted=FALSE`,
      [companyId, actor.id],
    );
    const eligibleSources = delegations.rows.map((row) => ({
      id: row.id,
      email: row.email,
      role: row.role,
      position: row.position,
      documentTypes: row.document_types || [],
    }));
    return requests.filter((request) =>
      eligibleSources.some((source) =>
        (source.documentTypes.length === 0 || source.documentTypes.includes(request.documentType))
          && matchesCurrentStepApprover(request, source),
      ),
    );
  });
}

async function listApprovalWorkflows(companyId, db = pool) {
  if (!companyId) throw new Error("companyId is required to list approval workflows");
  return withCompanyDb(companyId, db, async (client) => {
  const workflows = await client.query(
    `SELECT id, document_type, name, active, created_at, updated_at
     FROM erp_approval_workflows WHERE company_id=$1
     ORDER BY document_type`,
    [companyId],
  );
  const result = [];
  for (const workflow of workflows.rows) {
    const steps = await client.query(
      `SELECT step_order, approver_type, approver_id, min_amount, max_amount,
              mode, require_all, escalation_days, escalation_approver_type, escalation_approver_id
       FROM erp_approval_steps WHERE workflow_id=$1 ORDER BY step_order, id`,
      [workflow.id],
    );
    result.push({
      id: workflow.id,
      companyId,
      documentType: workflow.document_type,
      name: workflow.name,
      active: workflow.active,
      steps: steps.rows.map((step) => ({
        stepOrder: Number(step.step_order),
        approverType: step.approver_type,
        approverId: step.approver_id,
        minAmount: Number(step.min_amount),
        maxAmount: step.max_amount == null ? null : Number(step.max_amount),
        mode: step.mode,
        requireAll: step.require_all,
        escalationDays: step.escalation_days,
        escalationApprover: step.escalation_approver_type
          ? { type: step.escalation_approver_type, value: step.escalation_approver_id }
          : null,
      })),
    });
  }
  const configuredTypes = new Set(result.map((workflow) => workflow.documentType));
  for (const workflow of Object.values(DEFAULT_WORKFLOWS)) {
    if (configuredTypes.has(workflow.documentType)) continue;
    result.push({
      id: null,
      companyId,
      documentType: workflow.documentType,
      name: workflow.name,
      active: true,
      steps: workflow.steps.map((step) => ({
        stepOrder: step.order,
        approverType: step.approver.type,
        approverId: step.approver.value,
        minAmount: Number(step.minAmount ?? 0),
        maxAmount: step.maxAmount == null ? null : Number(step.maxAmount),
        mode: step.mode || "sequential",
        requireAll: step.requireAll !== false,
        escalationDays: step.escalationDays ?? null,
        escalationApproverType: step.escalationApprover?.type ?? null,
        escalationApproverId: step.escalationApprover?.value ?? null,
      })),
    });
  }
  result.sort((left, right) => left.documentType.localeCompare(right.documentType));
  return result;
  });
}

async function getApprovalRequest(id, { companyId }, db = pool) {
  if (!companyId) throw new Error("companyId is required to retrieve an approval request");
  return withCompanyDb(companyId, db, async (client) => {
    const result = await client.query("SELECT * FROM erp_approval_requests WHERE id = $1 AND company_id = $2", [id, companyId]);
    return mapApprovalRow(result.rows[0]);
  });
}

async function getApprovalRequestForDocument({ companyId, documentType, documentId }, db = pool) {
  if (!companyId || !documentType || !documentId) {
    throw new Error("companyId, documentType and documentId are required to find an approval request");
  }
  return withCompanyDb(companyId, db, async (client) => {
    const result = await client.query(
      `SELECT * FROM erp_approval_requests
       WHERE company_id=$1 AND document_type=$2 AND document_id=$3
       ORDER BY requested_at DESC LIMIT 1`,
      [companyId, documentType, documentId],
    );
    return mapApprovalRow(result.rows[0]);
  });
}

async function assertApprovalComplete({ companyId, documentType, documentId }, db = pool) {
  const request = await getApprovalRequestForDocument({ companyId, documentType, documentId }, db);
  if (!request || request.status !== "approved") {
    const error = new Error(`Approval is required before ${documentType} can proceed`);
    error.code = "APPROVAL_REQUIRED";
    error.statusCode = 409;
    throw error;
  }
  return request;
}

async function applyApprovedDocumentTransition(client, request, actorId) {
  const actionComment = request.actions?.at(-1)?.comment || null;
  if (request.status === "approved" && request.documentType === "sales.discount") {
    const result = await client.query(
      `UPDATE erp_sales_orders
       SET discount_approval_status='approved',discount_approved_by=$3,discount_approved_at=NOW(),
           discount_approval_reason=$4,updated_by=$3,updated_at=NOW()
       WHERE id=$1 AND company_id=$2 AND status='draft' AND discount_approval_status='pending'`,
      [request.documentId, request.companyId, actorId, actionComment],
    );
    if (!result.rowCount) throw new Error("Sales order is no longer awaiting discount approval");
    return;
  }
  if (request.status === "approved" && request.documentType === "sales.credit_override") {
    const result = await client.query(
      `UPDATE erp_sales_orders
       SET credit_override_approved_by=$3,credit_override_reason=$4,credit_override_approved_at=NOW(),
           credit_override_expires_at=NOW()+INTERVAL '1 hour',updated_by=$3,updated_at=NOW()
       WHERE id=$1 AND company_id=$2 AND status='draft'`,
      [request.documentId, request.companyId, actorId, actionComment],
    );
    if (!result.rowCount) throw new Error("Sales order is no longer awaiting credit override approval");
    return;
  }
  if (request.documentType === "procurement.rfq_award") {
    if (request.status === "approved") {
      const awarded = await client.query(
        `UPDATE erp_rfq_quotes
         SET status='awarded',awarded_by=$3,awarded_at=NOW()
         WHERE id=$1 AND company_id=$2 AND status='submitted'
         RETURNING rfq_id,vendor_id`,
        [request.documentId, request.companyId, actorId],
      );
      if (!awarded.rowCount) throw new Error("RFQ quote is no longer awaiting award approval");
      await client.query(
        `UPDATE erp_rfq_quotes SET status='rejected'
         WHERE rfq_id=$1 AND company_id=$2 AND id<>$3`,
        [awarded.rows[0].rfq_id, request.companyId, request.documentId],
      );
      await client.query(
        `UPDATE erp_rfq_participants SET status='awarded'
         WHERE rfq_id=$1 AND company_id=$2 AND vendor_id=$3`,
        [awarded.rows[0].rfq_id, request.companyId, awarded.rows[0].vendor_id],
      );
      const header = await client.query(
        `UPDATE erp_rfq_headers SET status='awarded',updated_at=NOW(),updated_by=$3
         WHERE id=$1 AND company_id=$2 AND status IN ('draft','sent','open')`,
        [awarded.rows[0].rfq_id, request.companyId, actorId],
      );
      if (!header.rowCount) throw new Error("RFQ is no longer open for award");
    } else if (request.status === "rejected") {
      const rejected = await client.query(
        `UPDATE erp_rfq_quotes SET status='rejected'
         WHERE id=$1 AND company_id=$2 AND status='submitted'`,
        [request.documentId, request.companyId],
      );
      if (!rejected.rowCount) throw new Error("RFQ quote is no longer awaiting award approval");
    }
    return;
  }
  if (request.documentType === "finance.period_reopen") {
    if (request.status === "approved") {
      const reopened = await client.query(
        `UPDATE erp_fiscal_periods
         SET status='open',closed_at=NULL,closed_by=NULL,updated_at=NOW()
         WHERE id=$1 AND company_id=$2 AND status='closed'`,
        [request.documentId, request.companyId],
      );
      if (!reopened.rowCount) throw new Error("Fiscal period is no longer closed");
    }
    return;
  }
  if (request.documentType === "inventory.stocktake_variance") {
    if (request.status === "rejected") {
      const rejected = await client.query(
        `UPDATE erp_stocktake_sessions
         SET status='rejected',reviewed_at=NOW(),reviewed_by=$3,review_note=$4,updated_at=NOW()
         WHERE id=$1 AND company_id=$2 AND status='submitted'`,
        [request.documentId, request.companyId, actorId, actionComment],
      );
      if (!rejected.rowCount) throw new Error("Stocktake is no longer awaiting variance approval");
    }
    return;
  }
  if (request.documentType === "finance.expense_claim") {
    await require("./expenseClaimService").applyApprovalTransition({
      client,
      request,
      actorId,
    });
    return;
  }
  if (["sales.bad_debt_writeoff", "finance.petty_cash_replenishment"].includes(request.documentType)) {
    await require("./financialControlRequestService").applyApprovalTransition({
      client,
      request,
      actorId,
    });
    return;
  }
  if (request.documentType === "finance.budget") {
    const status = request.status === "approved"
      ? "approved"
      : request.status === "rejected" ? "rejected"
        : request.status === "returned_for_changes" ? "draft" : null;
    if (!status) return;
    const result = await client.query(
      `UPDATE erp_budget_forecast_lines
       SET status=$3, updated_by=$4, updated_at=NOW()
       WHERE id=$1 AND company_id=$2 AND status='pending_approval' AND is_deleted=FALSE`,
      [request.documentId, request.companyId, status, actorId],
    );
    if (!result.rowCount) throw new Error("Budget line is no longer awaiting approval");
    return;
  }
  if (request.documentType === "finance.asset_acquisition") {
    const approvalStatus = request.status === "approved"
      ? "approved"
      : ["rejected", "returned_for_changes"].includes(request.status) ? "rejected" : null;
    if (!approvalStatus) return;
    const result = await client.query(
      `UPDATE erp_fixed_assets
       SET acquisition_approval_status=$3, updated_by=$4, updated_at=NOW()
       WHERE id=$1 AND company_id=$2 AND acquisition_approval_status='pending' AND is_deleted=FALSE`,
      [request.documentId, request.companyId, approvalStatus, actorId],
    );
    if (!result.rowCount) throw new Error("Fixed asset is no longer awaiting acquisition approval");
    return;
  }
  if (request.documentType === "finance.asset_disposal") {
    const approvalStatus = request.status === "approved"
      ? "approved"
      : ["rejected", "returned_for_changes"].includes(request.status) ? "rejected" : null;
    if (!approvalStatus) return;
    const approved = approvalStatus === "approved";
    const result = await client.query(
      `UPDATE erp_fixed_assets
       SET status=CASE WHEN $3::boolean THEN 'disposed' ELSE status END,
           disposal_approval_status=$4,
           notes=CASE WHEN $3::boolean
             THEN CONCAT_WS(E'\\n', NULLIF(notes,''), pending_disposal->>'note')
             ELSE notes END,
           disposal_details=CASE WHEN $3::boolean THEN pending_disposal ELSE disposal_details END,
           pending_disposal=CASE WHEN $3::boolean THEN NULL ELSE pending_disposal END,
           updated_by=$5, updated_at=NOW()
       WHERE id=$1 AND company_id=$2 AND status='active'
         AND disposal_approval_status='pending' AND is_deleted=FALSE`,
      [request.documentId, request.companyId, approved, approvalStatus, actorId],
    );
    if (!result.rowCount) throw new Error("Fixed asset is no longer awaiting disposal approval");
    return;
  }
  if (request.documentType === "hr.leave_application") {
    if (request.status === "approved") {
      await leaveApproval.approveLeaveApplication({
        client,
        companyId: request.companyId,
        applicationId: request.documentId,
        userId: actorId,
      });
    } else if (request.status === "rejected") {
      await leaveApproval.rejectLeaveApplication({
        client,
        companyId: request.companyId,
        applicationId: request.documentId,
        userId: actorId,
        comment: request.actions?.at(-1)?.comment,
      });
    }
    return;
  }
  const transitions = {
    "procurement.po_approval": {
      approved: `UPDATE erp_purchase_orders SET status='approved', updated_by=$3, updated_at=NOW()
                 WHERE id=$1 AND company_id=$2 AND status IN ('draft','submitted')`,
      rejected: `UPDATE erp_purchase_orders SET status='rejected', updated_by=$3, updated_at=NOW()
                 WHERE id=$1 AND company_id=$2 AND status IN ('draft','submitted')`,
    },
    "procurement.requisition": {
      approved: `UPDATE erp_purchase_requisitions SET status='approved', updated_by=$3, updated_at=NOW()
                 WHERE id=$1 AND company_id=$2 AND status IN ('draft','submitted')`,
      rejected: `UPDATE erp_purchase_requisitions SET status='rejected', updated_by=$3, updated_at=NOW()
                 WHERE id=$1 AND company_id=$2 AND status IN ('draft','submitted')`,
    },
    "sales.return_authorisation": {
      approved: `UPDATE erp_sales_return_authorisations SET status='approved',approved_by=$3,updated_at=NOW()
                 WHERE id=$1 AND company_id=$2 AND status IN ('draft','pending')`,
      rejected: `UPDATE erp_sales_return_authorisations SET status='rejected',updated_at=NOW()
                 WHERE id=$1 AND company_id=$2 AND status IN ('draft','pending')`,
    },
    "sales.refund": {
      approved: `UPDATE erp_sales_refunds SET status='approved',approved_by=$3,approved_at=NOW(),updated_at=NOW()
                 WHERE id=$1 AND company_id=$2 AND status='pending_approval'`,
      rejected: `UPDATE erp_sales_refunds SET status='cancelled',updated_at=NOW()
                 WHERE id=$1 AND company_id=$2 AND status='pending_approval'`,
    },
    "sales.promotion": {
      approved: `UPDATE erp_sales_promotions SET status='approved',approved_by=$3,approved_at=NOW(),updated_at=NOW()
                 WHERE id=$1 AND company_id=$2 AND status IN ('draft','pending')`,
      rejected: `UPDATE erp_sales_promotions SET status='cancelled',updated_at=NOW()
                 WHERE id=$1 AND company_id=$2 AND status IN ('draft','pending')`,
    },
    "sales.return_authorisation": {
      approved: `UPDATE erp_customer_credit_notes SET updated_at=NOW(),updated_by=$3
                 WHERE id=$1 AND company_id=$2 AND status='draft'`,
      rejected: `UPDATE erp_customer_credit_notes SET status='void',voided_by=$3,voided_at=NOW(),updated_by=$3,updated_at=NOW()
                 WHERE id=$1 AND company_id=$2 AND status='draft'`,
    },
    "inventory.stock_adjustment": {
      approved: `UPDATE erp_stock_adjustments SET status='approved', reviewed_by=$3, updated_at=NOW()
                 WHERE id=$1 AND company_id=$2 AND status IN ('draft','submitted') AND is_deleted=FALSE`,
      rejected: `UPDATE erp_stock_adjustments SET status='rejected', reviewed_by=$3, updated_at=NOW()
                 WHERE id=$1 AND company_id=$2 AND status IN ('draft','submitted') AND is_deleted=FALSE`,
    },
    "hr.employee_claim": {
      approved: `UPDATE erp_employee_claims
                 SET status='approved', decision_note=$4, reviewed_by=$3, reviewed_at=NOW(), updated_at=NOW()
                 WHERE id=$1 AND company_id=$2 AND status='submitted' AND is_deleted=FALSE`,
      rejected: `UPDATE erp_employee_claims
                 SET status='rejected', decision_note=$4, reviewed_by=$3, reviewed_at=NOW(), updated_at=NOW()
                 WHERE id=$1 AND company_id=$2 AND status='submitted' AND is_deleted=FALSE`,
    },
    "payroll.run_approval": {
      approved: `UPDATE erp_payroll_runs
                 SET status='approved', approved_by=$3, approved_at=NOW(), updated_by=$3, updated_at=NOW()
                 WHERE id=$1 AND company_id=$2 AND status='calculated'`,
      rejected: `UPDATE erp_payroll_runs SET status='rejected', updated_by=$3, updated_at=NOW()
                 WHERE id=$1 AND company_id=$2 AND status='calculated'`,
    },
  };
  const sql = transitions[request.documentType]?.[request.status];
  if (!sql) return;
  const lastAction = request.actions?.at(-1);
  const values = [request.documentId, request.companyId, actorId];
  if (request.documentType === "hr.employee_claim") values.push(lastAction?.comment || null);
  const result = await client.query(sql, values);
  if (result.rowCount === 0) {
    const error = new Error(`Approved ${request.documentType} document was not found or is no longer awaiting approval`);
    error.code = "APPROVAL_DOCUMENT_STATE_CONFLICT";
    error.statusCode = 409;
    throw error;
  }
}

function canApproveRequest(request, actor) {
  if (!request || !actor || request.status !== "pending") return false;
  if (request.requestedBy === actor.id) return false;
  if ((request.actions || []).some((record) =>
    record.actorId === actor.id
      && (record.stepOrder == null || record.stepOrder === request.currentStep),
  )) return false;

  return matchesCurrentStepApprover(request, actor);
}

function matchesCurrentStepApprover(request, actor) {
  if (!request || !actor || request.status !== "pending" || request.requestedBy === actor.id) return false;
  return request.steps.some((step) =>
    step.order === request.currentStep
      && step.status === "pending"
      && actorMatchesApprover(step.approver, actor),
  );
}

function actorMatchesApprover(approver, actor) {
  if (approver?.type === "user") {
    return approver.value === actor.id || approver.value === actor.email;
  }
  if (approver?.type === "role") return actor.role === approver.value;
  if (approver?.type === "position") return actor.position === approver.value;
  return false;
}

async function findDelegatingApprover(request, actor, companyId, db) {
  const result = await db.query(
    `SELECT source.id, source.email, role.name AS role, position.id AS position
     FROM erp_approval_delegations delegation
     JOIN erp_users source ON source.id=delegation.from_user_id
     LEFT JOIN erp_roles role ON role.id=source.role_id
     LEFT JOIN LATERAL (
       SELECT org_position.id::text AS id
       FROM erp_employees employee
       JOIN erp_org_positions org_position
         ON org_position.id=employee.position_id AND org_position.company_id=employee.company_id
       WHERE employee.company_id=source.company_id AND employee.user_id=source.id
         AND employee.is_active=TRUE AND employee.is_deleted=FALSE
       ORDER BY employee.updated_at DESC LIMIT 1
     ) position ON TRUE
     WHERE delegation.company_id=$1 AND delegation.to_user_id=$2
       AND delegation.active=TRUE AND delegation.starts_at <= NOW()
       AND delegation.ends_at >= NOW()
       AND (delegation.document_types='[]'::jsonb
            OR delegation.document_types @> jsonb_build_array($3::text))
       AND source.status='active' AND source.is_deleted=FALSE`,
    [companyId, actor.id, request.documentType],
  );
  const source = result.rows.find((row) =>
    matchesCurrentStepApprover(request, { id: row.id, email: row.email, role: row.role, position: row.position }),
  );
  return source ? { id: source.id, email: source.email, role: source.role, position: source.position } : null;
}

async function applyApprovalActionById(id, action, actor, options = {}, db = pool) {
  if (!options.companyId) throw new Error("companyId is required to apply an approval action");
  const ownsClient = typeof db.connect === "function" && typeof db.release !== "function";
  const client = ownsClient ? await db.connect() : db;
  try {
    if (ownsClient) await client.query("BEGIN");
    if (ownsClient) {
      await client.query("SELECT set_config('app.company_id', $1, true)", [String(options.companyId)]);
    }
    const result = await client.query("SELECT * FROM erp_approval_requests WHERE id = $1 AND company_id = $2 FOR UPDATE", [id, options.companyId]);
    const request = mapApprovalRow(result.rows[0]);
    if (!request) throw new Error(`Approval request ${id} was not found`);
    if (request.requestedBy === actor.id) throw new Error("The requester cannot approve their own request");
    let actingUser = actor;
    if (!actingUser.position) {
      const position = await client.query(
        `SELECT org_position.id::text AS position
         FROM erp_users user_row
         JOIN erp_employees employee
           ON employee.user_id=user_row.id AND employee.company_id=user_row.company_id
           AND employee.is_active=TRUE AND employee.is_deleted=FALSE
         JOIN erp_org_positions org_position
           ON org_position.id=employee.position_id AND org_position.company_id=employee.company_id
         WHERE user_row.id=$1 AND user_row.company_id=$2
         ORDER BY employee.updated_at DESC LIMIT 1`,
        [actor.id, options.companyId],
      );
      if (position.rows[0]?.position) actingUser = { ...actor, position: position.rows[0].position };
    }
    const delegatedFrom = canApproveRequest(request, actingUser)
      ? null
      : await findDelegatingApprover(request, actingUser, options.companyId, client);
    if (!canApproveRequest(request, actingUser) && !delegatedFrom) {
      throw new Error("This actor is not eligible to act on the current approval step");
    }
    if (delegatedFrom && String(action).toLowerCase() === "delegate") {
      throw new Error("A delegated approver cannot delegate this approval again");
    }
    const updated = applyApprovalAction(request, action, actingUser, { ...options, delegatedFrom });
    if (String(action).toLowerCase() === "delegate") {
      await createDelegation({
        companyId: options.companyId,
        fromUserId: actor.id,
        toUserId: options.delegateToUserId,
        startsAt: options.startsAt || new Date(),
        endsAt: options.endsAt,
        documentTypes: [request.documentType],
      }, client);
    }
    const saved = await client.query(
      `UPDATE erp_approval_requests SET status=$3, current_step=$4, steps=$5::jsonb, actions=$6::jsonb, updated_at=NOW()
       WHERE id=$1 AND company_id=$2 RETURNING *`,
      [id, options.companyId, updated.status, updated.currentStep, JSON.stringify(updated.steps), JSON.stringify(updated.actions)],
    );

    const recordedAction = await client.query(
      `INSERT INTO erp_approval_actions
        (company_id, request_id, step_order, actor_id, action, comment, delegated_from, delegated_to)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (request_id, step_order, actor_id, action) DO NOTHING
       RETURNING id`,
      [options.companyId, id, request.currentStep, actor.id, String(action).toLowerCase(), String(options.comment || ""),
        delegatedFrom?.id || null, String(action).toLowerCase() === "delegate" ? options.delegateToUserId : null],
    );
    if (recordedAction.rows.length === 0) {
      throw new Error("This actor has already recorded that action on the current approval step");
    }
    await applyApprovedDocumentTransition(client, saved.rows[0] && mapApprovalRow(saved.rows[0]), actor.id);
    if (ownsClient) await client.query("COMMIT");
    return mapApprovalRow(saved.rows[0]);
  } catch (error) {
    if (ownsClient) await client.query("ROLLBACK");
    throw error;
  } finally {
    if (ownsClient) client.release();
  }
}

function applyApprovalAction(request, action, actor, { comment = "", delegateToUserId = null, delegatedFrom = null } = {}) {
  const normalized = String(action || "").toLowerCase();
  if (!request || !actor) {
    throw new Error("A request and actor are required");
  }
  if (!["approve", "reject", "return", "delegate"].includes(normalized)) {
    throw new Error(`Unsupported approval action: ${action}`);
  }
  if (request.requestedBy === actor.id) throw new Error("The requester cannot approve their own request");

  if (!request.steps || request.steps.length === 0) {
    throw new Error("The request has no configured approval steps");
  }

  if (!canApproveRequest(request, actor) && !(delegatedFrom && matchesCurrentStepApprover(request, delegatedFrom))) {
    throw new Error("This actor is not eligible to act on the current approval step");
  }

  const current = request.steps.find((step) =>
    step.order === request.currentStep
      && step.status === "pending"
      && (actorMatchesApprover(step.approver, actor)
        || (delegatedFrom && actorMatchesApprover(step.approver, delegatedFrom))),
  );
  const actionRecord = {
    actorId: actor.id,
    actorRole: actor.role,
    action: normalized,
    stepOrder: request.currentStep,
    comment: String(comment || "").trim(),
    timestamp: new Date().toISOString(),
  };
  if (delegatedFrom) actionRecord.delegatedFrom = delegatedFrom.id;
  if (normalized === "delegate") {
    if (!delegateToUserId || delegateToUserId === actor.id) {
      throw new Error("Delegation requires a different target user");
    }
    actionRecord.delegatedTo = delegateToUserId;
  }

  request.actions.push(actionRecord);

  if (normalized === "approve") {
    current.status = "approved";
    const parallelSteps = request.steps.filter((step) => step.order === current.order);
    const requiresAll = parallelSteps.every((step) => step.requireAll !== false);
    const stepComplete = requiresAll
      ? parallelSteps.every((step) => step.status === "approved")
      : parallelSteps.some((step) => step.status === "approved");
    if (!stepComplete) {
      request.status = "pending";
      return { ...request, status: "pending", currentStep: current.order };
    }

    if (!requiresAll) {
      for (const step of parallelSteps) {
        if (step.status === "pending") step.status = "skipped";
      }
    }

    const nextStep = request.steps
      .filter((step) => step.order > current.order)
      .sort((a, b) => a.order - b.order)[0];
    if (nextStep) {
      request.currentStep = nextStep.order;
      for (const step of request.steps) {
        if (step.order === nextStep.order) step.status = "pending";
      }
      request.status = "pending";
      return { ...request, status: "pending", currentStep: nextStep.order };
    }

    request.status = "approved";
    request.currentStep = current.order;
    return { ...request, status: "approved", currentStep: current.order };
  }

  if (normalized === "reject") {
    request.status = "rejected";
    current.status = "rejected";
    return { ...request, status: "rejected", currentStep: current.order };
  }

  if (normalized === "return") {
    request.status = "returned_for_changes";
    current.status = "returned";
    return { ...request, status: "returned_for_changes", currentStep: current.order };
  }

  if (normalized === "delegate") {
    request.status = "pending";
    return { ...request, status: "pending", currentStep: current.order };
  }
  return request;
}

async function ensureApprovalWorkflow({ companyId, documentType, name, steps = [] }, db = pool) {
  if (!companyId || !documentType) throw new Error("companyId and documentType are required");
  if (db === pool) {
    return withCompanyDb(companyId, db, (client) =>
      ensureApprovalWorkflow({ companyId, documentType, name, steps }, client),
    );
  }
  if (!Array.isArray(steps) || steps.length === 0) throw new Error("At least one approval step is required");
  for (const step of steps) {
    if (!Number.isInteger(Number(step.stepOrder)) || Number(step.stepOrder) < 1
      || !["role", "user", "position"].includes(step.approverType)
      || !step.approverId) {
      throw new Error("Each approval step requires a positive order and a role, user or position approver");
    }
    if (!["sequential", "parallel"].includes(step.mode || "sequential")) {
      throw new Error("Approval step mode must be sequential or parallel");
    }
    if (Number(step.minAmount ?? 0) < 0
      || (step.maxAmount != null && Number(step.maxAmount) < Number(step.minAmount ?? 0))) {
      throw new Error("Approval step amount bounds are invalid");
    }
    if (step.escalationDays != null
      && (!Number.isInteger(Number(step.escalationDays)) || Number(step.escalationDays) < 1)) {
      throw new Error("escalationDays must be a positive whole number");
    }
    if ((step.escalationApproverType == null) !== (step.escalationApproverId == null)
      || (step.escalationApproverType != null && !["role", "user", "position"].includes(step.escalationApproverType))) {
      throw new Error("Escalation approver requires a supported type and identifier");
    }
    if (step.escalationDays != null && step.escalationApproverType == null) {
      throw new Error("An escalation approver is required when escalationDays is configured");
    }
  }
  const stepsByOrder = new Map();
  for (const step of steps) {
    const group = stepsByOrder.get(Number(step.stepOrder)) || [];
    group.push(step);
    stepsByOrder.set(Number(step.stepOrder), group);
  }
  for (const group of stepsByOrder.values()) {
    if (group.length > 1 && (group.some((step) => (step.mode || "sequential") !== "parallel")
      || group.some((step) => (step.requireAll !== false) !== (group[0].requireAll !== false)))) {
      throw new Error("Approvers sharing a step order must use parallel mode and the same require-all setting");
    }
  }
  const workflow = await db.query(
    `INSERT INTO erp_approval_workflows (company_id, document_type, name, active)
     VALUES ($1,$2,$3,TRUE)
     ON CONFLICT (company_id, document_type) DO UPDATE
       SET name=EXCLUDED.name, active=TRUE, updated_at=NOW()
     RETURNING *`,
    [companyId, documentType, name || documentType],
  );
  await db.query("DELETE FROM erp_approval_steps WHERE workflow_id=$1", [workflow.rows[0].id]);
  for (const step of steps) {
    await db.query(
      `INSERT INTO erp_approval_steps
        (workflow_id, step_order, approver_type, approver_id, min_amount, max_amount, mode, require_all, escalation_days,
         escalation_approver_type, escalation_approver_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT (workflow_id, step_order, approver_type, approver_id) DO UPDATE
         SET min_amount=EXCLUDED.min_amount, max_amount=EXCLUDED.max_amount, mode=EXCLUDED.mode,
             require_all=EXCLUDED.require_all, escalation_days=EXCLUDED.escalation_days,
             escalation_approver_type=EXCLUDED.escalation_approver_type,
             escalation_approver_id=EXCLUDED.escalation_approver_id`,
      [workflow.rows[0].id, step.stepOrder, step.approverType, step.approverId,
        step.minAmount ?? 0, step.maxAmount ?? null, step.mode || "sequential",
        step.requireAll !== false, step.escalationDays ?? null,
        step.escalationApproverType ?? null, step.escalationApproverId ?? null],
    );
  }
  return workflow.rows[0];
}

async function escalateOverdueApprovalRequests(companyId, { now = new Date(), limit = 50 } = {}, db = pool) {
  if (!companyId) throw new Error("companyId is required to escalate approval requests");
  if (!Number.isInteger(limit) || limit < 1 || limit > 500) throw new Error("limit must be between 1 and 500");
  const escalationTime = new Date(now);
  if (Number.isNaN(escalationTime.valueOf())) throw new Error("now must be a valid date");

  return withCompanyDb(companyId, db, async (client) => {
    const due = await client.query(
      `SELECT request.*
       FROM erp_approval_requests request
       WHERE request.company_id=$1 AND request.status='pending'
         AND EXISTS (
           SELECT 1 FROM jsonb_array_elements(request.steps) step
           WHERE (step->>'order')::INTEGER=request.current_step
             AND step->>'status'='pending'
             AND step->>'escalationDays' IS NOT NULL
             AND step->'escalationApprover' IS NOT NULL
             AND step->'escalationApprover' <> 'null'::jsonb
             AND request.updated_at + ((step->>'escalationDays')::INTEGER * INTERVAL '1 day') <= $2
             AND NOT EXISTS (
               SELECT 1 FROM erp_approval_escalations escalation
               WHERE escalation.request_id=request.id
                 AND escalation.step_order=request.current_step
             )
         )
       ORDER BY request.updated_at
       LIMIT $3
       FOR UPDATE SKIP LOCKED`,
      [companyId, escalationTime, limit],
    );
    let escalated = 0;
    for (const row of due.rows) {
      const request = mapApprovalRow(row);
      const pendingStep = request.steps.find((step) =>
        step.order === request.currentStep
          && step.status === "pending"
          && step.escalationDays != null
          && step.escalationApprover,
      );
      if (!pendingStep) continue;
      const target = pendingStep.escalationApprover;

      const event = await client.query(
        `INSERT INTO erp_approval_escalations
          (company_id, request_id, step_order, from_approver_type, from_approver_id,
           to_approver_type, to_approver_id, escalated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (request_id, step_order) DO NOTHING
         RETURNING id`,
        [companyId, row.id, row.current_step, pendingStep.approver.type, pendingStep.approver.value,
          target.type, target.value, escalationTime],
      );
      if (event.rows.length === 0) continue;

      pendingStep.approver = {
        type: target.type,
        value: target.value,
      };
      request.actions.push({
        actorId: null,
        action: "escalate",
        stepOrder: request.currentStep,
        fromApprover: { type: target.approver_type, value: target.approver_id },
        toApprover: pendingStep.approver,
        timestamp: escalationTime.toISOString(),
      });
      await client.query(
        `UPDATE erp_approval_requests
         SET steps=$3::jsonb, actions=$4::jsonb, escalation_at=$5,
             version=version+1, updated_at=$5
         WHERE id=$1 AND company_id=$2`,
        [row.id, companyId, JSON.stringify(request.steps), JSON.stringify(request.actions), escalationTime],
      );
      escalated += 1;
    }
    return { companyId, processed: due.rows.length, escalated };
  });
}

async function createDelegation({ companyId, fromUserId, toUserId, startsAt, endsAt, documentTypes = [] }, db = pool) {
  if (!companyId || !fromUserId || !toUserId || !startsAt || !endsAt) {
    throw new Error("companyId, fromUserId, toUserId, startsAt and endsAt are required");
  }
  const starts = new Date(startsAt);
  const ends = new Date(endsAt);
  if (Number.isNaN(starts.valueOf()) || Number.isNaN(ends.valueOf()) || starts > ends) {
    throw new Error("Delegation dates must be valid and the end date cannot precede the start date");
  }
  if (fromUserId === toUserId) throw new Error("A user cannot delegate approvals to themselves");
  if (!Array.isArray(documentTypes) || documentTypes.some((type) => typeof type !== "string" || !type.trim())) {
    throw new Error("documentTypes must be an array of non-empty strings");
  }
  if (db === pool) {
    return withCompanyDb(companyId, db, (client) =>
      createDelegation({ companyId, fromUserId, toUserId, startsAt, endsAt, documentTypes }, client),
    );
  }
  const users = await db.query(
    `SELECT id FROM erp_users
     WHERE company_id=$1 AND id = ANY($2::uuid[]) AND status='active' AND is_deleted=FALSE`,
    [companyId, [fromUserId, toUserId]],
  );
  if (users.rows.length !== 2) throw new Error("Both delegation users must be active members of this company");
  const result = await db.query(
    `INSERT INTO erp_approval_delegations
      (company_id, from_user_id, to_user_id, starts_at, ends_at, document_types, active)
     VALUES ($1,$2,$3,$4,$5,$6::jsonb,TRUE) RETURNING *`,
    [companyId, fromUserId, toUserId, startsAt, endsAt, JSON.stringify(documentTypes)],
  );
  return result.rows[0];
}

async function listApprovalDelegations({ companyId, userId }, db = pool) {
  if (!companyId || !userId) throw new Error("companyId and userId are required to list approval delegations");
  return withCompanyDb(companyId, db, async (client) => {
  const result = await client.query(
    `SELECT d.*, source.email AS from_email, target.email AS to_email
     FROM erp_approval_delegations d
     JOIN erp_users source ON source.id=d.from_user_id
     JOIN erp_users target ON target.id=d.to_user_id
     WHERE d.company_id=$1 AND (d.from_user_id=$2 OR d.to_user_id=$2)
     ORDER BY d.starts_at DESC`,
    [companyId, userId],
  );
  return result.rows;
  });
}

module.exports = {
  DEFAULT_WORKFLOWS,
  createApprovalRequest,
  persistApprovalRequest,
  listApprovalRequests,
  listApprovalWorkflows,
  getApprovalRequest,
  getApprovalRequestForDocument,
  assertApprovalComplete,
  canApproveRequest,
  applyApprovalAction,
  applyApprovalActionById,
  inferWorkflow,
  resolveWorkflowSteps,
  ensureApprovalWorkflow,
  createDelegation,
  listApprovalDelegations,
  escalateOverdueApprovalRequests,
};
