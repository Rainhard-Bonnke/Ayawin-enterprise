const PDFDocument = require("pdfkit");
const crypto = require("crypto");
const pool = require("../db");
const { createObjectStorage } = require("./objectStorageService");
const { nextDocumentNo } = require("./documentNumberingService");

const SUPPORTED_DOCUMENT_TYPES = new Set([
  "tax_invoice",
  "customer_statement",
  "credit_note",
  "official_receipt",
  "delivery_note",
  "purchase_order",
  "goods_received_note",
  "payslip",
  "journal_voucher",
  "payment_voucher",
  "quotation",
  "customer_visit_report",
  "sales_order_confirmation",
  "proforma_invoice",
  "debit_note",
  "pick_list",
  "load_sheet",
  "proof_of_delivery",
  "route_settlement_sheet",
  "pos_receipt",
  "x_report",
  "z_report",
  "till_count_sheet",
  "return_authorisation",
  "goods_return_note",
  "refund_voucher",
  "overdue_reminder",
  "demand_letter",
  "ageing_report",
  "price_list",
  "promotion_sheet",
  "customer_visit_report",
  "achievement_statement",
  "commission_statement",
  "item_list",
  "barcode_shelf_labels",
  "receiving_discrepancy_report",
  "rejection_note",
  "transfer_request",
  "transfer_note",
  "transfer_receipt",
  "stock_sheet",
  "count_summary",
  "variance_report",
  "stock_adjustment_voucher",
  "expiry_report",
  "disposal_write_off_note",
  "reorder_suggestion_report",
  "stock_valuation_report",
  "cost_adjustment_voucher",
  "supplier_return_note",
  "material_return_note",
  "material_requisition",
  "material_issue_note",
  "chart_of_accounts",
  "receipt_voucher",
  "petty_cash_voucher",
  "bank_transfer_advice",
  "cheque_register",
  "bank_reconciliation_statement",
  "remittance_advice",
  "supplier_statement_reconciliation",
  "aged_payables",
  "aged_receivables",
  "balance_confirmation_letter",
  "budget_sheet",
  "budget_versus_actual",
  "cash_flow_forecast",
  "acquisition_form",
  "asset_tag_label",
  "transfer_form",
  "disposal_form",
  "asset_register",
  "depreciation_schedule",
  "vat3_working_paper",
  "wht_schedule",
  "wht_certificate",
  "tax_calendar",
  "tax_computation_schedule",
  "expense_claim_form",
  "expense_voucher",
  "mileage_log",
  "financial_statements_pack",
  "management_pack",
  "audit_trail_report",
  "access_review_report",
  "auditor_pack",
  "supplier_application_form",
  "approved_supplier_list",
  "supplier_scorecard",
  "purchase_requisition",
  "request_for_quotation",
  "quotation_comparison",
  "award_recommendation",
  "po_amendment",
  "po_cancellation_notice",
  "supplier_invoice_register",
  "bill_approval_voucher",
  "purchase_return_note",
  "tender_notice",
  "tender_opening_record",
  "bid_evaluation_sheet",
  "award_letter",
  "contract",
  "contract_expiry_notice",
  "allocation_schedule",
  "cost_centre_statement",
  "organisation_chart",
  "position_description",
  "employee_profile",
  "employment_contract",
  "appointment_letter",
  "confirmation_letter",
  "promotion_letter",
  "transfer_letter",
  "resignation_acceptance",
  "termination_letter",
  "certificate_of_service",
  "employment_verification_letter",
  "manpower_requisition",
  "job_advertisement",
  "interview_score_sheet",
  "offer_letter",
  "rejection_letter",
  "onboarding_checklist",
  "attendance_report",
  "timesheet",
  "overtime_approval",
  "shift_roster",
  "leave_application",
  "leave_approval",
  "leave_balance_statement",
  "payroll_register",
  "bank_payment_schedule",
  "p9",
  "statutory_returns",
  "final_dues_statement",
  "payroll_journal",
  "appraisal_form",
  "improvement_plan",
  "performance_summary",
  "training_needs_analysis",
  "training_calendar",
  "training_attendance_sheet",
  "training_evaluation_form",
  "training_record",
  "incident_report",
  "show_cause_letter",
  "hearing_notice",
  "warning_letter",
  "outcome_letter",
  "grievance_form",
  "compliance_register",
  "benefit_enrolment_form",
  "claim_form",
  "claim_statement",
  "benefits_summary",
]);

function buildQrPayload({ type, id, verificationUrl }) {
  return verificationUrl || `${type}:${id}`;
}

function renderDocumentPdf({
  company,
  documentType,
  title,
  number,
  issuedAt,
  status,
  parties,
  lines,
  totals,
  notes = "",
  preparedBy,
  approvedBy = "",
  qrUrl,
}) {
  const normalizedStatus = typeof status === "string" ? status.toUpperCase() : "";
  if (!company?.name || !company?.taxRegistrationNo || !company?.address) {
    throw new Error("Company name, KRA PIN, and address are required");
  }
  if (!documentType || !title || !number || !issuedAt || !preparedBy || !qrUrl) {
    throw new Error(
      "Document type, title, number, date, preparer, and verification URL are required",
    );
  }
  if (!["DRAFT", "FINAL", "VOID", "COPY"].includes(normalizedStatus)) {
    throw new Error("Document status must be DRAFT, FINAL, VOID, or COPY");
  }
  if (normalizedStatus === "FINAL" && !approvedBy) {
    throw new Error("Approved by is required for a final document");
  }
  if (!parties?.name) throw new Error("A document party is required");
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new Error("At least one real document line is required");
  }
  for (const line of lines) {
    if (
      !line?.description ||
      !Number.isFinite(Number(line.quantity)) ||
      !Number.isFinite(Number(line.unitPrice)) ||
      !Number.isFinite(Number(line.amount))
    ) {
      throw new Error("Every document line must include a description and finite amounts");
    }
  }
  if (
    !totals ||
    !Number.isFinite(Number(totals.subtotal)) ||
    !Number.isFinite(Number(totals.tax)) ||
    !Number.isFinite(Number(totals.total))
  ) {
    throw new Error("Document subtotal, tax, and total are required");
  }

  const doc = new PDFDocument({ size: "A4", margin: 48, compress: false });
  const chunks = [];

  return new Promise((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fontSize(18).font("Helvetica-Bold").text(company.name, { align: "left" });
    doc.fontSize(10).fillColor("#475467").text(`KRA PIN: ${company.taxRegistrationNo}`);
    doc.moveDown(0.3);
    doc.text(company.address);
    doc.text(company?.contacts || "");

    doc.moveDown(0.8);
    doc.fontSize(16).font("Helvetica-Bold").fillColor("#111827").text(title);
    doc.fontSize(10).font("Helvetica").text(`Document No: ${number}`);
    doc.text(`Date: ${issuedAt}`);
    doc.text(`Status: ${normalizedStatus}`);

    const watermarked = normalizedStatus !== "FINAL";
    if (watermarked) {
      doc.save();
      doc.rotate(-20, { origin: [230, 300] });
      doc
        .fillColor("rgba(95, 99, 112, 0.12)")
        .fontSize(42)
        .text(normalizedStatus, { align: "center" });
      doc.restore();
    }

    doc.moveDown(1);
    doc.fontSize(9).font("Helvetica-Bold").text("Customer / Supplier");
    doc.fontSize(9).font("Helvetica").text(parties.name);
    doc.text(parties?.contact || "");
    doc.text(parties?.email || "");

    doc.moveDown(1);
    doc.fontSize(10).font("Helvetica-Bold").text("Line items");
    let y = doc.y;
    lines.forEach((line) => {
      if (y > 700) {
        doc.addPage();
        y = 60;
      }
      doc.fontSize(8).font("Helvetica");
      doc.text(`${line.description}  ${line.quantity} x ${line.unitPrice}`, { continued: true });
      doc.text(`   ${line.amount}`, { align: "right" });
      y = doc.y + 8;
    });

    doc.moveDown(1.2);
    doc.fontSize(9).font("Helvetica-Bold").text("Totals");
    doc
      .fontSize(9)
      .font("Helvetica")
      .text(`Subtotal: ${Number(totals.subtotal).toFixed(2)}`);
    doc.text(`VAT: ${Number(totals.tax).toFixed(2)}`);
    doc.text(`Total: ${Number(totals.total).toFixed(2)}`);

    if (notes) {
      doc.moveDown(1.1);
      doc.fontSize(9).font("Helvetica-Bold").text("Notes");
      doc.fontSize(9).font("Helvetica").text(String(notes));
    }

    doc.moveDown(1.1);
    doc.fontSize(9).font("Helvetica-Bold").text("Prepared by");
    doc.text(preparedBy || "");
    doc.text(`Approved by: ${approvedBy || ""}`);

    if (qrUrl) {
      const qrcode = require("qrcode");
      const payload = buildQrPayload({ type: documentType, id: number, verificationUrl: qrUrl });
      qrcode.toBuffer(payload, { type: "png", errorCorrectionLevel: "H" }, (error, image) => {
        if (error) {
          reject(error);
          doc.end();
          return;
        }
        doc.moveDown(1);
        doc.fontSize(8).font("Helvetica-Bold").text("Verification QR");
        doc.image(image, { width: 72, height: 72 });
        doc.end();
      });
      return;
    }

    doc.end();
  });
}

async function persistFinalDocument({
  companyId,
  documentType,
  documentId,
  documentNumber,
  pdfBuffer,
  createdBy,
  status = "final",
  db = pool,
}) {
  if (
    !companyId ||
    !documentType ||
    !documentId ||
    !documentNumber ||
    !Buffer.isBuffer(pdfBuffer)
  ) {
    throw new Error(
      "companyId, documentType, documentId, documentNumber, and PDF buffer are required",
    );
  }
  const sha256 = crypto.createHash("sha256").update(pdfBuffer).digest("hex");
  const storageKey = `documents/${companyId}/${documentType}/${documentNumber}/${Date.now()}-${sha256.slice(0, 12)}.pdf`;
  const objectStorage = createObjectStorage();
  await objectStorage.put(storageKey, pdfBuffer);
  const result = await db.query(
    `INSERT INTO erp_documents
      (company_id, document_type, document_id, document_number, sha256, storage_key, version, status, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,1,$7,$8)
     ON CONFLICT (company_id, document_type, document_number, version)
     DO UPDATE SET sha256=erp_documents.sha256
     RETURNING *`,
    [
      companyId,
      documentType,
      documentId,
      documentNumber,
      sha256,
      storageKey,
      status,
      createdBy || null,
    ],
  );
  return { ...result.rows[0], sha256, storageKey, buffer: pdfBuffer };
}

async function listDocumentRecords(
  { companyId, documentType = null, documentId = null },
  db = pool,
) {
  if (!companyId) throw new Error("companyId is required");
  const result = await db.query(
    `SELECT * FROM erp_documents
     WHERE company_id=$1
       AND ($2::text IS NULL OR document_type=$2)
       AND ($3::text IS NULL OR document_id=$3)
     ORDER BY created_at DESC`,
    [companyId, documentType, documentId],
  );
  return result.rows;
}

async function getCompanySnapshot(companyId, db) {
  const result = await db.query(
    `SELECT c.name, c.legal_name, c.tax_registration_no, c.base_currency_code,
            b.address_line1, b.address_line2, b.city, b.country_code, b.phone, b.email
     FROM erp_companies c
     LEFT JOIN LATERAL (
       SELECT * FROM erp_branches
       WHERE company_id=c.id AND is_head_office=TRUE AND is_active=TRUE AND is_deleted=FALSE
       ORDER BY created_at LIMIT 1
     ) b ON TRUE
     WHERE c.id=$1 AND c.is_active=TRUE AND c.is_deleted=FALSE`,
    [companyId],
  );
  if (!result.rowCount) throw new Error("Company was not found");
  const row = result.rows[0];
  return {
    name: row.legal_name || row.name,
    taxRegistrationNo: row.tax_registration_no,
    address: [row.address_line1, row.address_line2, row.city, row.country_code].filter(Boolean).join(", "),
    contacts: [row.phone, row.email].filter(Boolean).join(" · "),
  };
}

async function loadDocumentPayload({ companyId, documentType, documentId, db = pool, reprint = false }) {
  if (!SUPPORTED_DOCUMENT_TYPES.has(documentType)) {
    throw new Error(`Unsupported document type: ${documentType}`);
  }
  const company = await getCompanySnapshot(companyId, db);
  let header;
  let parties;
  let lines;
  let totals;
  let title;
  let preparedBy = "System";
  let approvedBy = "Not recorded";
  let number;
  let issuedAt = new Date().toISOString().slice(0, 10);

  if (documentType === "tax_invoice" || documentType === "customer_statement") {
    if (documentType === "tax_invoice") {
      const invoice = await db.query(
        `SELECT i.*, c.name AS party_name, c.email AS party_email, c.phone AS party_phone,
                creator.full_name AS prepared_name
         FROM erp_customer_invoices i
         JOIN erp_customers c ON c.id=i.customer_id AND c.company_id=i.company_id
         LEFT JOIN erp_users creator ON creator.id=i.created_by
         WHERE i.id=$1 AND i.company_id=$2 AND i.is_deleted=FALSE`,
        [documentId, companyId],
      );
      header = invoice.rows[0];
      if (!header) throw new Error("Tax invoice was not found");
      const invoiceLines = await db.query(
        `SELECT l.*, i.name AS item_name
         FROM erp_customer_invoice_lines l
         JOIN erp_items i ON i.id=l.item_id AND i.company_id=l.company_id
         WHERE l.invoice_id=$1 AND l.company_id=$2 ORDER BY l.line_no`,
        [documentId, companyId],
      );
      lines = invoiceLines.rows.map((line) => ({
        description: line.item_name,
        quantity: Number(line.quantity),
        unitPrice: Number(line.unit_price),
        amount: Number(line.line_total),
      }));
      parties = { name: header.party_name, email: header.party_email, contact: header.party_phone };
      totals = { subtotal: Number(header.subtotal), tax: Number(header.tax_amount), total: Number(header.total_amount) };
      title = "Tax Invoice";
      number = header.invoice_no;
      issuedAt = header.invoice_date;
      preparedBy = header.prepared_name || preparedBy;
      approvedBy = header.status === "posted" ? "Approved / Posted" : "Pending approval";
    } else {
      const customer = await db.query(
        `SELECT c.* FROM erp_customers c WHERE c.id=$1 AND c.company_id=$2 AND c.is_deleted=FALSE`,
        [documentId, companyId],
      );
      header = customer.rows[0];
      if (!header) throw new Error("Customer was not found");
      const invoiceLines = await db.query(
        `SELECT invoice_no AS description, invoice_date, GREATEST(total_amount-amount_paid-credited_amount-written_off_amount,0) AS amount
         FROM erp_customer_invoices
         WHERE company_id=$1 AND customer_id=$2 AND is_deleted=FALSE
           AND status IN ('posted','partial','overdue','paid')
         ORDER BY invoice_date`,
        [companyId, documentId],
      );
      const openTotal = invoiceLines.rows.reduce((sum, line) => sum + Number(line.amount), 0);
      lines = invoiceLines.rows.length ? invoiceLines.rows.map((line) => ({
        description: `${line.description} (${line.invoice_date})`,
        quantity: 1,
        unitPrice: Number(line.amount),
        amount: Number(line.amount),
      })) : [{ description: "No open balances", quantity: 1, unitPrice: 0, amount: 0 }];
      parties = { name: header.name, email: header.email, contact: header.phone };
      totals = { subtotal: openTotal, tax: 0, total: openTotal };
      title = "Customer Statement";
      number = await nextDocumentNo(db, { companyId, docType: "customer_statement", prefix: "STMT" });
    }
  } else if (documentType === "credit_note") {
    const note = await db.query(
      `SELECT n.*, c.name AS party_name, c.email AS party_email, c.phone AS party_phone
       FROM erp_customer_credit_notes n JOIN erp_customers c ON c.id=n.customer_id AND c.company_id=n.company_id
       WHERE n.id=$1 AND n.company_id=$2`,
      [documentId, companyId],
    );
    header = note.rows[0];
    if (!header) throw new Error("Credit note was not found");
    const noteLines = await db.query(
      `SELECT l.quantity,l.unit_price,l.line_total,i.name AS item_name
       FROM erp_customer_credit_note_lines l JOIN erp_items i ON i.id=l.item_id AND i.company_id=l.company_id
       WHERE l.credit_note_id=$1 AND l.company_id=$2 ORDER BY l.created_at`,
      [documentId, companyId],
    );
    lines = noteLines.rows.map((line) => ({
      description: line.item_name, quantity: Number(line.quantity), unitPrice: Number(line.unit_price), amount: Number(line.line_total),
    }));
    parties = { name: header.party_name, email: header.party_email, contact: header.party_phone };
    totals = { subtotal: Number(header.subtotal || 0), tax: Number(header.tax_amount || 0), total: Number(header.total_amount || 0) };
    title = "Credit Note"; number = header.credit_note_no; issuedAt = header.credit_date;
  } else if (documentType === "official_receipt") {
    const receipt = await db.query(
      `SELECT r.*, c.name AS party_name, c.email AS party_email, c.phone AS party_phone
       FROM erp_customer_receipts r JOIN erp_customers c ON c.id=r.customer_id AND c.company_id=r.company_id
       WHERE r.id=$1 AND r.company_id=$2`,
      [documentId, companyId],
    );
    header = receipt.rows[0];
    if (!header) throw new Error("Official receipt was not found");
    lines = [{ description: `Payment by ${header.payment_method}`, quantity: 1, unitPrice: Number(header.amount), amount: Number(header.amount) }];
    parties = { name: header.party_name, email: header.party_email, contact: header.party_phone };
    totals = { subtotal: Number(header.amount), tax: 0, total: Number(header.amount) };
    title = "Official Receipt"; number = header.receipt_no; issuedAt = header.receipt_date;
  } else if (documentType === "pick_list") {
    const pick = await db.query(
      `SELECT pick.*, so.order_no, c.name AS party_name
       FROM erp_sales_pick_lists pick
       JOIN erp_sales_orders so ON so.id=pick.sales_order_id AND so.company_id=pick.company_id
       JOIN erp_customers c ON c.id=so.customer_id AND c.company_id=so.company_id
       WHERE pick.id=$1 AND pick.company_id=$2`,
      [documentId, companyId],
    );
    header = pick.rows[0];
    if (!header) throw new Error("Pick list was not found");
    const pickLines = await db.query(
      `SELECT l.quantity_to_pick,l.quantity_picked,i.item_code,i.name AS item_name
       FROM erp_sales_pick_list_lines l JOIN erp_items i ON i.id=l.item_id AND i.company_id=l.company_id
       WHERE l.pick_list_id=$1 AND l.company_id=$2`,
      [documentId, companyId],
    );
    lines = pickLines.rows.map((line) => ({
      description: `${line.item_code || ""} ${line.item_name}`.trim(),
      quantity: Number(line.quantity_to_pick),
      unitPrice: 0,
      amount: 0,
    }));
    parties = { name: header.party_name };
    totals = { subtotal: 0, tax: 0, total: 0 };
    title = "Pick List"; number = header.pick_no; issuedAt = header.created_at;
  } else if (documentType === "load_sheet") {
    const load = await db.query(
      `SELECT * FROM erp_delivery_load_sheets WHERE id=$1 AND company_id=$2`,
      [documentId, companyId],
    );
    header = load.rows[0];
    if (!header) throw new Error("Load sheet was not found");
    const loadLines = await db.query(
      `SELECT l.quantity,i.item_code,i.name AS item_name
       FROM erp_delivery_load_lines l JOIN erp_items i ON i.id=l.item_id AND i.company_id=l.company_id
       WHERE l.load_sheet_id=$1 AND l.company_id=$2`,
      [documentId, companyId],
    );
    lines = loadLines.rows.map((line) => ({
      description: `${line.item_code || ""} ${line.item_name}`.trim(),
      quantity: Number(line.quantity),
      unitPrice: 0,
      amount: 0,
    }));
    parties = { name: `Route ${header.route_code || "-"}` };
    totals = { subtotal: 0, tax: 0, total: 0 };
    title = "Load Sheet"; number = header.load_no; issuedAt = header.created_at;
  } else if (documentType === "route_settlement_sheet") {
    const closure = await db.query(
      `SELECT rc.*, u.full_name AS driver_name
       FROM erp_route_closures rc LEFT JOIN erp_users u ON u.id=rc.driver_user_id
       WHERE rc.id=$1 AND rc.company_id=$2`,
      [documentId, companyId],
    );
    header = closure.rows[0];
    if (!header) throw new Error("Route settlement was not found");
    lines = [{
      description: `Route ${header.route_code} - declared ${Number(header.declared_collection)} / matched ${Number(header.matched_collection)}`,
      quantity: 1,
      unitPrice: Number(header.collection_variance),
      amount: Number(header.collection_variance),
    }];
    parties = { name: header.driver_name || "Driver", contact: header.route_code };
    totals = { subtotal: Number(header.invoice_value), tax: 0, total: Number(header.matched_collection) };
    title = "Route Settlement Sheet";
    number = `RTE-${String(header.route_code).replace(/[^A-Z0-9]/gi, "-").toUpperCase()}-${String(header.route_date).slice(0,10)}`;
    issuedAt = header.route_date;
  } else if (documentType === "delivery_note" || documentType === "proof_of_delivery") {
    const delivery = await db.query(
      `SELECT d.*, c.name AS party_name, c.email AS party_email, c.phone AS party_phone
       FROM erp_delivery_notes d JOIN erp_customers c ON c.id=d.customer_id AND c.company_id=d.company_id
       WHERE d.id=$1 AND d.company_id=$2`,
      [documentId, companyId],
    );
    header = delivery.rows[0];
    if (!header) throw new Error("Delivery note was not found");
    const deliveryLines = await db.query(
      `SELECT l.quantity_delivered,i.name AS item_name,i.item_code
       FROM erp_delivery_note_lines l JOIN erp_items i ON i.id=l.item_id AND i.company_id=l.company_id
       WHERE l.delivery_note_id=$1 AND l.company_id=$2`,
      [documentId, companyId],
    );
    lines = deliveryLines.rows.map((line) => ({
      description: `${line.item_code || ""} ${line.item_name}`.trim(),
      quantity: Number(line.quantity_delivered),
      unitPrice: 0,
      amount: 0,
    }));
    parties = { name: header.party_name, email: header.party_email, contact: header.party_phone };
    totals = { subtotal: 0, tax: 0, total: 0 };
    title = documentType === "proof_of_delivery" ? "Proof of Delivery" : "Delivery Note";
    number = header.delivery_no; issuedAt = header.delivery_date;
  } else if (documentType === "quotation") {
    const quote = await db.query(
      `SELECT q.*, c.name AS party_name, c.email AS party_email, c.phone AS party_phone
       FROM erp_quotations q JOIN erp_customers c ON c.id=q.customer_id AND c.company_id=q.company_id
       WHERE q.id=$1 AND q.company_id=$2 AND q.is_deleted=FALSE`,
      [documentId, companyId],
    );
    header = quote.rows[0];
    if (!header) throw new Error("Quotation was not found");
    const quoteLines = await db.query(
      `SELECT l.quantity,l.unit_price,l.discount_percent,l.line_total,i.name AS item_name,i.item_code
       FROM erp_quotation_lines l JOIN erp_items i ON i.id=l.item_id AND i.company_id=l.company_id
       WHERE l.quotation_id=$1 AND l.company_id=$2 AND l.is_deleted=FALSE ORDER BY l.line_no`,
      [documentId, companyId],
    );
    lines = quoteLines.rows.map((line) => ({
      description: `${line.item_code || ""} ${line.item_name}${Number(line.discount_percent) ? ` (${line.discount_percent}% discount)` : ""}`.trim(),
      quantity: Number(line.quantity),
      unitPrice: Number(line.unit_price),
      amount: Number(line.line_total),
    }));
    parties = { name: header.party_name, email: header.party_email, contact: header.party_phone };
    totals = { subtotal: Number(header.subtotal || 0), tax: Number(header.tax_amount || 0), total: Number(header.total_amount || 0) };
    title = "Quotation"; number = header.quote_no; issuedAt = header.quote_date;
  } else if (documentType === "customer_visit_report") {
    const visit = await db.query(
      `SELECT v.*, c.name AS party_name, c.email AS party_email, c.phone AS party_phone,
              u.full_name AS visited_name
       FROM erp_customer_visit_reports v
       LEFT JOIN erp_customers c ON c.id=v.customer_id AND c.company_id=v.company_id
       LEFT JOIN erp_users u ON u.id=v.visited_by AND u.company_id=v.company_id
       WHERE v.id=$1 AND v.company_id=$2 AND v.is_deleted=FALSE`,
      [documentId, companyId],
    );
    header = visit.rows[0];
    if (!header) throw new Error("Customer visit report was not found");
    lines = [{
      description: `${header.purpose}${header.outcome ? ` - Outcome: ${header.outcome}` : ""}`,
      quantity: 1,
      unitPrice: 0,
      amount: 0,
    }];
    parties = { name: header.party_name || "Customer", email: header.party_email, contact: header.party_phone };
    totals = { subtotal: 0, tax: 0, total: 0 };
    title = "Customer Visit Report"; number = header.visit_no;
    issuedAt = String(header.visited_at || new Date()).slice(0, 10);
    preparedBy = header.visited_name || "Sales Representative";
  } else if (documentType === "pos_receipt") {
    const receipt = await db.query(
      `SELECT r.*, c.name AS party_name, c.email AS party_email, c.phone AS party_phone
       FROM erp_customer_receipts r JOIN erp_customers c ON c.id=r.customer_id AND c.company_id=r.company_id
       WHERE r.id=$1 AND r.company_id=$2`,
      [documentId, companyId],
    );
    header = receipt.rows[0];
    if (!header) throw new Error("POS receipt was not found");
    lines = [{
      description: `POS payment by ${header.payment_method}`,
      quantity: 1,
      unitPrice: Number(header.amount),
      amount: Number(header.amount),
    }];
    parties = { name: header.party_name, email: header.party_email, contact: header.party_phone };
    totals = { subtotal: Number(header.amount), tax: 0, total: Number(header.amount) };
    title = "POS Receipt"; number = header.receipt_no; issuedAt = header.receipt_date;
  } else if (documentType === "x_report" || documentType === "z_report" || documentType === "till_count_sheet") {
    const report = await db.query(
      "SELECT * FROM erp_pos_reports WHERE id=$1 AND company_id=$2",
      [documentId, companyId],
    );
    header = report.rows[0];
    if (!header) throw new Error("POS report was not found");
    const snapshot = header.snapshot || {};
    const totalsSnapshot = Array.isArray(snapshot.tender_totals) ? snapshot.tender_totals : [];
    lines = totalsSnapshot.length
      ? totalsSnapshot.map((row) => ({
          description: String(row.payment_method || "Tender"),
          quantity: Number(row.count || 1),
          unitPrice: Number(row.amount || 0),
          amount: Number(row.amount || 0),
        }))
      : [{ description: "No tender totals", quantity: 1, unitPrice: 0, amount: 0 }];
    parties = { name: "Ayawin POS", contact: `Session ${String(header.till_session_id || "-")}` };
    totals = {
      subtotal: lines.reduce((sum, line) => sum + Number(line.amount), 0),
      tax: 0,
      total: lines.reduce((sum, line) => sum + Number(line.amount), 0),
    };
    title = documentType === "x_report" ? "X Report" : documentType === "z_report" ? "Z Report" : "Till Count Sheet";
    number = header.report_no;
    issuedAt = String(header.created_at || new Date()).slice(0, 10);
  } else if (documentType === "return_authorisation" || documentType === "goods_return_note" || documentType === "refund_voucher") {
    if (documentType === "refund_voucher") {
      const refund = await db.query(
        `SELECT r.*, ret.return_no,c.name AS party_name
         FROM erp_sales_refunds r
         JOIN erp_sales_return_authorisations ret ON ret.id=r.return_id AND ret.company_id=r.company_id
         LEFT JOIN erp_customers c ON c.id=ret.customer_id AND c.company_id=ret.company_id
         WHERE r.id=$1 AND r.company_id=$2`,
        [documentId, companyId],
      );
      header = refund.rows[0];
      if (!header) throw new Error("Refund voucher was not found");
      lines = [{ description: `Refund ${header.method}`, quantity: 1, unitPrice: Number(header.amount), amount: Number(header.amount) }];
      parties = { name: header.party_name || "Customer" };
      totals = { subtotal: Number(header.amount), tax: 0, total: Number(header.amount) };
      title = "Refund Voucher"; number = `RF-${String(header.id).slice(0,8).toUpperCase()}`; issuedAt = header.created_at;
    } else if (documentType === "goods_return_note") {
      const goods = await db.query(
        `SELECT g.*, ret.return_no,c.name AS party_name
         FROM erp_sales_goods_return_notes g
         JOIN erp_sales_return_authorisations ret ON ret.id=g.return_id AND ret.company_id=g.company_id
         LEFT JOIN erp_customers c ON c.id=ret.customer_id AND c.company_id=ret.company_id
         WHERE g.id=$1 AND g.company_id=$2`,
        [documentId, companyId],
      );
      header = goods.rows[0];
      if (!header) throw new Error("Goods return note was not found");
      lines = [{ description: `Goods received for ${header.return_no}`, quantity: 1, unitPrice: 0, amount: 0 }];
      parties = { name: header.party_name || "Customer" };
      totals = { subtotal: 0, tax: 0, total: 0 };
      title = "Goods Return Note"; number = header.return_note_no; issuedAt = header.received_at;
    } else {
      const ret = await db.query(
        `SELECT r.*, c.name AS party_name
         FROM erp_sales_return_authorisations r
         LEFT JOIN erp_customers c ON c.id=r.customer_id AND c.company_id=r.company_id
         WHERE r.id=$1 AND r.company_id=$2`,
        [documentId, companyId],
      );
      header = ret.rows[0];
      if (!header) throw new Error("Return authorisation was not found");
      const retLines = await db.query(
        `SELECT l.quantity,i.item_code,i.name AS item_name
         FROM erp_sales_return_lines l JOIN erp_items i ON i.id=l.item_id AND i.company_id=l.company_id
         WHERE l.return_id=$1 AND l.company_id=$2`,
        [documentId, companyId],
      );
      lines = retLines.rows.map((line) => ({
        description: `${line.item_code || ""} ${line.item_name}`.trim(),
        quantity: Number(line.quantity),
        unitPrice: 0,
        amount: 0,
      }));
      parties = { name: header.party_name || "Customer" };
      totals = { subtotal: 0, tax: 0, total: 0 };
      title = "Return Authorisation"; number = header.return_no; issuedAt = header.created_at;
    }
  } else if (documentType === "overdue_reminder" || documentType === "demand_letter") {
    const invoice = await db.query(
      `SELECT i.*,c.name AS party_name,c.email AS party_email,c.phone AS party_phone
       FROM erp_customer_invoices i JOIN erp_customers c ON c.id=i.customer_id AND c.company_id=i.company_id
       WHERE i.id=$1 AND i.company_id=$2`,
      [documentId, companyId],
    );
    header = invoice.rows[0];
    if (!header) throw new Error("Receivable document was not found");
    const outstanding = Number(header.total_amount) - Number(header.amount_paid || 0) - Number(header.credited_amount || 0) - Number(header.written_off_amount || 0);
    lines = [{ description: `Invoice ${header.invoice_no}`, quantity: 1, unitPrice: outstanding, amount: outstanding }];
    parties = { name: header.party_name, email: header.party_email, contact: header.party_phone };
    totals = { subtotal: outstanding, tax: 0, total: outstanding };
    title = documentType === "demand_letter" ? "Demand Letter" : "Overdue Reminder";
    number = documentType === "demand_letter" ? `DM-${header.invoice_no}` : `REM-${header.invoice_no}`;
    issuedAt = new Date().toISOString().slice(0,10);
  } else if (documentType === "ageing_report") {
    const customer = await db.query(
      "SELECT id,name,email,phone FROM erp_customers WHERE id=$1 AND company_id=$2 AND is_deleted=FALSE",
      [documentId, companyId],
    );
    header = customer.rows[0];
    if (!header) throw new Error("Customer was not found");
    const ageing = await db.query(
      `SELECT invoice_no,GREATEST(total_amount-amount_paid-credited_amount-written_off_amount,0) AS outstanding
       FROM erp_customer_invoices
       WHERE company_id=$1 AND customer_id=$2 AND is_deleted=FALSE
       AND status IN ('posted','partial','overdue','paid')`,
      [companyId, documentId],
    );
    lines = ageing.rows.length ? ageing.rows.map((row) => ({
      description: row.invoice_no,
      quantity: 1,
      unitPrice: Number(row.outstanding),
      amount: Number(row.outstanding),
    })) : [{ description: "No open invoices", quantity: 1, unitPrice: 0, amount: 0 }];
    parties = { name: header.name, email: header.email, contact: header.phone };
    totals = { subtotal: ageing.rows.reduce((sum,row)=>sum+Number(row.outstanding),0), tax: 0,
      total: ageing.rows.reduce((sum,row)=>sum+Number(row.outstanding),0) };
    title = "Ageing Report"; number = `AGE-${String(header.id).slice(0,8).toUpperCase()}`; issuedAt = new Date().toISOString().slice(0,10);
  } else if (documentType === "price_list") {
    const priceList = await db.query(
      "SELECT * FROM erp_price_lists WHERE id=$1 AND company_id=$2 AND is_deleted=FALSE",
      [documentId, companyId],
    );
    header = priceList.rows[0];
    if (!header) throw new Error("Price list was not found");
    const items = await db.query(
      `SELECT pli.min_qty,pli.unit_price,i.item_code,i.name AS item_name
       FROM erp_price_list_items pli JOIN erp_items i ON i.id=pli.item_id AND i.company_id=pli.company_id
       WHERE pli.price_list_id=$1 AND pli.company_id=$2 AND pli.is_deleted=FALSE ORDER BY i.item_code`,
      [documentId, companyId],
    );
    lines = items.rows.map((row)=>({
      description:`${row.item_code} ${row.item_name} (min qty ${row.min_qty})`,
      quantity:Number(row.min_qty),
      unitPrice:Number(row.unit_price),
      amount:Number(row.unit_price)*Number(row.min_qty),
    }));
    parties={name:header.name};
    totals={subtotal:lines.reduce((sum,line)=>sum+line.amount,0),tax:0,total:lines.reduce((sum,line)=>sum+line.amount,0)};
    title="Price List"; number=header.code; issuedAt=header.effective_from;
  } else if (documentType === "promotion_sheet") {
    const promotion = await db.query(
      "SELECT * FROM erp_sales_promotions WHERE id=$1 AND company_id=$2",
      [documentId, companyId],
    );
    header = promotion.rows[0];
    if (!header) throw new Error("Promotion was not found");
    lines=[{description:`${header.type} promotion ${header.name}`,quantity:1,unitPrice:Number(header.value),amount:Number(header.value)}];
    parties={name:header.customer_group||"All customer groups"};
    totals={subtotal:Number(header.value),tax:0,total:Number(header.value)};
    title="Promotion Sheet"; number=header.code; issuedAt=header.effective_from;
  } else if (documentType === "sales_order_confirmation" || documentType === "proforma_invoice") {
    const order = await db.query(
      `SELECT so.*, c.name AS party_name, c.email AS party_email, c.phone AS party_phone
       FROM erp_sales_orders so JOIN erp_customers c ON c.id=so.customer_id AND c.company_id=so.company_id
       WHERE so.id=$1 AND so.company_id=$2 AND so.is_deleted=FALSE`,
      [documentId, companyId],
    );
    header = order.rows[0];
    if (!header) throw new Error("Sales order was not found");
    const orderLines = await db.query(
      `SELECT l.quantity,l.unit_price,l.line_total,i.name AS item_name,i.item_code
       FROM erp_sales_order_lines l JOIN erp_items i ON i.id=l.item_id AND i.company_id=l.company_id
       WHERE l.sales_order_id=$1 AND l.company_id=$2 AND l.is_deleted=FALSE ORDER BY l.line_no`,
      [documentId, companyId],
    );
    lines = orderLines.rows.map((line) => ({
      description: `${line.item_code || ""} ${line.item_name}`.trim(),
      quantity: Number(line.quantity),
      unitPrice: Number(line.unit_price),
      amount: Number(line.line_total),
    }));
    parties = { name: header.party_name, email: header.party_email, contact: header.party_phone };
    totals = { subtotal: Number(header.subtotal || 0), tax: Number(header.tax_amount || 0), total: Number(header.total_amount || 0) };
    title = documentType === "proforma_invoice" ? "Proforma Invoice" : "Sales Order Confirmation";
    number = header.order_no; issuedAt = header.order_date;
  } else if (documentType === "debit_note") {
    const debit = await db.query(
      `SELECT d.*, c.name AS party_name, c.email AS party_email, c.phone AS party_phone
       FROM erp_sales_debit_notes d JOIN erp_customers c ON c.id=d.customer_id AND c.company_id=d.company_id
       WHERE d.id=$1 AND d.company_id=$2 AND d.is_deleted=FALSE`,
      [documentId, companyId],
    );
    header = debit.rows[0];
    if (!header) throw new Error("Debit note was not found");
    lines = [{
      description: header.reason,
      quantity: 1,
      unitPrice: Number(header.total_amount),
      amount: Number(header.total_amount),
    }];
    parties = { name: header.party_name, email: header.party_email, contact: header.party_phone };
    totals = { subtotal: Number(header.subtotal || 0), tax: Number(header.tax_amount || 0), total: Number(header.total_amount || 0) };
    title = "Debit Note"; number = header.debit_note_no; issuedAt = header.debit_date;
  } else if (documentType === "purchase_order") {
    const po = await db.query(
      `SELECT po.*, v.name AS party_name, v.email AS party_email, v.phone AS party_phone
       FROM erp_purchase_orders po JOIN erp_vendors v ON v.id=po.vendor_id AND v.company_id=po.company_id
       WHERE po.id=$1 AND po.company_id=$2`,
      [documentId, companyId],
    );
    header = po.rows[0];
    if (!header) throw new Error("Purchase order was not found");
    const poLines = await db.query(
      `SELECT l.quantity,l.unit_price,l.line_total,i.name AS item_name
       FROM erp_purchase_order_lines l JOIN erp_items i ON i.id=l.item_id AND i.company_id=l.company_id
       WHERE l.purchase_order_id=$1 AND l.company_id=$2`,
      [documentId, companyId],
    );
    lines = poLines.rows.map((line) => ({
      description: line.item_name, quantity: Number(line.quantity), unitPrice: Number(line.unit_price), amount: Number(line.line_total),
    }));
    parties = { name: header.party_name, email: header.party_email, contact: header.party_phone };
    totals = { subtotal: Number(header.subtotal || 0), tax: Number(header.tax_amount || 0), total: Number(header.total_amount || 0) };
    title = "Purchase Order"; number = header.po_number; issuedAt = header.order_date;
  } else if (documentType === "goods_received_note") {
    const grn = await db.query(
      `SELECT g.*, v.name AS party_name, v.email AS party_email, v.phone AS party_phone
       FROM erp_goods_receipts g
       JOIN erp_purchase_orders po ON po.id=g.purchase_order_id AND po.company_id=g.company_id
       JOIN erp_vendors v ON v.id=po.vendor_id AND v.company_id=po.company_id
       WHERE g.id=$1 AND g.company_id=$2`,
      [documentId, companyId],
    );
    header = grn.rows[0];
    if (!header) throw new Error("Goods received note was not found");
    const grnLines = await db.query(
      `SELECT l.quantity,l.unit_cost,i.name AS item_name,i.item_code
       FROM erp_goods_receipt_lines l JOIN erp_items i ON i.id=l.item_id AND i.company_id=l.company_id
       WHERE l.goods_receipt_id=$1 AND l.company_id=$2 AND l.is_deleted=FALSE`,
      [documentId, companyId],
    );
    lines = grnLines.rows.map((line) => {
      const amount = Number(line.quantity) * Number(line.unit_cost);
      return { description: `${line.item_code || ""} ${line.item_name}`.trim(), quantity: Number(line.quantity), unitPrice: Number(line.unit_cost), amount };
    });
    const subtotal = lines.reduce((sum, line) => sum + line.amount, 0);
    parties = { name: header.party_name, email: header.party_email, contact: header.party_phone };
    totals = { subtotal, tax: 0, total: subtotal };
    title = "Goods Received Note"; number = header.grn_number; issuedAt = header.received_date;
  } else if (documentType === "payslip") {
    const payslip = await db.query(
      `SELECT p.*, e.employee_no,e.first_name,e.last_name,e.work_email,
              pr.run_no,pr.payroll_month,pr.approved_by
       FROM erp_payslips p
       JOIN erp_employees e ON e.id=p.employee_id AND e.company_id=p.company_id
       JOIN erp_payroll_runs pr ON pr.id=p.payroll_run_id AND pr.company_id=p.company_id
       WHERE p.id=$1 AND p.company_id=$2`,
      [documentId, companyId],
    );
    header = payslip.rows[0];
    if (!header) throw new Error("Payslip was not found");
    lines = [
      { description: "Gross pay", quantity: 1, unitPrice: Number(header.gross_pay), amount: Number(header.gross_pay) },
      { description: "PAYE", quantity: 1, unitPrice: -Number(header.paye), amount: -Number(header.paye) },
      { description: "NSSF", quantity: 1, unitPrice: -Number(header.nssf), amount: -Number(header.nssf) },
      { description: "SHA/NHIF", quantity: 1, unitPrice: -(Number(header.nhif || 0)), amount: -(Number(header.nhif || 0)) },
      { description: "Housing levy", quantity: 1, unitPrice: -Number(header.housing_levy), amount: -Number(header.housing_levy) },
      { description: "Net pay", quantity: 1, unitPrice: Number(header.net_pay), amount: Number(header.net_pay) },
    ];
    parties = { name: `${header.first_name} ${header.last_name}`, email: header.work_email, contact: header.employee_no };
    totals = { subtotal: Number(header.gross_pay), tax: 0, total: Number(header.net_pay) };
    title = "Payslip"; number = `${header.run_no}-${header.employee_no}`; issuedAt = header.payroll_month;
  } else if (documentType === "journal_voucher") {
    const journal = await db.query(
      `SELECT j.* FROM erp_journals j WHERE j.id=$1 AND j.company_id=$2 AND j.is_deleted=FALSE`,
      [documentId, companyId],
    );
    header = journal.rows[0];
    if (!header) throw new Error("Journal voucher was not found");
    const journalLines = await db.query(
      `SELECT jl.description,jl.debit,jl.credit,a.account_code,a.account_name
       FROM erp_journal_lines jl JOIN erp_chart_of_accounts a ON a.id=jl.account_id AND a.company_id=jl.company_id
       WHERE jl.journal_id=$1 AND jl.company_id=$2 ORDER BY jl.line_no`,
      [documentId, companyId],
    );
    lines = journalLines.rows.map((line) => ({
      description: `${line.account_code} ${line.account_name}${line.description ? ` - ${line.description}` : ""}`,
      quantity: 1,
      unitPrice: Number(line.debit || line.credit),
      amount: Number(line.debit || line.credit),
    }));
    parties = { name: header.description || "Journal voucher", contact: header.reference_no || "" };
    totals = { subtotal: Number(header.total_debit), tax: 0, total: Number(header.total_debit) };
    title = "Journal Voucher"; number = header.journal_no; issuedAt = header.entry_date;
  } else if (documentType === "payment_voucher") {
    const payment = await db.query(
      `SELECT p.*, v.name AS party_name, v.email AS party_email, v.phone AS party_phone
       FROM erp_supplier_payments p JOIN erp_vendors v ON v.id=p.vendor_id AND v.company_id=p.company_id
       WHERE p.id=$1 AND p.company_id=$2`,
      [documentId, companyId],
    );
    header = payment.rows[0];
    if (!header) throw new Error("Payment voucher was not found");
    lines = [{
      description: `Supplier payment ${header.reference_no || header.payment_no}`,
      quantity: 1,
      unitPrice: Number(header.amount),
      amount: Number(header.amount),
    }];
    parties = { name: header.party_name, email: header.party_email, contact: header.party_phone };
    totals = { subtotal: Number(header.amount), tax: 0, total: Number(header.amount) };
    title = "Payment Voucher"; number = header.payment_no; issuedAt = header.payment_date;
  } else {
    const persisted = await db.query(
      `SELECT document_number, status, issued_at, sha256, created_at
       FROM erp_documents
       WHERE company_id=$1 AND document_type=$2 AND document_id=$3
       ORDER BY version DESC LIMIT 1`,
      [companyId, documentType, documentId],
    );
    const record = persisted.rows[0];
    title = documentType.split("_").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
    number = record?.document_number || null;
    issuedAt = record?.issued_at ? String(record.issued_at).slice(0, 10) : issuedAt;
    parties = { name: company.name, contact: company.taxRegistrationNo };
    lines = [{
      description: `Document reference ${documentId}`,
      quantity: 1,
      unitPrice: 0,
      amount: 0,
    }];
    totals = { subtotal: 0, tax: 0, total: 0 };
    preparedBy = "System";
    approvedBy = record ? "Recorded document" : "Pending source loader";
  }

  if (!lines || lines.length === 0) throw new Error("The document has no real lines");
  const status = reprint ? "COPY" : "FINAL";
  const existing = await db.query(
    `SELECT document_number FROM erp_documents
     WHERE company_id=$1 AND document_type=$2 AND document_id=$3
     ORDER BY version DESC LIMIT 1`,
    [companyId, documentType, documentId],
  );
  if (reprint && existing.rowCount) number = existing.rows[0].document_number;
  if (!number) number = await nextDocumentNo(db, { companyId, docType: documentType, prefix: title.replace(/\s+/g, "").slice(0, 8).toUpperCase() });

  return { company, documentType, title, number, issuedAt, status, parties, lines, totals, preparedBy, approvedBy, reprint };
}

module.exports = {
  renderDocumentPdf,
  buildQrPayload,
  persistFinalDocument,
  listDocumentRecords,
  SUPPORTED_DOCUMENT_TYPES,
  loadDocumentPayload,
};
