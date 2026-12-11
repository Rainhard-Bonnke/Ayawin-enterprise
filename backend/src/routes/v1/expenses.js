const express = require("express");
const { authenticateErp, requirePermission } = require("../../middleware/erpAuth");
const expenseClaims = require("../../services/expenseClaimService");
const {
  getApprovalRequestForDocument,
  applyApprovalActionById,
} = require("../../services/approvalWorkflowService");
const { createDocumentAttachment } = require("../../services/documentAttachmentService");
const { logAudit } = require("../../services/auditService");

const router = express.Router();
router.use(authenticateErp);

router.get("/summary", requirePermission("finance.view"), async (req, res) => {
  try {
    return res.json(await expenseClaims.getSummary(req.user.company_id));
  } catch (error) {
    return res.status(error.statusCode || 500).json({ error: error.message || "Unable to load expense summary" });
  }
});

router.get("/claims", requirePermission("finance.view"), async (req, res) => {
  try {
    return res.json(await expenseClaims.listClaims(req.user.company_id));
  } catch (error) {
    return res.status(error.statusCode || 500).json({ error: error.message || "Unable to list expense claims" });
  }
});

router.get("/budgets", requirePermission("finance.view"), async (req, res) => {
  try {
    const summary = await expenseClaims.getSummary(req.user.company_id);
    return res.json(summary.budgets);
  } catch (error) {
    return res.status(error.statusCode || 500).json({ error: error.message || "Unable to list expense budgets" });
  }
});

router.get("/categories", requirePermission("finance.view"), async (req, res) => {
  try {
    return res.json(await expenseClaims.listCategories(req.user.company_id));
  } catch (error) {
    return res.status(error.statusCode || 500).json({ error: error.message || "Unable to list expense categories" });
  }
});

router.post("/claims", requirePermission("finance.create"), async (req, res) => {
  try {
    const claim = await expenseClaims.createClaim({
      companyId: req.user.company_id,
      userId: req.user.id,
      payload: req.body || {},
    });
    return res.status(201).json(claim);
  } catch (error) {
    return res.status(error.statusCode || 400).json({ error: error.message || "Unable to submit expense claim" });
  }
});

router.post(
  "/claims/:claimId/attachments",
  express.raw({ type: "application/octet-stream", limit: "5mb" }),
  requirePermission("documents.create"),
  async (req, res) => {
    const file = req.body;
    if (!Buffer.isBuffer(file) || !file.length) {
      return res.status(400).json({ error: "Receipt file content is required" });
    }
    try {
      const claim = await expenseClaims.assertClaimExists(req.user.company_id, req.params.claimId);
      if (String(claim.requested_by) !== String(req.user.id)) {
        return res.status(403).json({ error: "Only the claimant may attach an expense receipt" });
      }
      if (claim.status !== "submitted") {
        return res.status(409).json({ error: "Receipts can only be attached to submitted expense claims" });
      }
      const attachment = await createDocumentAttachment({
        companyId: req.user.company_id,
        documentType: "finance.expense_claim",
        documentId: req.params.claimId,
        fileName: decodeURIComponent(String(req.headers["x-file-name"] || "receipt")),
        contentType: String(req.headers["x-receipt-content-type"] || ""),
        byteSize: file.length,
        uploadedBy: req.user.id,
        blob: file,
      });
      await logAudit({
        companyId: req.user.company_id,
        userId: req.user.id,
        entityType: "erp_document_attachments",
        entityId: attachment.id,
        action: "expense_receipt_uploaded",
        newValues: {
          document_id: req.params.claimId,
          sha256: attachment.sha256,
          byte_size: attachment.byteSize,
          content_type: attachment.contentType,
        },
        ipAddress: req.ip,
        userAgent: req.headers["user-agent"],
      });
      return res.status(201).json(attachment);
    } catch (error) {
      return res.status(error.statusCode || 400).json({ error: error.message || "Unable to upload expense receipt" });
    }
  },
);

router.post("/claims/:claimId/decision", requirePermission("finance.approve"), async (req, res) => {
  const action = String(req.body?.action || "").toLowerCase();
  if (!["approve", "reject"].includes(action)) {
    return res.status(400).json({ error: "Decision must be approve or reject" });
  }
  if (action === "reject" && !String(req.body?.note || "").trim()) {
    return res.status(400).json({ error: "A reason is required to reject an expense claim" });
  }
  try {
    const request = await getApprovalRequestForDocument({
      companyId: req.user.company_id,
      documentType: "finance.expense_claim",
      documentId: String(req.params.claimId),
    });
    if (!request) return res.status(404).json({ error: "Expense claim approval request not found" });
    const updated = await applyApprovalActionById(
      request.id,
      action,
      {
        id: req.user.id,
        email: req.user.email,
        role: req.user.role,
        position: req.user.position,
      },
      { companyId: req.user.company_id, comment: String(req.body?.note || "").trim() },
    );
    return res.status(updated.status === "pending" ? 202 : 200).json(updated);
  } catch (error) {
    return res.status(error.statusCode || 400).json({ error: error.message || "Unable to review expense claim" });
  }
});

router.post("/claims/:claimId/payments", requirePermission("finance.ap.approve"), async (req, res) => {
  try {
    const payment = await expenseClaims.reimburseClaim({
      companyId: req.user.company_id,
      userId: req.user.id,
      claimId: req.params.claimId,
      paymentDate: req.body?.payment_date,
      paymentReference: String(req.body?.payment_reference || "").trim(),
      bankAccountId: req.body?.bank_account_id,
    });
    return res.status(201).json(payment);
  } catch (error) {
    return res.status(error.statusCode || 400).json({ error: error.message || "Unable to reimburse expense claim" });
  }
});

module.exports = router;
