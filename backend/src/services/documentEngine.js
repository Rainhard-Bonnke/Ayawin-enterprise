const PDFDocument = require("pdfkit");
const crypto = require("crypto");
const pool = require("../db");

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

module.exports = {
  renderDocumentPdf,
  buildQrPayload,
  persistFinalDocument,
  listDocumentRecords,
};
