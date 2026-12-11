const express = require("express");
const pool = require("../../db");
const { authenticateErp, requirePermission } = require("../../middleware/erpAuth");
const { logAudit } = require("../../services/auditService");
const { persistApprovalRequest } = require("../../services/approvalWorkflowService");
const {
  validateAssetDelete,
  buildAssetDepreciationSchedule,
  calculateDisposalImpact,
} = require("../../services/fixedAssetService");
const { postFixedAssetDepreciationRun } = require("../../services/fixedAssetDepreciationRunService");

const router = express.Router();
router.use(authenticateErp);

const cleanText = (value, max = 180) => (typeof value === "string" ? value.trim().slice(0, max) : "");

router.get("/", requirePermission("finance.fixed_assets.view"), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, asset_code, name, category, acquisition_date, acquisition_cost,
              residual_value, useful_life_months, location, serial_number, status, notes,
              acquisition_approval_status, disposal_approval_status, pending_disposal, disposal_details,
              COALESCE((
                SELECT jsonb_agg(jsonb_build_object(
                  'document_type', approval_row.document_type,
                  'status', approval_row.status,
                  'actions', approval_row.actions
                ) ORDER BY approval_row.requested_at)
                FROM erp_approval_requests approval_row
                WHERE approval_row.company_id=erp_fixed_assets.company_id
                  AND approval_row.document_id=erp_fixed_assets.id::text
                  AND approval_row.document_type IN ('finance.asset_acquisition','finance.asset_disposal')
              ), '[]'::jsonb) AS approval_history,
              created_at, updated_at
       FROM erp_fixed_assets
       WHERE company_id = $1 AND is_deleted = FALSE
       ORDER BY acquisition_date DESC, asset_code`,
      [req.user.company_id],
    );
    return res.json(result.rows);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Unable to load fixed assets" });
  }
});

router.get("/depreciation", requirePermission("finance.fixed_assets.view"), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, asset_code, name, category, acquisition_date, acquisition_cost,
              residual_value, useful_life_months, location, serial_number, status, notes,
              acquisition_approval_status
       FROM erp_fixed_assets
       WHERE company_id = $1 AND is_deleted = FALSE AND acquisition_approval_status = 'approved'
       ORDER BY acquisition_date DESC, asset_code`,
      [req.user.company_id],
    );

    const summary = buildAssetDepreciationSchedule(result.rows, req.query.as_of_date);
    return res.json(summary);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Unable to calculate depreciation summary" });
  }
});

router.get("/depreciation-runs", requirePermission("finance.fixed_assets.view"), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, period_start, period_end, status, total_depreciation, journal_id,
              notes, created_at, posted_at
       FROM erp_fixed_asset_depreciation_runs
       WHERE company_id = $1 AND is_deleted = FALSE
       ORDER BY period_end DESC, created_at DESC`,
      [req.user.company_id],
    );
    return res.json(result.rows);
  } catch (error) {
    return res.status(500).json({ error: "Unable to load depreciation runs" });
  }
});

router.post("/depreciation-runs", requirePermission("finance.fixed_assets.approve"), async (req, res) => {
  try {
    const result = await postFixedAssetDepreciationRun({
      companyId: req.user.company_id,
      userId: req.user.id,
      periodStart: req.body?.period_start,
      periodEnd: req.body?.period_end,
    });
    return res.status(201).json(result);
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ error: "A depreciation run already exists for this period" });
    }
    return res.status(400).json({ error: error.message });
  }
});

router.post("/", requirePermission("finance.fixed_assets.create"), async (req, res) => {
  const body = req.body || {};
  const assetCode = cleanText(body.asset_code, 64);
  const name = cleanText(body.name, 180);
  const category = cleanText(body.category, 100) || "General";
  const acquisitionDate = cleanText(body.acquisition_date, 10);
  const cost = Number(body.acquisition_cost);
  const residualValue = Number(body.residual_value || 0);
  const usefulLife = Number(body.useful_life_months || 60);
  if (!assetCode || !name || !/^\d{4}-\d{2}-\d{2}$/.test(acquisitionDate) || !Number.isFinite(cost) || cost < 0 || !Number.isFinite(residualValue) || residualValue < 0 || !Number.isInteger(usefulLife) || usefulLife < 1) {
    return res.status(400).json({ error: "Enter an asset code, name, valid date, cost, residual value, and useful life" });
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `INSERT INTO erp_fixed_assets (
         company_id, asset_code, name, category, acquisition_date, acquisition_cost,
         residual_value, useful_life_months, location, serial_number, notes, created_by,
         acquisition_approval_status
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'pending')
       RETURNING *`,
      [req.user.company_id, assetCode, name, category, acquisitionDate, cost, residualValue,
        usefulLife, cleanText(body.location, 180), cleanText(body.serial_number, 120),
        cleanText(body.notes, 2000), req.user.id],
    );
    const asset = result.rows[0];
    const approvalRequest = await persistApprovalRequest({
      companyId: req.user.company_id,
      documentType: "finance.asset_acquisition",
      documentId: asset.id,
      requestedBy: req.user.id,
      amount: cost,
    }, client);
    await logAudit({
      client,
      companyId: req.user.company_id,
      userId: req.user.id,
      entityType: "erp_fixed_assets",
      entityId: asset.id,
      action: "asset_acquisition_submitted_for_approval",
      newValues: { asset_code: assetCode, acquisition_cost: cost, approval_request_id: approvalRequest.id },
    });
    await client.query("COMMIT");
    return res.status(202).json({ asset, approval_request: approvalRequest });
  } catch (err) {
    await client.query("ROLLBACK");
    if (err.code === "23505") return res.status(409).json({ error: "That asset code is already in use" });
    console.error(err);
    return res.status(500).json({ error: "Unable to create asset" });
  } finally {
    client.release();
  }
});

router.patch("/:id/dispose", requirePermission("finance.fixed_assets.approve"), async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const lookup = await client.query(
      `SELECT * FROM erp_fixed_assets
       WHERE id = $1 AND company_id = $2 AND is_deleted = FALSE FOR UPDATE`,
      [req.params.id, req.user.company_id],
    );

    if (!lookup.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Asset not found" });
    }

    const asset = lookup.rows[0];
    if (asset.status !== "active" || asset.acquisition_approval_status !== "approved") {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "Only active assets can be disposed." });
    }
    if (asset.disposal_approval_status === "pending") {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "This asset disposal is already awaiting approval." });
    }

    const disposalDate = String(req.body?.disposal_date || new Date().toISOString().slice(0, 10));
    const payload = {
      ...asset,
      disposal_date: disposalDate,
      disposal_value: req.body?.disposal_value ?? 0,
      disposal_type: req.body?.disposal_type ?? "sale",
    };

    const impact = calculateDisposalImpact(payload);
    const reason = cleanText(req.body?.reason, 1000);
    const note = `Disposal: ${impact.type} on ${disposalDate}; proceeds ${impact.disposal_value}; net book value ${impact.net_book_value}; gain/loss ${impact.gain_or_loss}.${reason ? ` ${reason}` : ""}`;
    const approvalRequest = await persistApprovalRequest({
      companyId: req.user.company_id,
      documentType: "finance.asset_disposal",
      documentId: asset.id,
      requestedBy: req.user.id,
      amount: Math.max(Number(impact.disposal_value), Number(impact.net_book_value)),
    }, client);
    const updated = await client.query(
      `UPDATE erp_fixed_assets
       SET disposal_approval_status='pending', pending_disposal=$1::jsonb,
           updated_by=$2, updated_at=NOW()
       WHERE id=$3 AND company_id=$4 AND status='active'
         AND acquisition_approval_status='approved' AND disposal_approval_status <> 'pending'
         AND is_deleted=FALSE
       RETURNING *`,
      [JSON.stringify({
        disposal_date: disposalDate,
        disposal_value: Number(impact.disposal_value),
        disposal_type: impact.type,
        reason,
        impact,
        note,
      }), req.user.id, asset.id, req.user.company_id],
    );
    if (!updated.rowCount) throw new Error("Asset changed while the disposal request was being submitted");
    await logAudit({
      client,
      companyId: req.user.company_id,
      userId: req.user.id,
      entityType: "erp_fixed_assets",
      entityId: asset.id,
      action: "asset_disposal_submitted_for_approval",
      oldValues: { status: asset.status, disposal_approval_status: asset.disposal_approval_status },
      newValues: { disposal_approval_status: "pending", impact, approval_request_id: approvalRequest.id },
    });
    await client.query("COMMIT");

    return res.status(202).json({
      asset: updated.rows[0],
      impact,
      note,
      status: "pending_approval",
      approval_request: approvalRequest,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error(error);
    return res.status(400).json({ error: error.message });
  } finally {
    client.release();
  }
});

router.delete("/:id", requirePermission("finance.fixed_assets.edit"), async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const lookup = await client.query(
      `SELECT id, status, acquisition_approval_status, disposal_approval_status FROM erp_fixed_assets
       WHERE id = $1 AND company_id = $2 AND is_deleted = FALSE`,
      [req.params.id, req.user.company_id],
    );

    if (!lookup.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Asset not found" });
    }
    if (lookup.rows[0].acquisition_approval_status !== "approved"
      || lookup.rows[0].disposal_approval_status === "pending") {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "Assets awaiting approval cannot be removed" });
    }

    try {
      validateAssetDelete({
        status: lookup.rows[0].acquisition_approval_status === "rejected"
          ? "disposed"
          : lookup.rows[0].status,
      });
    } catch (error) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: error.message });
    }

    const result = await client.query(
      `UPDATE erp_fixed_assets SET is_deleted = TRUE, updated_by = $1, updated_at = NOW()
       WHERE id = $2 AND company_id = $3 AND is_deleted = FALSE RETURNING id`,
      [req.user.id, req.params.id, req.user.company_id],
    );
    if (!result.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Asset not found" });
    }
    await logAudit({
      client,
      companyId: req.user.company_id,
      userId: req.user.id,
      entityType: "erp_fixed_assets",
      entityId: req.params.id,
      action: "asset_removed",
      oldValues: lookup.rows[0],
      newValues: { is_deleted: true },
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"],
    });
    await client.query("COMMIT");
    return res.status(204).end();
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    return res.status(500).json({ error: "Unable to remove asset" });
  } finally {
    client.release();
  }
});

module.exports = router;
