const express = require("express");
const fs = require("fs");
const path = require("path");
const pool = require("../../db");
const { authenticateErp, requirePermission, requireAnyPermission } = require("../../middleware/erpAuth");
const sales = require("../../services/salesService");
const arCollections = require("../../services/arCollectionService");
const customerCredits = require("../../services/customerCreditNoteService");
const customerReceipts = require("../../services/customerReceiptService");
const financialControls = require("../../services/financialControlRequestService");
const { parsePagination } = require("../../lib/queryHelper");
const PDFDocument = require("pdfkit");
const QRCode = require("qrcode");
const {
  buildInvoiceVerificationHash,
  buildInvoiceIssuerDetails,
  isFinalEtimsInvoice,
} = require("../../services/documentVerificationService");
const { logAudit } = require("../../services/auditService");
const gl = require("../../services/glPostingService");
const { ACCOUNT_CODES } = require("../../services/accountCodes");
const inventory = require("../../services/inventoryService");
const { persistApprovalRequest, getApprovalRequestForDocument, applyApprovalActionById } = require("../../services/approvalWorkflowService");

const router = express.Router();
const AYAWIN_PDF_LOGO = path.resolve(__dirname, "../../../../public/ayawin-wordmark.png");
router.use(authenticateErp);

async function getInvoiceIssuerDetails(companyId, issuerSnapshot = null) {
  if (issuerSnapshot) return issuerSnapshot;
  const result = await pool.query(
    `SELECT c.name, c.legal_name, c.tax_registration_no, c.base_currency_code,
            branch.address_line1, branch.address_line2, branch.city, branch.country_code,
            branch.phone, branch.email
     FROM erp_companies c
     LEFT JOIN LATERAL (
       SELECT b.address_line1, b.address_line2, b.city, b.country_code, b.phone, b.email
       FROM erp_branches b
       WHERE b.company_id = c.id AND b.is_head_office = TRUE
         AND b.is_active = TRUE AND b.is_deleted = FALSE
       ORDER BY b.created_at, b.id
       LIMIT 1
     ) branch ON TRUE
     WHERE c.id = $1 AND c.is_active = TRUE AND c.is_deleted = FALSE`,
    [companyId],
  );
  if (!result.rowCount) throw new Error("Invoice issuer company was not found");
  return buildInvoiceIssuerDetails(result.rows[0], result.rows[0]);
}

async function requireSalesApprovalOrOwnPosOrder(req, res, next) {
  if (req.user?.permissions?.includes("sales.order.approve") || req.user?.role === "Admin") return next();
  if (req.user?.session_type === "pos" && req.user?.permissions?.includes("sales.create")) {
    const owned = await pool.query(
      "SELECT 1 FROM erp_sales_orders WHERE id=$1 AND company_id=$2 AND created_by=$3 AND is_deleted=FALSE",
      [req.params.id, req.user.company_id, req.user.id],
    );
    if (owned.rowCount) return next();
  }
  return res.status(403).json({ error: "Forbidden", required: ["sales.order.approve"] });
}

async function requireOwnPosOrder(req, res, next) {
  if (req.user?.session_type !== "pos") return next();
  let orderId = req.params.id || req.body?.sales_order_id;
  if (req.path.startsWith("/pick-lists/")) {
    const pickList = await pool.query(
      `SELECT sales_order_id FROM erp_sales_pick_lists
       WHERE id=$1 AND company_id=$2 AND is_deleted=FALSE`,
      [req.params.id, req.user.company_id],
    );
    orderId = pickList.rows[0]?.sales_order_id;
  }
  if (!orderId) return res.status(403).json({ error: "POS sessions can only fulfill their own sales orders" });
  const owned = await pool.query(
    `SELECT 1 FROM erp_sales_orders
     WHERE id=$1 AND company_id=$2 AND created_by=$3 AND is_deleted=FALSE`,
    [orderId, req.user.company_id, req.user.id],
  );
  if (!owned.rowCount) return res.status(403).json({ error: "POS sessions can only fulfill their own sales orders" });
  return next();
}

router.post("/atp-check", requirePermission("sales.view"), async (req, res) => {
  const { warehouse_id, lines } = req.body || {};
  if (!warehouse_id || !lines?.length)
    return res.status(400).json({ error: "warehouse_id and lines required" });
  const result = await sales.checkAtp(req.user.company_id, warehouse_id, lines);
  return res.json(result);
});

router.post("/tax-preview", requirePermission("sales.view"), async (req, res) => {
  try {
    const result = await sales.previewSaleTax(req.user.company_id, req.body?.lines, req.body?.tax_date);
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.post("/credit-check", requirePermission("sales.view"), async (req, res) => {
  const { customer_id, order_total } = req.body || {};
  if (!customer_id) return res.status(400).json({ error: "customer_id required" });
  const result = await sales.checkCreditLimit(req.user.company_id, customer_id, order_total || 0);
  return res.json(result);
});

router.get("/orders", requirePermission("sales.view"), async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 25, 100);
  const result = await pool.query(
    `SELECT so.*, c.name AS customer_name, w.name AS warehouse_name
     FROM erp_sales_orders so
     JOIN erp_customers c ON c.id = so.customer_id
     LEFT JOIN erp_warehouses w ON w.id = so.warehouse_id
     WHERE so.company_id = $1 AND so.is_deleted = FALSE
    ORDER BY so.order_date DESC
    LIMIT $2`,
    [req.user.company_id, limit],
  );
  return res.json(result.rows);
});

router.get("/orders/:id", requirePermission("sales.view"), async (req, res) => {
  const so = await pool.query(
    `SELECT so.*, c.name AS customer_name FROM erp_sales_orders so
     JOIN erp_customers c ON c.id = so.customer_id
     WHERE so.id = $1 AND so.company_id = $2`,
    [req.params.id, req.user.company_id],
  );
  if (!so.rowCount) return res.status(404).json({ error: "Not found" });
  const lines = await pool.query(
    `SELECT sol.*, i.item_code, i.name AS item_name FROM erp_sales_order_lines sol
     JOIN erp_items i ON i.id = sol.item_id WHERE sol.sales_order_id = $1 ORDER BY sol.line_no`,
    [req.params.id],
  );
  return res.json({ ...so.rows[0], lines: lines.rows });
});

router.post("/orders", requirePermission("sales.order.create"), async (req, res) => {
  if (
    !req.body?.customer_id ||
    !req.body?.warehouse_id ||
    !req.body?.required_date ||
    !Array.isArray(req.body?.lines) ||
    !req.body.lines.length
  ) {
    return res
      .status(400)
      .json({ error: "customer_id, warehouse_id, required_date, and at least one line are required" });
  }
  if (
    req.body.lines.some(
      (line) => !line?.item_id || Number(line.quantity) <= 0 || Number(line.unit_price) < 0,
    )
  ) {
    return res.status(400).json({
      error: "each line requires item_id, positive quantity, and non-negative unit_price",
    });
  }
  const salesRepId = req.body.sales_rep_id || req.user.id;
  if (String(salesRepId) !== String(req.user.id)
      && !req.user.permissions?.includes("sales.target.manage")
      && req.user?.role !== "Admin") {
    return res.status(403).json({ error: "Only sales managers can assign an order to another representative" });
  }
  try {
    const order = await sales.createSalesOrder({
      companyId: req.user.company_id,
      userId: req.user.id,
      customerId: req.body.customer_id,
      warehouseId: req.body.warehouse_id,
      quotationId: req.body.quotation_id,
      lines: req.body.lines,
      orderDate: req.body.order_date,
      requiredDate: req.body.required_date,
      notes: req.body.notes,
      salesRepId,
      permissions: req.user.permissions,
    });
    return res.status(201).json(order);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.post("/orders/:id/discount-approve", requirePermission("sales.discount_approve"), async (req, res) => {
  try {
    return res.json(await sales.approveSalesOrderDiscount({
      companyId: req.user.company_id,
      userId: req.user.id,
      orderId: req.params.id,
      reason: req.body?.reason,
    }));
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.post("/orders/:id/credit-override", requirePermission("sales.credit_override"), async (req, res) => {
  try {
    return res.json(await sales.approveSalesOrderCreditOverride({
      companyId: req.user.company_id,
      userId: req.user.id,
      orderId: req.params.id,
      reason: req.body?.reason,
    }));
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.post("/orders/:id/confirm", requireSalesApprovalOrOwnPosOrder, async (req, res) => {
  try {
    const result = await sales.confirmSalesOrder({
      companyId: req.user.company_id,
      userId: req.user.id,
      orderId: req.params.id,
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.post("/orders/:id/cancel", requireSalesApprovalOrOwnPosOrder, async (req, res) => {
  try {
    const result = await sales.cancelSalesOrder({
      companyId: req.user.company_id,
      userId: req.user.id,
      orderId: req.params.id,
      reason: req.body?.reason,
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.post("/orders/:id/amend", requireSalesApprovalOrOwnPosOrder, async (req, res) => {
  try {
    const result = await sales.amendSalesOrder({
      companyId: req.user.company_id,
      userId: req.user.id,
      orderId: req.params.id,
      reason: req.body?.reason,
      requiredDate: req.body?.required_date,
      notes: req.body?.notes,
      lines: req.body?.lines,
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.post("/orders/:id/pick-list", requirePermission("sales.delivery.post"), requireOwnPosOrder, async (req, res) => {
  try {
    const pickList = await sales.createSalesPickList({
      companyId: req.user.company_id,
      userId: req.user.id,
      salesOrderId: req.params.id,
    });
    return res.status(201).json(pickList);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

router.get("/pick-lists/:id", requirePermission("sales.view"), async (req, res) => {
  try {
    return res.json(await sales.getSalesPickList({ companyId: req.user.company_id, pickListId: req.params.id }));
  } catch (error) {
    return res.status(404).json({ error: error.message });
  }
});

router.post("/pick-lists/:id/confirm", requirePermission("sales.delivery.post"), requireOwnPosOrder, async (req, res) => {
  try {
    return res.json(await sales.recordSalesPicks({
      companyId: req.user.company_id,
      userId: req.user.id,
      pickListId: req.params.id,
      lines: req.body?.lines,
    }));
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

router.post("/deliveries/:id/dispatch", requirePermission("sales.delivery.post"), async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const delivery = await client.query(
      "SELECT * FROM erp_delivery_notes WHERE id=$1 AND company_id=$2 AND is_deleted=FALSE FOR UPDATE",
      [req.params.id, req.user.company_id],
    );
    if (!delivery.rowCount) throw new Error("Delivery not found");
    const count = await client.query("SELECT COUNT(*)::int AS count FROM erp_delivery_dispatches WHERE company_id=$1", [req.user.company_id]);
    const dispatchNo = `DSP-${new Date().getFullYear()}-${String(Number(count.rows[0].count) + 1).padStart(4, "0")}`;
    const dispatch = await client.query(
      `INSERT INTO erp_delivery_dispatches
       (company_id,dispatch_no,delivery_note_id,vehicle_warehouse_id,driver_user_id,route_code,dispatch_at,status,created_by)
       VALUES ($1,$2,$3,$4,$5,$6,NOW(),'dispatched',$7) RETURNING *`,
      [req.user.company_id, dispatchNo, req.params.id, req.body?.vehicle_warehouse_id || null,
        req.body?.driver_user_id || null, req.body?.route_code || null, req.user.id],
    );
    await client.query(
      `UPDATE erp_delivery_notes SET route_code=$3,driver_user_id=$4,vehicle_warehouse_id=$5,
       dispatch_status='dispatched',updated_by=$6,updated_at=NOW()
       WHERE id=$1 AND company_id=$2`,
      [req.params.id, req.user.company_id, req.body?.route_code || null,
        req.body?.driver_user_id || null, req.body?.vehicle_warehouse_id || null, req.user.id],
    );
    await logAudit({ client, companyId: req.user.company_id, userId: req.user.id,
      entityType: "erp_delivery_dispatches", entityId: dispatch.rows[0].id,
      action: "dispatch", newValues: { dispatch_no: dispatchNo, route_code: req.body?.route_code } });
    await client.query("COMMIT");
    return res.status(201).json(dispatch.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(400).json({ error: error.message });
  } finally { client.release(); }
});

router.post("/deliveries/:id/load-sheet", requirePermission("sales.delivery.post"), async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const delivery = await client.query(
      "SELECT * FROM erp_delivery_notes WHERE id=$1 AND company_id=$2 AND is_deleted=FALSE FOR UPDATE",
      [req.params.id, req.user.company_id],
    );
    if (!delivery.rowCount) throw new Error("Delivery not found");
    const count = await client.query("SELECT COUNT(*)::int AS count FROM erp_delivery_load_sheets WHERE company_id=$1", [req.user.company_id]);
    const loadNo = `LOAD-${new Date().getFullYear()}-${String(Number(count.rows[0].count) + 1).padStart(4, "0")}`;
    const sheet = await client.query(
      `INSERT INTO erp_delivery_load_sheets
       (company_id,load_no,delivery_note_id,vehicle_warehouse_id,driver_user_id,route_code,status,created_by)
       VALUES ($1,$2,$3,$4,$5,$6,'loaded',$7) RETURNING *`,
      [req.user.company_id, loadNo, req.params.id, req.body?.vehicle_warehouse_id || null,
        req.body?.driver_user_id || null, req.body?.route_code || null, req.user.id],
    );
    const lines = await client.query(
      `SELECT dnl.id AS delivery_line_id,dnl.item_id,dnl.quantity
       FROM erp_delivery_note_lines dnl WHERE dnl.delivery_note_id=$1 AND dnl.company_id=$2
       ORDER BY dnl.line_no`,
      [req.params.id, req.user.company_id],
    );
    for (const line of lines.rows) {
      await client.query(
        `INSERT INTO erp_delivery_load_lines
         (company_id,load_sheet_id,delivery_line_id,item_id,quantity)
         VALUES ($1,$2,$3,$4,$5)`,
        [req.user.company_id, sheet.rows[0].id, line.delivery_line_id, line.item_id, line.quantity],
      );
    }
    await client.query("COMMIT");
    return res.status(201).json({ ...sheet.rows[0], lines: lines.rows });
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(400).json({ error: error.message });
  } finally { client.release(); }
});

router.post("/deliveries/:id/fail", requirePermission("sales.delivery.post"), async (req, res) => {
  const reason = String(req.body?.reason || "").trim();
  if (!reason) return res.status(400).json({ error: "Failed delivery reason is required" });
  const result = await pool.query(
    `UPDATE erp_delivery_notes SET status='cancelled',dispatch_status='failed',failed_reason=$3,
       updated_by=$4,updated_at=NOW() WHERE id=$1 AND company_id=$2 AND is_deleted=FALSE
     RETURNING *`,
    [req.params.id, req.user.company_id, reason, req.user.id],
  );
  if (!result.rowCount) return res.status(404).json({ error: "Delivery not found" });
  return res.json(result.rows[0]);
});

router.post("/deliveries/:id/redelivery", requirePermission("sales.delivery.post"), async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const original = await client.query(
      "SELECT * FROM erp_delivery_notes WHERE id=$1 AND company_id=$2 AND is_deleted=FALSE FOR UPDATE",
      [req.params.id, req.user.company_id],
    );
    if (!original.rowCount) throw new Error("Original delivery not found");
    const count = await client.query("SELECT COUNT(*)::int AS count FROM erp_delivery_notes WHERE company_id=$1", [req.user.company_id]);
    const deliveryNo = `DN-${new Date().getFullYear()}-${String(Number(count.rows[0].count) + 1).padStart(4, "0")}`;
    const redelivery = await client.query(
      `INSERT INTO erp_delivery_notes
       (company_id,sales_order_id,warehouse_id,delivery_no,delivery_date,status,redelivery_of,dispatch_status,created_by)
       VALUES ($1,$2,$3,$4,CURRENT_DATE,'draft',$5,'redelivery',$6) RETURNING *`,
      [req.user.company_id, original.rows[0].sales_order_id, original.rows[0].warehouse_id,
        deliveryNo, original.rows[0].id, req.user.id],
    );
    const lines = await client.query(
      "SELECT so_line_id,item_id,quantity,unit_cost FROM erp_delivery_note_lines WHERE delivery_note_id=$1 AND company_id=$2",
      [req.params.id, req.user.company_id],
    );
    for (const [index, line] of lines.rows.entries()) {
      await client.query(
        `INSERT INTO erp_delivery_note_lines
         (company_id,delivery_note_id,so_line_id,line_no,item_id,quantity,unit_cost,created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [req.user.company_id, redelivery.rows[0].id, line.so_line_id, index + 1,
          line.item_id, line.quantity, line.unit_cost, req.user.id],
      );
    }
    await client.query("COMMIT");
    return res.status(201).json(redelivery.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(400).json({ error: error.message });
  } finally { client.release(); }
});

router.post("/deliveries", requirePermission("sales.delivery.post"), requireOwnPosOrder, async (req, res) => {
  try {
    const result = await sales.createAndPostDelivery({
      companyId: req.user.company_id,
      userId: req.user.id,
      salesOrderId: req.body.sales_order_id,
      warehouseId: req.body.warehouse_id,
      lines: Array.isArray(req.body.lines) ? req.body.lines.map(({ so_line_id, item_id, quantity }) => ({
        so_line_id, item_id, quantity,
      })) : req.body.lines,
      deliveryDate: req.body.delivery_date,
      pickListId: req.body.pick_list_id || null,
    });
    return res.status(201).json(result);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.post("/deliveries/:id/proof", requireAnyPermission("sales.create", "fleet.count"), async (req, res) => {
  try {
    const result = await sales.recordDeliveryProof({
      companyId: req.user.company_id,
      userId: req.user.id,
      user: req.user,
      deliveryId: req.params.id,
      routeCode: req.body.route_code,
      driverUserId: req.body.driver_user_id,
      vehicleWarehouseId: req.body.vehicle_warehouse_id,
      customerConfirmed: req.body.customer_confirmed,
      deliveredAt: req.body.delivered_at,
      proofNote: req.body.proof_note,
      signatureUrl: req.body.signature_url,
      otpCode: req.body.otp_code,
      recipientName: req.body.recipient_name,
      gpsLatitude: req.body.gps_latitude,
      gpsLongitude: req.body.gps_longitude,
      photoUrl: req.body.photo_url,
      lines: req.body.lines,
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.post(
  "/deliveries/:id/proof/attachments",
  express.raw({ type: "application/octet-stream", limit: "5mb" }),
  requireAnyPermission("sales.create", "fleet.count"),
  async (req, res) => {
    const data = req.body;
    if (!Buffer.isBuffer(data) || data.length === 0 || data.length > 5 * 1024 * 1024) {
      return res.status(400).json({ error: "Choose a proof file no larger than 5 MB" });
    }
    const contentType = String(req.headers["x-file-content-type"] || "").toLowerCase();
    const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
    if (!allowedTypes.has(contentType)) {
      return res.status(400).json({ error: "Proof files must be JPEG, PNG, WebP or PDF" });
    }
    const isJpeg = data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
    const isPng = data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const isWebp = data.length >= 12 && data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP";
    const isPdf = data.length >= 5 && data.toString("ascii", 0, 5) === "%PDF-";
    if (!(contentType === "image/jpeg" && isJpeg) && !(contentType === "image/png" && isPng)
      && !(contentType === "image/webp" && isWebp) && !(contentType === "application/pdf" && isPdf)) {
      return res.status(400).json({ error: "File content does not match its declared type" });
    }

    let submittedName = String(req.headers["x-file-name"] || "delivery-proof");
    try { submittedName = decodeURIComponent(submittedName); } catch { /* keep a safe fallback name below */ }
    const fileName = submittedName
      .replace(/[\\/\r\n\0]/g, "_").replace(/[<>:"|?*]/g, "_").trim().slice(0, 180) || "delivery-proof";
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const delivery = await client.query(
        "SELECT id FROM erp_delivery_notes WHERE id = $1 AND company_id = $2 AND is_deleted = FALSE FOR UPDATE",
        [req.params.id, req.user.company_id],
      );
      if (!delivery.rowCount) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Delivery note not found" });
      }
      const existing = await client.query(
        `SELECT COUNT(*)::int AS count, COALESCE(SUM(byte_size), 0)::bigint AS bytes
         FROM erp_delivery_proof_attachments WHERE company_id = $1 AND delivery_note_id = $2`,
        [req.user.company_id, req.params.id],
      );
      if (Number(existing.rows[0].count) >= 10 || Number(existing.rows[0].bytes) + data.length > 25 * 1024 * 1024) {
        await client.query("ROLLBACK");
        return res.status(409).json({ error: "This delivery has reached its proof attachment limit" });
      }
      const digest = require("crypto").createHash("sha256").update(data).digest("hex");
      const inserted = await client.query(
        `INSERT INTO erp_delivery_proof_attachments
         (company_id, delivery_note_id, file_name, content_type, byte_size, sha256, file_data, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING id, file_name, content_type, byte_size, sha256, created_at, created_by`,
        [req.user.company_id, req.params.id, fileName, contentType, data.length, digest, data, req.user.id],
      );
      await logAudit({
        client, companyId: req.user.company_id, userId: req.user.id,
        entityType: "erp_delivery_notes", entityId: req.params.id,
        action: "delivery_proof_attachment_added",
        newValues: { attachment_id: inserted.rows[0].id, file_name: fileName, content_type: contentType, byte_size: data.length, sha256: digest },
      });
      await client.query("COMMIT");
      return res.status(201).json(inserted.rows[0]);
    } catch (error) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: error.message || "Unable to save proof attachment" });
    } finally {
      client.release();
    }
  },
);

router.get("/deliveries/:id/proof/attachments/:attachmentId", requireAnyPermission("sales.view", "fleet.view"), async (req, res) => {
  const result = await pool.query(
    `SELECT a.file_name, a.content_type, a.file_data
     FROM erp_delivery_proof_attachments a
     JOIN erp_delivery_notes d ON d.id = a.delivery_note_id AND d.company_id = a.company_id
     WHERE a.id = $1 AND a.delivery_note_id = $2 AND a.company_id = $3 AND d.is_deleted = FALSE`,
    [req.params.attachmentId, req.params.id, req.user.company_id],
  );
  if (!result.rowCount) return res.status(404).json({ error: "Delivery proof attachment not found" });
  const file = result.rows[0];
  res.setHeader("Content-Type", file.content_type);
  res.setHeader("Content-Disposition", `attachment; filename="${file.file_name.replace(/["\r\n]/g, "_")}"`);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "private, no-store");
  return res.send(file.file_data);
});

router.get("/routes/reconciliation", requireAnyPermission("sales.view", "fleet.view"), async (req, res) => {
  try {
    const routeCode = req.query.route_code || req.query.routeCode;
    if (!routeCode) return res.status(400).json({ error: "route_code is required" });
    const result = await sales.getRouteCollections({
      companyId: req.user.company_id,
      routeCode,
      fromDate: req.query.from_date || null,
      toDate: req.query.to_date || null,
      driverUserId: String(req.user.role_name || req.user.role || "").toLowerCase().includes("driver")
        ? req.user.id
        : null,
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.get("/routes/closures", requireAnyPermission("sales.view", "fleet.view"), async (req, res) => {
  try {
    const closures = await sales.listRouteClosures(req.user.company_id, {
      status: req.query.status || null,
      routeDate: req.query.route_date || null,
      user: req.user,
    });
    return res.json(closures);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.post("/routes/closures", requireAnyPermission("sales.create", "fleet.count"), async (req, res) => {
  try {
    const closure = await sales.submitRouteClosure({
      companyId: req.user.company_id,
      user: req.user,
      routeCode: req.body?.route_code,
      routeDate: req.body?.route_date,
      driverUserId: req.body?.driver_user_id,
      declaredCollection: req.body?.declared_collection,
      note: req.body?.note,
    });
    return res.status(201).json(closure);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.post("/routes/closures/:id/review", requireAnyPermission("sales.approve", "fleet.approve"), async (req, res) => {
  try {
    const closure = await sales.reviewRouteClosure({
      companyId: req.user.company_id,
      closureId: req.params.id,
      decision: req.body?.decision,
      note: req.body?.note,
      user: req.user,
    });
    return res.json(closure);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.get("/deliveries", requirePermission("sales.view"), async (req, res) => {
  const result = await pool.query(
    `SELECT d.*, so.order_no FROM erp_delivery_notes d
     JOIN erp_sales_orders so ON so.id = d.sales_order_id
     WHERE d.company_id = $1 AND d.is_deleted = FALSE ORDER BY d.delivery_date DESC`,
    [req.user.company_id],
  );
  return res.json(result.rows);
});

router.get("/deliveries/:id/proof", requirePermission("sales.view"), async (req, res) => {
  const result = await pool.query(
    `SELECT d.id, d.delivery_no, d.status, d.delivery_date, d.route_code,
            d.proof_status, d.customer_confirmed, d.delivered_at, d.proof_note,
            d.signature_url, d.driver_user_id, d.vehicle_warehouse_id,
            so.order_no, c.name AS customer_name,
            COALESCE((
              SELECT json_agg(json_build_object(
                'delivery_line_id', dl.id, 'item_id', dl.item_id,
                'item_name', i.name, 'quantity', dl.quantity,
                'delivered_quantity', dl.delivered_quantity,
                'short_quantity', dl.short_quantity,
                'damaged_quantity', dl.damaged_quantity,
                'customer_accepted_quantity', dl.customer_accepted_quantity
              ) ORDER BY dl.line_no)
              FROM erp_delivery_note_lines dl
              JOIN erp_items i ON i.id = dl.item_id
              WHERE dl.delivery_note_id = d.id AND dl.company_id = d.company_id AND dl.is_deleted = FALSE
            ), '[]'::json) AS lines,
            COALESCE((
              SELECT json_agg(json_build_object(
                'id', a.id, 'file_name', a.file_name, 'content_type', a.content_type,
                'byte_size', a.byte_size, 'sha256', a.sha256, 'created_at', a.created_at
              ) ORDER BY a.created_at)
              FROM erp_delivery_proof_attachments a
              WHERE a.delivery_note_id = d.id AND a.company_id = d.company_id
            ), '[]'::json) AS attachments
     FROM erp_delivery_notes d
     JOIN erp_sales_orders so ON so.id = d.sales_order_id
     JOIN erp_customers c ON c.id = so.customer_id
     WHERE d.id = $1 AND d.company_id = $2 AND d.is_deleted = FALSE`,
    [req.params.id, req.user.company_id],
  );
  if (!result.rowCount) return res.status(404).json({ error: "Delivery note not found" });
  return res.json(result.rows[0]);
});

router.post("/invoices", requirePermission("sales.invoice.create"), async (req, res) => {
  if (!req.body?.customer_id || !Array.isArray(req.body?.lines) || !req.body.lines.length) {
    return res.status(400).json({ error: "customer_id and at least one line are required" });
  }
  if (
    req.body.lines.some(
      (line) => !line?.item_id || Number(line.quantity) <= 0 || Number(line.unit_price) < 0,
    )
  ) {
    return res.status(400).json({
      error: "each line requires item_id, positive quantity, and non-negative unit_price",
    });
  }
  try {
    const result = await sales.createCustomerInvoice({
      companyId: req.user.company_id,
      userId: req.user.id,
      customerId: req.body.customer_id,
      salesOrderId: req.body.sales_order_id,
      deliveryNoteId: req.body.delivery_note_id,
      lines: req.body.lines,
      invoiceDate: req.body.invoice_date,
      dueDate: req.body.due_date,
      permissions: req.user.permissions,
    });
    return res.status(201).json(result);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.get("/invoices", requirePermission("sales.view"), async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 25, 100);
  const result = await pool.query(
    `SELECT inv.*, c.name AS customer_name, c.tax_id AS customer_tax_id FROM erp_customer_invoices inv
     JOIN erp_customers c ON c.id = inv.customer_id
    WHERE inv.company_id = $1 AND inv.is_deleted = FALSE
    ORDER BY inv.invoice_date DESC
    LIMIT $2`,
    [req.user.company_id, limit],
  );
  return res.json(result.rows);
});

router.get("/debit-notes", requirePermission("sales.view"), async (req, res) => {
  const result = await pool.query(
    `SELECT d.*, c.name AS customer_name, i.invoice_no
     FROM erp_sales_debit_notes d
     JOIN erp_customers c ON c.id=d.customer_id AND c.company_id=d.company_id
     LEFT JOIN erp_customer_invoices i ON i.id=d.invoice_id AND i.company_id=d.company_id
     WHERE d.company_id=$1 AND d.is_deleted=FALSE
     ORDER BY d.debit_date DESC,d.created_at DESC`,
    [req.user.company_id],
  );
  return res.json(result.rows);
});

router.post("/debit-notes", requirePermission("sales.invoice.create"), async (req, res) => {
  const reason = String(req.body?.reason || "").trim();
  const amount = Number(req.body?.amount || 0);
  if (!reason || !Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ error: "Reason and positive debit amount are required" });
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const invoiceId = req.body?.invoice_id || null;
    let customerId = req.body?.customer_id || null;
    if (invoiceId) {
      const invoice = await client.query(
        "SELECT customer_id FROM erp_customer_invoices WHERE id=$1 AND company_id=$2 AND is_deleted=FALSE",
        [invoiceId, req.user.company_id],
      );
      if (!invoice.rowCount) throw new Error("Invoice not found");
      customerId = invoice.rows[0].customer_id;
    }
    if (!customerId) throw new Error("Customer is required");
    const customer = await client.query(
      "SELECT id FROM erp_customers WHERE id=$1 AND company_id=$2 AND is_active=TRUE AND is_deleted=FALSE",
      [customerId, req.user.company_id],
    );
    if (!customer.rowCount) throw new Error("Customer not found");
    const count = await client.query(
      "SELECT COUNT(*)::int AS count FROM erp_sales_debit_notes WHERE company_id=$1",
      [req.user.company_id],
    );
    const debitNo = `DN-${new Date().getFullYear()}-${String(Number(count.rows[0].count) + 1).padStart(4, "0")}`;
    const inserted = await client.query(
      `INSERT INTO erp_sales_debit_notes
       (company_id,customer_id,invoice_id,debit_note_no,debit_date,reason,subtotal,tax_amount,total_amount,created_by)
       VALUES ($1,$2,$3,$4,COALESCE($5,CURRENT_DATE),$6,$7,0,$7,$8)
       RETURNING *`,
      [req.user.company_id, customerId, invoiceId, debitNo, req.body?.debit_date || null,
        reason, amount, req.user.id],
    );
    await logAudit({ client, companyId: req.user.company_id, userId: req.user.id,
      entityType: "erp_sales_debit_notes", entityId: inserted.rows[0].id,
      action: "create", newValues: { debit_note_no: debitNo, amount, reason } });
    await client.query("COMMIT");
    return res.status(201).json(inserted.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(400).json({ error: error.message });
  } finally {
    client.release();
  }
});

router.post("/debit-notes/:id/post", requirePermission("sales.invoice.post"), async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const note = await client.query(
      "SELECT * FROM erp_sales_debit_notes WHERE id=$1 AND company_id=$2 AND is_deleted=FALSE FOR UPDATE",
      [req.params.id, req.user.company_id],
    );
    if (!note.rowCount || note.rows[0].status !== "draft") throw new Error("Debit note draft not found");
    const accounts = await client.query(
      `SELECT id,account_code FROM erp_chart_of_accounts
       WHERE company_id=$1 AND account_code=ANY($2::text[]) AND is_active=TRUE AND is_postable=TRUE AND is_deleted=FALSE`,
      [req.user.company_id, [ACCOUNT_CODES.accountsReceivable, ACCOUNT_CODES.salesRevenue]],
    );
    const byCode = Object.fromEntries(accounts.rows.map((row) => [row.account_code, row.id]));
    if (!byCode[ACCOUNT_CODES.accountsReceivable] || !byCode[ACCOUNT_CODES.salesRevenue]) {
      throw new Error("Accounts receivable or sales revenue account is missing");
    }
    const journal = await gl.createJournalInTransaction(client, {
      companyId: req.user.company_id,
      userId: req.user.id,
      entryDate: note.rows[0].debit_date,
      journalType: "sales",
      source: "module",
      referenceNo: note.rows[0].debit_note_no,
      description: `Debit note ${note.rows[0].debit_note_no}`,
      lines: [
        { account_id: byCode[ACCOUNT_CODES.accountsReceivable], debit: Number(note.rows[0].total_amount), credit: 0 },
        { account_id: byCode[ACCOUNT_CODES.salesRevenue], debit: 0, credit: Number(note.rows[0].total_amount) },
      ],
    });
    await gl.postJournalInTransaction(client, { journalId: journal.id, companyId: req.user.company_id, userId: req.user.id });
    await client.query(
      "UPDATE erp_sales_debit_notes SET status='posted',journal_id=$3,updated_by=$4,updated_at=NOW() WHERE id=$1 AND company_id=$2",
      [note.rows[0].id, req.user.company_id, journal.id, req.user.id],
    );
    await client.query("COMMIT");
    return res.json({ ok: true, debit_note_id: note.rows[0].id, journal_id: journal.id });
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(400).json({ error: error.message });
  } finally {
    client.release();
  }
});

router.get("/customer-credit-notes/setup", requirePermission("sales.view"), async (req, res) => {
  try { return res.json(await customerCredits.getSetup(req.user.company_id)); }
  catch (error) { return res.status(400).json({ error: error.message || "Unable to load customer return setup" }); }
});

router.get("/invoices/:id/return-options", requirePermission("sales.view"), async (req, res) => {
  try { return res.json(await customerCredits.getReturnOptions(req.user.company_id, req.params.id)); }
  catch (error) { return res.status(400).json({ error: error.message || "Unable to load invoice return options" }); }
});

router.post("/customer-credit-notes", requirePermission("sales.credit_note.create"), async (req, res) => {
  try {
    const note = await customerCredits.createDraft({
      companyId: req.user.company_id, user: req.user, invoiceId: req.body?.invoice_id,
      creditDate: req.body?.credit_date, reason: req.body?.reason, lines: req.body?.lines,
      refundAmount: req.body?.refund_amount, refundBankAccountId: req.body?.refund_bank_account_id,
      refundReferenceNo: req.body?.refund_reference_no,
      courtDisputeDeterminedOn: req.body?.court_dispute_determined_on,
      courtCaseReference: req.body?.court_case_reference,
    });
    return res.status(201).json(note);
  } catch (error) { return res.status(400).json({ error: error.message || "Unable to prepare customer credit note" }); }
});

router.post("/customer-credit-notes/:id/post", requirePermission("sales.credit_note.approve"), async (req, res) => {
  try {
    const result = await customerCredits.postCreditNote({ companyId: req.user.company_id, noteId: req.params.id, user: req.user });
    return res.status(result.status === "pending_approval" ? 202 : 200).json(result);
  }
  catch (error) { return res.status(400).json({ error: error.message || "Unable to post customer credit note" }); }
});

router.post("/customer-credit-notes/:id/cancel", requirePermission("sales.create"), async (req, res) => {
  try { return res.json(await customerCredits.cancelDraft({ companyId: req.user.company_id, noteId: req.params.id, user: req.user })); }
  catch (error) { return res.status(400).json({ error: error.message || "Unable to cancel customer credit note" }); }
});

router.post("/invoices/:invoiceNo/post", requirePermission("sales.invoice.post"), async (req, res) => {
  const invoice = await pool.query(
    `SELECT id FROM erp_customer_invoices
     WHERE company_id = $1 AND invoice_no = $2 AND is_deleted = FALSE AND status = 'draft'`,
    [req.user.company_id, req.params.invoiceNo],
  );
  if (!invoice.rowCount) return res.status(404).json({ error: "Draft invoice not found" });
  try {
    return res.json(await sales.postCustomerInvoice({
      companyId: req.user.company_id, userId: req.user.id, invoiceId: invoice.rows[0].id,
    }));
  } catch (error) { return res.status(400).json({ error: error.message }); }
});

router.post("/invoices/:id/void", requirePermission("sales.invoice.post"), async (req, res) => {
  try {
    return res.json(await sales.voidCustomerInvoice({ companyId: req.user.company_id, userId: req.user.id,
      invoiceId: req.params.id, reason: req.body?.reason }));
  } catch (error) { return res.status(400).json({ error: error.message }); }
});

router.get("/returns", requirePermission("sales.view"), async (req, res) => {
  const result = await pool.query(
    `SELECT r.*, c.name AS customer_name
     FROM erp_sales_return_authorisations r
     LEFT JOIN erp_customers c ON c.id=r.customer_id AND c.company_id=r.company_id
     WHERE r.company_id=$1
     ORDER BY r.created_at DESC LIMIT 500`,
    [req.user.company_id],
  );
  return res.json(result.rows);
});

router.post("/returns", requirePermission("sales.create"), async (req, res) => {
  const reason = String(req.body?.reason || "").trim();
  if (!reason) return res.status(400).json({ error: "Return reason is required" });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const count = await client.query("SELECT COUNT(*)::int AS count FROM erp_sales_return_authorisations WHERE company_id=$1", [req.user.company_id]);
    const returnNo = `RA-${new Date().getFullYear()}-${String(Number(count.rows[0].count) + 1).padStart(4,"0")}`;
    const result = await client.query(
      `INSERT INTO erp_sales_return_authorisations
       (company_id,return_no,source_invoice_id,customer_id,reason,status,window_valid_until,metadata,created_by)
       VALUES ($1,$2,$3,$4,$5,'pending',$6,$7::jsonb,$8) RETURNING *`,
      [req.user.company_id, returnNo, req.body?.source_invoice_id || null,
        req.body?.customer_id || null, reason, req.body?.window_valid_until || null,
        JSON.stringify(req.body?.metadata || {}), req.user.id],
    );
    const returnRow = result.rows[0];
    for (const line of Array.isArray(req.body?.lines) ? req.body.lines : []) {
      if (!line?.item_id || Number(line.quantity) <= 0) throw new Error("Every return line requires an item and positive quantity");
      await client.query(
        `INSERT INTO erp_sales_return_lines
         (company_id,return_id,item_id,quantity,disposition)
         VALUES ($1,$2,$3,$4,$5)`,
        [req.user.company_id, returnRow.id, line.item_id, Number(line.quantity),
          line.disposition || null],
      );
    }
    await persistApprovalRequest({
      companyId: req.user.company_id,
      documentType: "sales.return_authorisation",
      documentId: String(returnRow.id),
      requestedBy: req.user.id,
      amount: Number(req.body?.amount || 0),
    }, client);
    await client.query("COMMIT");
    return res.status(201).json(returnRow);
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(400).json({ error: error.message });
  } finally { client.release(); }
});

router.post("/returns/:id/receive", requirePermission("sales.create"), async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const returnRow = await client.query(
      "SELECT * FROM erp_sales_return_authorisations WHERE id=$1 AND company_id=$2 AND status='approved' FOR UPDATE",
      [req.params.id, req.user.company_id],
    );
    if (!returnRow.rowCount) throw new Error("Approved sales return not found");
    const count = await client.query("SELECT COUNT(*)::int AS count FROM erp_sales_goods_return_notes WHERE company_id=$1", [req.user.company_id]);
    const noteNo = `GRN-${new Date().getFullYear()}-${String(Number(count.rows[0].count) + 1).padStart(4,"0")}`;
    const note = await client.query(
      `INSERT INTO erp_sales_goods_return_notes
       (company_id,return_id,return_note_no,received_at,received_by,status,notes)
       VALUES ($1,$2,$3,NOW(),$4,'received',$5) RETURNING *`,
      [req.user.company_id, req.params.id, noteNo, req.user.id, req.body?.notes || null],
    );
    await client.query("UPDATE erp_sales_return_authorisations SET status='received',updated_at=NOW(),updated_by=$3 WHERE id=$1 AND company_id=$2",
      [req.params.id, req.user.company_id, req.user.id]);
    await client.query("COMMIT");
    return res.status(201).json(note.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(400).json({ error: error.message });
  } finally { client.release(); }
});

router.post("/returns/:id/inspect", requirePermission("sales.create"), async (req, res) => {
  const dispositions = Array.isArray(req.body?.lines) ? req.body.lines : [];
  if (!dispositions.length) return res.status(400).json({ error: "Inspection lines are required" });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const line of dispositions) {
      if (!["restock","quarantine","scrap","return_to_supplier"].includes(String(line.disposition))) {
        throw new Error("Unsupported return disposition");
      }
      if (!line.line_id || Number(line.quantity) < 0) throw new Error("Valid return line and received quantity are required");
      await client.query(
        `UPDATE erp_sales_return_lines
         SET disposition=$3,received_quantity=$4,inspected_quantity=$4,disposition_notes=$5
         WHERE id=$1 AND company_id=$2`,
        [line.line_id, req.user.company_id, line.disposition, Number(line.quantity), line.notes || null],
      );
      if (line.disposition === "restock") {
        await inventory.recordReceipt(client, {
          companyId: req.user.company_id,
          userId: req.user.id,
          warehouseId: line.warehouse_id,
          itemId: line.item_id,
          quantity: Number(line.quantity),
          unitCost: Number(line.unit_cost || 0),
          sourceType: "customer_return",
          sourceId: req.params.id,
        });
      }
    }
    await client.query("UPDATE erp_sales_return_authorisations SET status='inspected',updated_at=NOW(),updated_by=$3 WHERE id=$1 AND company_id=$2",
      [req.params.id, req.user.company_id, req.user.id]);
    await client.query("COMMIT");
    return res.json({ ok: true, return_id: req.params.id, disposition_count: dispositions.length });
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(400).json({ error: error.message });
  } finally { client.release(); }
});

router.post("/returns/:id/refund", requirePermission("sales.create"), async (req, res) => {
  const method = String(req.body?.method || "");
  const amount = Number(req.body?.amount || 0);
  if (!["cash","mpesa_b2c","offset"].includes(method) || amount <= 0) {
    return res.status(400).json({ error: "Valid refund method and positive amount are required" });
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const inserted = await client.query(
      `INSERT INTO erp_sales_refunds
       (company_id,return_id,method,amount,status,approval_count,metadata,reference_no)
       VALUES ($1,$2,$3,$4,'pending_approval',0,$5::jsonb,$6) RETURNING *`,
      [req.user.company_id, req.params.id, method, amount,
        JSON.stringify(req.body?.metadata || {}), req.body?.reference_no || null],
    );
    await persistApprovalRequest({
      companyId: req.user.company_id,
      documentType: "sales.refund",
      documentId: String(inserted.rows[0].id),
      requestedBy: req.user.id,
      amount,
    }, client);
    await client.query("COMMIT");
    return res.status(202).json(inserted.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(400).json({ error: error.message });
  } finally { client.release(); }
});

router.post("/customer-credit-notes/:id/void", requirePermission("sales.credit_note.approve"), async (req, res) => {
  try {
    return res.json(await customerCredits.voidDraft({ companyId: req.user.company_id, noteId: req.params.id,
      user: req.user, reason: req.body?.reason }));
  } catch (error) { return res.status(400).json({ error: error.message }); }
});

// Invoice-level ageing is the operational collection list: it shows the open
// balance and days past due, rather than treating every invoice as unpaid.
router.get("/receivables/aging", requirePermission("sales.view"), async (req, res) => {
  const result = await pool.query(
    `WITH open_invoices AS (
       SELECT inv.id, inv.invoice_no, inv.customer_id, c.name AS customer_name,
         inv.invoice_date, inv.due_date, inv.currency_code, inv.status,
         inv.total_amount, inv.amount_paid, inv.credited_amount, inv.written_off_amount,
         GREATEST(inv.total_amount - inv.amount_paid - inv.credited_amount - inv.written_off_amount, 0) AS outstanding,
         GREATEST(CURRENT_DATE - COALESCE(inv.due_date, inv.invoice_date), 0)::int AS days_overdue
       FROM erp_customer_invoices inv
       JOIN erp_customers c ON c.id = inv.customer_id
       WHERE inv.company_id = $1 AND inv.is_deleted = FALSE
         AND inv.status IN ('posted','partial','overdue')
         AND inv.total_amount > inv.amount_paid + inv.credited_amount + inv.written_off_amount
     )
     SELECT *, CASE
       WHEN days_overdue = 0 THEN 'current'
       WHEN days_overdue <= 30 THEN '1-30 days'
       WHEN days_overdue <= 60 THEN '31-60 days'
       WHEN days_overdue <= 90 THEN '61-90 days'
       ELSE 'over 90 days' END AS ageing_bucket
     FROM open_invoices
     ORDER BY days_overdue DESC, due_date ASC, customer_name ASC
     LIMIT 2000`,
    [req.user.company_id],
  );
  const totals = result.rows.reduce((summary, invoice) => {
    const amount = Number(invoice.outstanding || 0);
    summary.outstanding += amount;
    summary[invoice.ageing_bucket === "current" ? "current" : invoice.ageing_bucket === "1-30 days" ? "days_1_30" : invoice.ageing_bucket === "31-60 days" ? "days_31_60" : invoice.ageing_bucket === "61-90 days" ? "days_61_90" : "days_over_90"] += amount;
    return summary;
  }, { outstanding: 0, current: 0, days_1_30: 0, days_31_60: 0, days_61_90: 0, days_over_90: 0 });
  return res.json({ as_of: new Date().toISOString().slice(0, 10), totals, rows: result.rows });
});

router.get("/receivables/writeoffs", requirePermission("sales.view"), async (req, res) => {
  try {
    return res.json(await financialControls.listRequests(req.user.company_id, "bad_debt_writeoff"));
  } catch (error) {
    return res.status(400).json({ error: error.message || "Unable to load bad-debt write-offs" });
  }
});

router.post("/receivables/writeoffs", requirePermission("sales.create"), async (req, res) => {
  try {
    const request = await financialControls.createRequest({
      companyId: req.user.company_id,
      userId: req.user.id,
      requestType: "bad_debt_writeoff",
      invoiceId: req.body?.invoice_id,
      debitAccountId: req.body?.debit_account_id,
      creditAccountId: req.body?.credit_account_id,
      amount: req.body?.amount,
      referenceNo: req.body?.reference_no,
      description: req.body?.description,
    });
    return res.status(202).json(request);
  } catch (error) {
    return res.status(400).json({ error: error.message || "Unable to submit bad-debt write-off" });
  }
});

router.get("/receivables/collection-activities", requirePermission("sales.view"), async (req, res) => {
  try {
    return res.json(await arCollections.listActivities(req.user.company_id, String(req.query.status || "open")));
  } catch (error) { return res.status(400).json({ error: error.message || "Unable to load collection follow-ups" }); }
});

router.post("/receivables/collection-activities", requirePermission("sales.create"), async (req, res) => {
  try {
    const activity = await arCollections.createActivity({
      companyId: req.user.company_id, user: req.user, invoiceId: req.body?.invoice_id,
      activityType: req.body?.activity_type, summary: req.body?.summary,
      nextActionDate: req.body?.next_action_date, promisedDate: req.body?.promised_date,
      promisedAmount: req.body?.promised_amount,
    });
    return res.status(201).json(activity);
  } catch (error) { return res.status(400).json({ error: error.message || "Unable to save collection follow-up" }); }
});

router.post("/receivables/collection-activities/:id/complete", requirePermission("sales.create"), async (req, res) => {
  try {
    return res.json(await arCollections.completeActivity({ companyId: req.user.company_id, user: req.user, activityId: req.params.id }));
  } catch (error) { return res.status(400).json({ error: error.message || "Unable to complete collection follow-up" }); }
});

router.get("/receivables/receipts", requirePermission("sales.view"), async (req, res) => {
  const result = await pool.query(
    `SELECT r.*,c.name AS customer_name,j.journal_no
     FROM erp_customer_receipts r
     JOIN erp_customers c ON c.id=r.customer_id AND c.company_id=r.company_id
     LEFT JOIN erp_journals j ON j.id=r.journal_id AND j.company_id=r.company_id
     WHERE r.company_id=$1 AND r.is_deleted=FALSE
     ORDER BY r.receipt_date DESC,r.created_at DESC LIMIT 500`,
    [req.user.company_id],
  );
  return res.json(result.rows);
});

router.post("/receivables/allocate", requirePermission("sales.receipt.create"), async (req, res) => {
  try {
    return res.json(await customerReceipts.allocateCustomerReceipt({
      companyId: req.user.company_id,
      userId: req.user.id,
      receiptId: req.body?.receipt_id,
      allocations: req.body?.allocations || [],
    }));
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

router.get("/receivables/collectors", requirePermission("sales.view"), async (req, res) => {
  const result = await pool.query(
    `SELECT a.*,c.name AS customer_name,u.full_name AS collector_name
     FROM erp_receivable_collectors a
     JOIN erp_customers c ON c.id=a.customer_id AND c.company_id=a.company_id
     JOIN erp_users u ON u.id=a.collector_id AND u.company_id=a.company_id
     WHERE a.company_id=$1 AND a.active=TRUE
     ORDER BY c.name,u.full_name`,
    [req.user.company_id],
  );
  return res.json(result.rows);
});

router.post("/receivables/collectors", requirePermission("sales.create"), async (req, res) => {
  if (!req.body?.customer_id || !req.body?.collector_id) {
    return res.status(400).json({ error: "Customer and collector are required" });
  }
  const result = await pool.query(
    `INSERT INTO erp_receivable_collectors
     (company_id,customer_id,collector_id,active,assigned_by)
     VALUES ($1,$2,$3,TRUE,$4)
     ON CONFLICT (company_id,customer_id,collector_id) DO UPDATE SET active=TRUE,assigned_at=NOW(),assigned_by=EXCLUDED.assigned_by
     RETURNING *`,
    [req.user.company_id, req.body.customer_id, req.body.collector_id, req.user.id],
  );
  return res.status(201).json(result.rows[0]);
});

router.get("/receivables/dunning-schedules", requirePermission("sales.view"), async (req, res) => {
  const result = await pool.query(
    "SELECT * FROM erp_dunning_schedules WHERE company_id=$1 ORDER BY name",
    [req.user.company_id],
  );
  return res.json(result.rows);
});

router.post("/receivables/dunning-schedules", requirePermission("sales.create"), async (req, res) => {
  const name = String(req.body?.name || "").trim();
  const body = String(req.body?.template_body || "").trim();
  const frequency = String(req.body?.frequency || "weekly");
  const channel = String(req.body?.channel || "email");
  if (!name || !body || !["daily","weekly","monthly"].includes(frequency) ||
      !["email","sms","both"].includes(channel)) {
    return res.status(400).json({ error: "Valid dunning name, frequency, channel and template body are required" });
  }
  const result = await pool.query(
    `INSERT INTO erp_dunning_schedules
     (company_id,customer_id,name,frequency,overdue_from_days,channel,template_subject,template_body,opt_out_respected,next_run_at,active,created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,TRUE,$9,TRUE,$10)
     ON CONFLICT (company_id,name) DO UPDATE SET frequency=EXCLUDED.frequency,overdue_from_days=EXCLUDED.overdue_from_days,
       channel=EXCLUDED.channel,template_subject=EXCLUDED.template_subject,template_body=EXCLUDED.template_body,
       next_run_at=EXCLUDED.next_run_at,active=TRUE
     RETURNING *`,
    [req.user.company_id, req.body?.customer_id || null, name, frequency,
      Number(req.body?.overdue_from_days || 1), channel, req.body?.template_subject || null,
      body, req.body?.next_run_at || null, req.user.id],
  );
  return res.status(201).json(result.rows[0]);
});

router.post("/receivables/credit-reviews", requirePermission("sales.approve"), async (req, res) => {
  const limit = Number(req.body?.reviewed_limit);
  const decision = String(req.body?.decision || "");
  if (!req.body?.customer_id || !Number.isFinite(limit) || limit < 0 ||
      !["approved","rejected","hold"].includes(decision)) {
    return res.status(400).json({ error: "Customer, valid limit and decision are required" });
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const customer = await client.query(
      "SELECT id,credit_limit,credit_hold FROM erp_customers WHERE id=$1 AND company_id=$2 AND is_deleted=FALSE FOR UPDATE",
      [req.body.customer_id, req.user.company_id],
    );
    if (!customer.rowCount) throw new Error("Customer not found");
    await client.query(
      `INSERT INTO erp_credit_reviews
       (company_id,customer_id,reviewed_limit,previous_limit,decision,reason,reviewed_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [req.user.company_id, req.body.customer_id, limit, Number(customer.rows[0].credit_limit || 0),
        decision, req.body?.reason || null, req.user.id],
    );
    await client.query(
      `UPDATE erp_customers
       SET credit_limit=$3,credit_hold=$4,credit_hold_reason=$5,
           credit_hold_at=CASE WHEN $4 THEN NOW() ELSE NULL END,
           credit_hold_by=CASE WHEN $4 THEN $6::uuid ELSE NULL END,updated_at=NOW()
       WHERE id=$1 AND company_id=$2`,
      [req.body.customer_id, req.user.company_id, decision === "approved" ? limit : customer.rows[0].credit_limit,
        decision === "hold", decision === "hold" ? String(req.body?.reason || "Credit held") : null, req.user.id],
    );
    await client.query("COMMIT");
    return res.status(201).json({ ok: true, customer_id: req.body.customer_id, decision, reviewed_limit: limit });
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(400).json({ error: error.message });
  } finally { client.release(); }
});

router.post("/receivables/dunning/reminders", requirePermission("sales.create"), async (req, res) => {
  try {
    return res.json(await arCollections.queueDunningReminders({
      companyId: req.user.company_id,
      userId: req.user.id,
      asOfDate: req.body?.as_of || new Date().toISOString().slice(0, 10),
    }));
  } catch (error) {
    return res.status(400).json({ error: error.message || "Unable to queue dunning reminders" });
  }
});

router.post("/invoices/:id/pay", requirePermission("sales.receipt.create"), async (req, res) => {
  const amount = Number(req.body?.amount || 0);
  if (!amount || amount <= 0) {
    return res.status(400).json({ error: "amount must be greater than zero" });
  }
  try {
    const result = await customerReceipts.createCustomerReceipt({
      companyId: req.user.company_id,
      userId: req.user.id,
      invoiceId: req.params.id,
      customerId: req.body?.customer_id,
      allocations: req.body?.allocations,
      paymentDate: req.body?.payment_date,
      amount,
      referenceNo: req.body?.reference_no,
      notes: req.body?.notes,
      paymentMethod: req.body?.payment_method || "bank_transfer",
      idempotencyKey: req.get("Idempotency-Key") || req.body?.idempotency_key || null,
      tillSessionId: req.body?.till_session_id || null,
    });
    return res.status(result.status === "pending_approval" ? 202 : 201).json(result);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.post("/receipts/:id/approve", requirePermission("sales.receipt.approve"), async (req, res) => {
  try {
    return res.json(await customerReceipts.approveCustomerReceipt({ companyId: req.user.company_id,
      userId: req.user.id, receiptId: req.params.id }));
  } catch (error) { return res.status(400).json({ error: error.message }); }
});

router.post("/receipts/:id/allocate", requirePermission("sales.receipt.create"), async (req, res) => {
  try {
    return res.json(await customerReceipts.allocateCustomerReceipt({ companyId: req.user.company_id,
      userId: req.user.id, receiptId: req.params.id, allocations: req.body.allocations || [] }));
  } catch (error) { return res.status(400).json({ error: error.message }); }
});

router.post("/receipts/:id/clear-cheque", requirePermission("sales.receipt.approve"), async (req, res) => {
  try {
    return res.json(await customerReceipts.clearCheque({ companyId: req.user.company_id,
      userId: req.user.id, receiptId: req.params.id }));
  } catch (error) { return res.status(400).json({ error: error.message }); }
});

router.post("/pos/till-sessions/open", requirePermission("sales.receipt.create"), async (req, res) => {
  try {
    return res.status(201).json(await customerReceipts.openTillSession({ companyId: req.user.company_id,
      userId: req.user.id, openingFloat: req.body?.opening_float || 0 }));
  } catch (error) { return res.status(400).json({ error: error.message }); }
});

router.post("/pos/till-sessions/:id/close", requirePermission("sales.receipt.create"), async (req, res) => {
  try {
    return res.json(await customerReceipts.closeTillSession({ companyId: req.user.company_id,
      userId: req.user.id, sessionId: req.params.id, countedCash: req.body?.counted_cash }));
  } catch (error) { return res.status(400).json({ error: error.message }); }
});

router.get("/pos/till-sessions/:id/movement", requirePermission("sales.receipt.create"), async (req, res) => {
  const result = await pool.query(
    `SELECT * FROM erp_pos_till_movements
     WHERE company_id=$1 AND till_session_id=$2
     ORDER BY created_at DESC`,
    [req.user.company_id, req.params.id],
  );
  return res.json(result.rows);
});

router.post("/pos/till-sessions/:id/movement", requirePermission("sales.receipt.create"), async (req, res) => {
  const movementType = String(req.body?.movement_type || "").toLowerCase();
  const amount = Number(req.body?.amount || 0);
  if (!["cash_drop","paid_in","paid_out","till_count","shift_handover"].includes(movementType) ||
      !Number.isFinite(amount) || amount < 0) {
    return res.status(400).json({ error: "Valid movement type and non-negative amount are required" });
  }
  const session = await pool.query(
    "SELECT id FROM erp_pos_till_sessions WHERE id=$1 AND company_id=$2",
    [req.params.id, req.user.company_id],
  );
  if (!session.rowCount) return res.status(404).json({ error: "Till session not found" });
  const inserted = await pool.query(
    `INSERT INTO erp_pos_till_movements
     (company_id,till_session_id,movement_type,amount,reference_no,notes,created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [req.user.company_id, req.params.id, movementType, amount,
      req.body?.reference_no || null, req.body?.notes || null, req.user.id],
  );
  await logAudit({
    companyId: req.user.company_id,
    userId: req.user.id,
    entityType: "erp_pos_till_movements",
    entityId: inserted.rows[0].id,
    action: movementType,
    newValues: { amount, reference_no: req.body?.reference_no || null },
  });
  return res.status(201).json(inserted.rows[0]);
});

router.post("/pos/tenders", requirePermission("sales.receipt.create"), async (req, res) => {
  const tenders = Array.isArray(req.body?.tenders) ? req.body.tenders : [];
  if (!tenders.length) return res.status(400).json({ error: "At least one POS tender is required" });
  const total = tenders.reduce((sum, tender) => sum + Number(tender.amount || 0), 0);
  if (!Number.isFinite(total) || total <= 0) return res.status(400).json({ error: "Tender total must be greater than zero" });
  const allowed = new Set(["cash","mpesa","card","on_account"]);
  if (tenders.some((tender) => !allowed.has(String(tender.payment_method))) ||
      tenders.some((tender) => !Number.isFinite(Number(tender.amount)) || Number(tender.amount) < 0)) {
    return res.status(400).json({ error: "Unsupported POS tender or invalid tender amount" });
  }
  const idempotencyKey = req.get("Idempotency-Key") || req.body?.idempotency_key;
  if (!idempotencyKey) return res.status(400).json({ error: "Idempotency-Key is required for POS tenders" });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))", [req.user.company_id, idempotencyKey]);
    const previous = await client.query(
      "SELECT * FROM erp_pos_tenders WHERE company_id=$1 AND idempotency_key=$2",
      [req.user.company_id, idempotencyKey],
    );
    if (previous.rowCount) {
      await client.query("COMMIT");
      return res.json({ ok: true, idempotent: true, tender: previous.rows[0], tenders: [previous.rows[0]] });
    }
    const inserted = [];
    for (const tender of tenders) {
      const row = await client.query(
        `INSERT INTO erp_pos_tenders
         (company_id,receipt_id,sales_order_id,payment_method,amount,reference_no,status,idempotency_key,created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [req.user.company_id, req.body?.receipt_id || null, req.body?.sales_order_id || null,
          tender.payment_method, Number(tender.amount), tender.reference_no || null,
          tender.payment_method === "cash" || tender.payment_method === "on_account" ? "confirmed" : "pending",
          inserted.length === 0 ? idempotencyKey : `${idempotencyKey}:${inserted.length + 1}`, req.user.id],
      );
      inserted.push(row.rows[0]);
    }
    await client.query("COMMIT");
    return res.status(201).json({ ok: true, idempotent: false, total, tenders: inserted });
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(400).json({ error: error.message });
  } finally { client.release(); }
});

router.post("/pos/offline-queue", requirePermission("sales.receipt.create"), async (req, res) => {
  const idempotencyKey = req.get("Idempotency-Key") || req.body?.idempotency_key;
  if (!idempotencyKey) return res.status(400).json({ error: "Idempotency-Key is required for offline POS sales" });
  const payload = req.body?.payload;
  if (!payload || typeof payload !== "object") return res.status(400).json({ error: "Offline POS payload is required" });
  const result = await pool.query(
    `INSERT INTO erp_pos_offline_queue
     (company_id,idempotency_key,payload,sync_status,fiscalisation_status,created_at)
     VALUES ($1,$2,$3,'pending','pending',NOW())
     ON CONFLICT (company_id,idempotency_key) DO UPDATE SET payload=EXCLUDED.payload
     RETURNING *`,
    [req.user.company_id, idempotencyKey, JSON.stringify(payload)],
  );
  return res.status(201).json(result.rows[0]);
});

router.get("/pos/offline-queue", requirePermission("sales.receipt.create"), async (req, res) => {
  const result = await pool.query(
    "SELECT * FROM erp_pos_offline_queue WHERE company_id=$1 ORDER BY created_at DESC LIMIT 500",
    [req.user.company_id],
  );
  return res.json(result.rows);
});

router.get("/pos/till-sessions/:id/report", requirePermission("sales.receipt.create"), async (req, res) => {
  const reportType = String(req.query.type || "x").toLowerCase();
  if (!["x","z","till_count","shift_handover"].includes(reportType)) {
    return res.status(400).json({ error: "Unsupported POS report type" });
  }
  const session = await pool.query(
    "SELECT * FROM erp_pos_till_sessions WHERE id=$1 AND company_id=$2",
    [req.params.id, req.user.company_id],
  );
  if (!session.rowCount) return res.status(404).json({ error: "Till session not found" });
  const receipts = await pool.query(
    `SELECT payment_method,COUNT(*)::int AS count,COALESCE(SUM(amount),0) AS amount
     FROM erp_customer_receipts
     WHERE company_id=$1 AND till_session_id=$2 AND status='posted'
     GROUP BY payment_method`,
    [req.user.company_id, req.params.id],
  );
  const movements = await pool.query(
    `SELECT movement_type,COALESCE(SUM(amount),0) AS amount
     FROM erp_pos_till_movements
     WHERE company_id=$1 AND till_session_id=$2
     GROUP BY movement_type`,
    [req.user.company_id, req.params.id],
  );
  const snapshot = {
    report_type: reportType,
    session: session.rows[0],
    tender_totals: receipts.rows,
    movements: movements.rows,
  };
  const count = await pool.query("SELECT COUNT(*)::int AS count FROM erp_pos_reports WHERE company_id=$1", [req.user.company_id]);
  const reportNo = `${reportType.toUpperCase()}-${new Date().getFullYear()}-${String(Number(count.rows[0].count) + 1).padStart(4,"0")}`;
  const saved = await pool.query(
    `INSERT INTO erp_pos_reports
     (company_id,till_session_id,report_type,report_no,snapshot,variance_amount,created_by)
     VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7) RETURNING *`,
    [req.user.company_id, req.params.id, reportType, reportNo, JSON.stringify(snapshot),
      Number(req.query.variance_amount || 0), req.user.id],
  );
  return res.json(saved.rows[0]);
});

router.get("/customers/:id/statement", requirePermission("sales.view"), async (req, res) => {
  try {
    return res.json(await customerReceipts.getCustomerStatement({ companyId: req.user.company_id,
      customerId: req.params.id, fromDate: req.query.from || null, toDate: req.query.to || null }));
  } catch (error) { return res.status(400).json({ error: error.message }); }
});

router.get("/customers/:id/statement.pdf", requirePermission("sales.view"), async (req, res) => {
  try {
    const statement = await customerReceipts.getCustomerStatement({ companyId: req.user.company_id,
      customerId: req.params.id, fromDate: req.query.from || null, toDate: req.query.to || null });
    const chunks = [];
    const doc = new PDFDocument({ margin: 42, size: "A4" });
    doc.on("data", (chunk) => chunks.push(chunk));
    const completed = new Promise((resolve, reject) => { doc.on("end", resolve); doc.on("error", reject); });
    doc.fontSize(18).text("Customer Statement");
    doc.moveDown(0.5).fontSize(10).text(`${statement.customer.customer_code} · ${statement.customer.name}`);
    doc.text(`Period: ${statement.from} to ${statement.to}`);
    doc.text(`Opening balance: KES ${Number(statement.opening_balance).toFixed(2)}`);
    doc.moveDown().font("Helvetica-Bold").text("Date      Reference      Type      Debit      Credit      Balance");
    doc.font("Helvetica");
    for (const row of statement.transactions) {
      doc.text(`${String(row.event_date).slice(0,10)}   ${row.reference}   ${row.event_type}   ${Number(row.debit).toFixed(2)}   ${Number(row.credit).toFixed(2)}   ${Number(row.balance).toFixed(2)}`);
    }
    doc.moveDown().font("Helvetica-Bold").text(`Closing balance: KES ${Number(statement.closing_balance).toFixed(2)}`);
    doc.end();
    await completed;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename=customer-statement-${req.params.id}.pdf`);
    return res.send(Buffer.concat(chunks));
  } catch (error) { return res.status(400).json({ error: error.message }); }
});

async function renderInvoicePdfBuffer({
  invoice,
  issuer,
  receipt = false,
}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 40 });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    (async () => {
      const title = receipt ? "PAYMENT RECEIPT" : "TAX INVOICE";
      const currencyCode = String(invoice.currency_code || issuer.base_currency_code || "KES").trim().toUpperCase();
      const legacyVerifyHash = receipt ? buildInvoiceVerificationHash(invoice) : null;
      const verifyBase = (process.env.APP_BASE_URL || "http://localhost:3000").replace(/\/+$/, "");
      const verifyUrl = receipt
        ? `${verifyBase}/api/v1/sales/invoices/${encodeURIComponent(invoice.invoice_no)}/verify?hash=${legacyVerifyHash}`
        : null;
      const qrPayload = receipt ? verifyUrl : invoice.etims_verification_data;
      const qrDataUrl = await QRCode.toDataURL(qrPayload, { margin: 1, width: 128 });

      if (fs.existsSync(AYAWIN_PDF_LOGO)) {
        doc.image(AYAWIN_PDF_LOGO, 40, 34, { width: 190, height: 54, fit: [190, 54] });
        doc.y = 96;
      }
      doc.fontSize(18).font("Helvetica-Bold").text(issuer.trading_name);
      doc.fontSize(10).font("Helvetica-Bold").text(issuer.legal_name);
      doc.fontSize(9).font("Helvetica").text(`KRA PIN: ${issuer.tax_registration_no}`);
      doc.text(`Address: ${issuer.address}`);
      doc.text(`Phone: ${issuer.phone}  Email: ${issuer.email}`);
      doc.moveDown(0.5);
      doc.fontSize(14).font("Helvetica-Bold").text(title, { align: "right" });
      doc.fontSize(10).font("Helvetica").text(`${invoice.invoice_no}`, { align: "right" });
      doc.text(`eTIMS CU invoice: ${invoice.etims_cu_invoice_no || invoice.etims_ref || "-"}`, { align: "right" });
      doc.moveDown();
      doc.moveTo(40, doc.y).lineTo(555, doc.y).strokeColor("#dddddd").stroke();
      doc.moveDown();

      doc.fontSize(10).font("Helvetica-Bold").text("Bill To");
      doc.font("Helvetica").text(invoice.customer_name || "-");
      doc.text(`KRA PIN: ${invoice.customer_tax_id || "-"}`);
      doc.moveDown(0.5);
      doc.text(`Invoice date: ${String(invoice.invoice_date || "").slice(0, 10)}`);
      doc.text(`Due date: ${String(invoice.due_date || "").slice(0, 10)}`);
      if (receipt)
        doc.text(`Amount paid: ${currencyCode} ${Number(invoice.amount_paid || 0).toLocaleString()}`);
      doc.moveDown();

      if (invoice.lines?.length) {
        const drawLinesHeader = () => {
          const y = doc.y;
          doc.font("Helvetica-Bold").fontSize(8)
            .text("Item", 40, y, { width: 215 })
            .text("Qty", 260, y, { width: 45, align: "right" })
            .text("Unit price", 310, y, { width: 65, align: "right" })
            .text("Tax", 380, y, { width: 80, align: "right" })
            .text("Net", 465, y, { width: 90, align: "right" });
          doc.moveTo(40, y + 14).lineTo(555, y + 14).strokeColor("#aaaaaa").stroke();
          doc.y = y + 19;
        };
        drawLinesHeader();
        for (const line of invoice.lines) {
          if (doc.y > 700) { doc.addPage(); drawLinesHeader(); }
          const y = doc.y;
          const taxLabel = `${line.tax_code || "Tax"} ${Number(line.tax_rate || 0)}%`;
          doc.font("Helvetica").fontSize(8)
            .text(`${line.item_code || ""} ${line.item_name || "Item"}`.trim(), 40, y, { width: 215 })
            .text(Number(line.quantity || 0).toLocaleString(), 260, y, { width: 45, align: "right" })
            .text(Number(line.unit_price || 0).toLocaleString(), 310, y, { width: 65, align: "right" })
            .text(`${taxLabel} · ${Number(line.tax_amount || 0).toLocaleString()}`, 380, y, { width: 80, align: "right" })
            .text(Number(line.line_total || 0).toLocaleString(), 465, y, { width: 90, align: "right" });
          doc.y = y + 18;
        }
        doc.moveDown(0.5);
      }

      doc
        .font("Helvetica-Bold")
        .text("Subtotal", 40, doc.y, { continued: true })
        .text(`${currencyCode} ${Number(invoice.subtotal || 0).toLocaleString()}`, { align: "right" });
      doc
        .font("Helvetica")
        .text("VAT", 40, doc.y, { continued: true })
        .text(`${currencyCode} ${Number(invoice.tax_amount || 0).toLocaleString()}`, { align: "right" });
      doc
        .font("Helvetica-Bold")
        .text("Total", 40, doc.y, { continued: true })
        .text(`${currencyCode} ${Number(invoice.total_amount || 0).toLocaleString()}`, { align: "right" });
      doc.moveDown(1.5);

      doc.image(qrDataUrl, 40, doc.y, { width: 72, height: 72 });
      doc.fontSize(8).font("Helvetica").fillColor("#555555");
      if (receipt) {
        doc.text(`Verification hash: ${legacyVerifyHash}`, 124, doc.y + 6);
        doc.text(`Verify URL: ${verifyUrl}`, 124, doc.y + 22, { width: 410 });
      } else {
        doc.text(`SCU ID: ${invoice.etims_cu_id}  Receipt: ${invoice.etims_receipt_counter || "-"}`, 124, doc.y + 6);
        doc.text(`SCU time: ${invoice.etims_cu_timestamp || "-"}`, 124, doc.y + 22, { width: 410 });
        doc.text(`Receipt signature: ${invoice.etims_receipt_signature}`, 124, doc.y + 38, { width: 410 });
        doc.text(`Internal data: ${invoice.etims_internal_data}`, 124, doc.y + 54, { width: 410 });
      }
      doc.end();
    })().catch(reject);
  });
}

router.get("/invoices/:invoiceNo/pdf", requirePermission("sales.view"), async (req, res) => {
  const invoiceNo = String(req.params.invoiceNo || "").trim();
  const result = await pool.query(
    `SELECT inv.*, c.name AS customer_name, c.tax_id AS customer_tax_id
     FROM erp_customer_invoices inv
     JOIN erp_customers c ON c.id = inv.customer_id
     WHERE inv.company_id = $1 AND inv.invoice_no = $2 AND inv.is_deleted = FALSE`,
    [req.user.company_id, invoiceNo],
  );
  if (!result.rowCount) return res.status(404).json({ error: "Invoice not found" });
  if (!isFinalEtimsInvoice(result.rows[0])) {
    return res.status(409).json({ error: "Invoice is pending KRA eTIMS acceptance and cannot be issued as a final tax invoice" });
  }
  const lines = await pool.query(
    `SELECT il.*, i.item_code, i.name AS item_name
     FROM erp_customer_invoice_lines il JOIN erp_items i ON i.id = il.item_id
     WHERE il.company_id = $1 AND il.invoice_id = $2 AND il.is_deleted = FALSE ORDER BY il.line_no`,
    [req.user.company_id, result.rows[0].id],
  );
  const issuer = await getInvoiceIssuerDetails(req.user.company_id, result.rows[0].issuer_snapshot);
  const buffer = await renderInvoicePdfBuffer({
    invoice: { ...result.rows[0], lines: lines.rows },
    issuer,
  });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="invoice-${invoiceNo}.pdf"`);
  return res.send(buffer);
});

router.get(
  "/invoices/:invoiceNo/receipt-pdf",
  requirePermission("sales.view"),
  async (req, res) => {
    const invoiceNo = String(req.params.invoiceNo || "").trim();
    const result = await pool.query(
      `SELECT inv.*, c.name AS customer_name, c.tax_id AS customer_tax_id
     FROM erp_customer_invoices inv
     JOIN erp_customers c ON c.id = inv.customer_id
     WHERE inv.company_id = $1 AND inv.invoice_no = $2 AND inv.is_deleted = FALSE`,
      [req.user.company_id, invoiceNo],
    );
    if (!result.rowCount) return res.status(404).json({ error: "Invoice not found" });
    const invoice = result.rows[0];
    if (String(invoice.status).toLowerCase() !== "paid") {
      return res.status(400).json({ error: "Receipt PDF is available only for paid invoices" });
    }
    const lines = await pool.query(
      `SELECT il.*, i.item_code, i.name AS item_name
       FROM erp_customer_invoice_lines il JOIN erp_items i ON i.id = il.item_id
       WHERE il.company_id = $1 AND il.invoice_id = $2 AND il.is_deleted = FALSE ORDER BY il.line_no`,
      [req.user.company_id, invoice.id],
    );
    invoice.lines = lines.rows;
    const issuer = await getInvoiceIssuerDetails(req.user.company_id, invoice.issuer_snapshot);
    const buffer = await renderInvoicePdfBuffer({ invoice, issuer, receipt: true });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="receipt-${invoiceNo}.pdf"`);
    return res.send(buffer);
  },
);

router.get("/invoices/:invoiceNo/verify", requirePermission("sales.view"), async (req, res) => {
  const invoiceNo = String(req.params.invoiceNo || "").trim();
  const provided = String(req.query?.hash || "").trim();
  const result = await pool.query(
    `SELECT inv.*, c.name AS customer_name, c.tax_id AS customer_tax_id
     FROM erp_customer_invoices inv
     JOIN erp_customers c ON c.id = inv.customer_id
     WHERE inv.company_id = $1 AND inv.invoice_no = $2 AND inv.is_deleted = FALSE`,
    [req.user.company_id, invoiceNo],
  );
  if (!result.rowCount) return res.status(404).json({ error: "Invoice not found" });
  const invoice = result.rows[0];
  const expected = buildInvoiceVerificationHash(invoice);
  return res.json({
    invoice_no: invoice.invoice_no,
    status: invoice.status,
    verification_hash: expected,
    valid: provided ? provided === expected : undefined,
  });
});

router.get("/analytics/summary", requirePermission("sales.view"), async (req, res) => {
  const [orders, invoices, pipeline] = await Promise.all([
    pool.query(
      `SELECT status, COUNT(*)::int AS count, COALESCE(SUM(total_amount),0) AS total
       FROM erp_sales_orders WHERE company_id = $1 AND is_deleted = FALSE GROUP BY status`,
      [req.user.company_id],
    ),
    pool.query(
      `SELECT status, COUNT(*)::int AS count, COALESCE(SUM(total_amount),0) AS total
       FROM erp_customer_invoices WHERE company_id = $1 AND is_deleted = FALSE GROUP BY status`,
      [req.user.company_id],
    ),
    pool.query(
      `SELECT COALESCE(SUM(amount * probability / 100),0) AS forecast FROM erp_opportunities
       WHERE company_id = $1 AND is_deleted = FALSE AND stage NOT IN ('won','lost')`,
      [req.user.company_id],
    ),
  ]);
  return res.json({
    orders_by_status: orders.rows,
    invoices_by_status: invoices.rows,
    pipeline_forecast: pipeline.rows[0]?.forecast || 0,
  });
});

router.get("/price-lists", requirePermission("sales.view"), async (req, res) => {
  const result = await pool.query(
    `SELECT p.*,COUNT(i.id)::int AS item_count
     FROM erp_price_lists p
     LEFT JOIN erp_price_list_items i ON i.price_list_id=p.id AND i.company_id=p.company_id AND i.is_deleted=FALSE
     WHERE p.company_id=$1 AND p.is_deleted=FALSE
     GROUP BY p.id ORDER BY p.effective_from DESC,p.created_at DESC`,
    [req.user.company_id],
  );
  return res.json(result.rows);
});

router.post("/price-lists", requirePermission("sales.create"), async (req, res) => {
  const code = String(req.body?.code || "").trim();
  const name = String(req.body?.name || "").trim();
  if (!code || !name || !req.body?.effective_from) {
    return res.status(400).json({ error: "Price-list code, name and effective date are required" });
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `INSERT INTO erp_price_lists
       (company_id,code,name,currency_code,effective_from,effective_to,is_default,is_active,version,created_by)
       VALUES ($1,$2,$3,COALESCE($4,'KES'),$5,$6,$7,TRUE,1,$8)
       ON CONFLICT (company_id,code) DO UPDATE SET name=EXCLUDED.name,effective_from=EXCLUDED.effective_from,
         effective_to=EXCLUDED.effective_to,is_default=EXCLUDED.is_default,is_active=TRUE,
         version=erp_price_lists.version+1,updated_by=EXCLUDED.created_by,updated_at=NOW()
       RETURNING *`,
      [req.user.company_id, code, name, req.body?.currency_code || "KES",
        req.body.effective_from, req.body.effective_to || null, req.body?.is_default === true, req.user.id],
    );
    const snapshot = await client.query(
      "SELECT * FROM erp_price_list_items WHERE company_id=$1 AND price_list_id=$2 AND is_deleted=FALSE",
      [req.user.company_id, result.rows[0].id],
    );
    await client.query(
      `INSERT INTO erp_price_list_versions
       (company_id,price_list_id,version,effective_from,effective_to,snapshot,created_by)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7)`,
      [req.user.company_id, result.rows[0].id, result.rows[0].version,
        result.rows[0].effective_from, result.rows[0].effective_to,
        JSON.stringify(snapshot.rows), req.user.id],
    );
    await client.query("COMMIT");
    return res.status(201).json(result.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(400).json({ error: error.message });
  } finally { client.release(); }
});

router.get("/promotions", requirePermission("sales.view"), async (req, res) => {
  const result = await pool.query("SELECT * FROM erp_sales_promotions WHERE company_id=$1 ORDER BY created_at DESC", [req.user.company_id]);
  return res.json(result.rows);
});

router.post("/promotions", requirePermission("sales.discount_approve"), async (req, res) => {
  const body = req.body || {};
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `INSERT INTO erp_sales_promotions
        (company_id, code, name, type, value, customer_group, branch_id, effective_from, effective_to, usage_limit, status, metadata)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'pending',$11::jsonb) RETURNING *`,
      [req.user.company_id, body.code, body.name, body.type, Number(body.value || 0), body.customer_group || null,
       body.branch_id || null, body.effective_from, body.effective_to || null, body.usage_limit || null,
       JSON.stringify(body.metadata || {})],
    );
    await persistApprovalRequest({
      companyId: req.user.company_id,
      documentType: "sales.promotion",
      documentId: String(result.rows[0].id),
      requestedBy: req.user.id,
      amount: Number(body.value || 0),
    }, client);
    await client.query("COMMIT");
    return res.status(202).json(result.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(400).json({ error: error.message });
  } finally { client.release(); }
});

router.post("/promotions/:id/approve", requirePermission("sales.discount_approve"), async (req, res) => {
  try {
    const request = await getApprovalRequestForDocument({
      companyId: req.user.company_id,
      documentType: "sales.promotion",
      documentId: req.params.id,
    });
    if (!request) return res.status(404).json({ error: "Promotion approval request not found" });
    const result = await applyApprovalActionById(request.id, "approve", {
      id: req.user.id,
      role: req.user.role,
      position: req.user.position,
      email: req.user.email,
    }, { companyId: req.user.company_id, comment: req.body?.reason || "" });
    return res.json(result);
  } catch (error) {
    return res.status(error.statusCode || 400).json({ error: error.message });
  }
});

router.get("/receivables/promises", requirePermission("sales.view"), async (req, res) => {
  const result = await pool.query("SELECT * FROM erp_receivable_promises WHERE company_id=$1 ORDER BY promise_date DESC", [req.user.company_id]);
  return res.json(result.rows);
});

router.post("/receivables/promises", requirePermission("sales.create"), async (req, res) => {
  const body = req.body || {};
  const result = await pool.query(
    `INSERT INTO erp_receivable_promises
      (company_id, customer_id, promise_date, amount, collector_id, notes, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [req.user.company_id, body.customer_id, body.promise_date, Number(body.amount || 0), body.collector_id || req.user.id, body.notes || null, body.status || "open"],
  );
  return res.status(201).json(result.rows[0]);
});

module.exports = router;
