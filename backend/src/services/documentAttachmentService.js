const crypto = require("crypto");
const pool = require("../db");
const { createObjectStorage, scanAttachment } = require("./objectStorageService");

const objectStorage = createObjectStorage();

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

function normalizeLargeBlob(blob) {
  if (Buffer.isBuffer(blob)) return blob;
  if (typeof blob === "string") return Buffer.from(blob, "base64");
  if (ArrayBuffer.isView(blob)) return Buffer.from(blob.buffer, blob.byteOffset, blob.byteLength);
  if (blob instanceof ArrayBuffer) return Buffer.from(blob);
  return null;
}

function mapAttachment(row) {
  if (!row) return null;
  return {
    id: row.id,
    companyId: row.company_id,
    documentType: row.document_type,
    documentId: row.document_id,
    fileName: row.file_name,
    contentType: row.content_type,
    byteSize: row.byte_size,
    sha256: String(row.sha256).trim(),
    uploadedBy: row.created_by,
    metadata: row.metadata,
    fileData: row.file_data,
    storageKey: row.storage_key,
    storageBackend: row.storage_backend,
    virusStatus: row.virus_status,
    createdAt: row.created_at,
  };
}

async function createDocumentAttachment({ companyId, documentType, documentId, fileName, contentType, byteSize, sha256, uploadedBy, metadata = {}, blob }, db = pool) {
  if (!companyId || !documentType || !documentId) throw new Error("companyId, documentType, and documentId are required");
  if (!fileName || !String(fileName).trim()) throw new Error("fileName is required");
  if (!ALLOWED_MIME_TYPES.has(String(contentType || ""))) throw new Error("Attachment content type is not allowed");
  const normalizedBlob = normalizeLargeBlob(blob);
  if (!normalizedBlob || normalizedBlob.length === 0) throw new Error("Attachment content is required");
  const resolvedByteSize = Number(byteSize ?? normalizedBlob.length);
  if (!Number.isSafeInteger(resolvedByteSize) || resolvedByteSize <= 0 || resolvedByteSize !== normalizedBlob.length || resolvedByteSize > MAX_ATTACHMENT_BYTES) {
    throw new Error("Attachment byte size is invalid or exceeds the 5 MB limit");
  }
  const digest = crypto.createHash("sha256").update(normalizedBlob).digest("hex");
  if (sha256 && (!/^[a-fA-F0-9]{64}$/.test(String(sha256)) || String(sha256).toLowerCase() !== digest)) {
    throw new Error("Attachment sha256 does not match the supplied content");
  }
  const safeFileName = String(fileName).replace(/[\\/\r\n\0]/g, "_").replace(/[<>:"|?*]/g, "_").trim().slice(0, 180) || "attachment";
  const scan = await scanAttachment(normalizedBlob, { companyId, documentType, documentId, fileName: safeFileName, sha256: digest });
  if (process.env.NODE_ENV === "production" && (scan.status === "infected" || scan.status === "failed")) {
    throw new Error(`Attachment scan rejected: ${scan.reason || scan.status}`);
  }
  const storageKey = `${companyId}/${documentType}/${documentId}/${digest}-${safeFileName}`;
  await objectStorage.put(storageKey, normalizedBlob);
  const result = await db.query(
    `INSERT INTO erp_document_attachments
      (company_id, document_type, document_id, file_name, content_type, byte_size, sha256, file_data,
       storage_key, storage_backend, virus_status, metadata, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13) RETURNING *`,
    [companyId, documentType, documentId, safeFileName, contentType, resolvedByteSize, digest,
      normalizedBlob, storageKey, objectStorage.constructor.name === "S3ObjectStorage" ? "s3" : "local",
      scan.status, JSON.stringify(metadata && typeof metadata === "object" ? metadata : {}), uploadedBy || null],
  );
  return mapAttachment(result.rows[0]);
}

async function listDocumentAttachments({ companyId, documentType, documentId }, db = pool) {
  if (!companyId || !documentType || !documentId) throw new Error("companyId, documentType, and documentId are required");
  const result = await db.query(
    "SELECT * FROM erp_document_attachments WHERE company_id=$1 AND document_type=$2 AND document_id=$3 AND deleted_at IS NULL ORDER BY created_at DESC",
    [companyId, documentType, documentId],
  );
  return result.rows.map(mapAttachment);
}

async function getDocumentAttachment({ companyId, documentType, documentId, attachmentId }, db = pool) {
  if (!companyId || !documentType || !documentId || !attachmentId) throw new Error("companyId, documentType, documentId, and attachmentId are required");
  const result = await db.query(
    "SELECT * FROM erp_document_attachments WHERE company_id=$1 AND document_type=$2 AND document_id=$3 AND id=$4 AND deleted_at IS NULL",
    [companyId, documentType, documentId, attachmentId],
  );
  return mapAttachment(result.rows[0]);
}

async function softDeleteDocumentAttachment({ companyId, documentType, documentId, attachmentId, deletedBy }, db = pool) {
  if (!companyId || !documentType || !documentId || !attachmentId) throw new Error("companyId, documentType, documentId, and attachmentId are required");
  const result = await db.query(
    `UPDATE erp_document_attachments
     SET deleted_at=NOW(), deleted_by=$5, updated_at=NOW()
     WHERE company_id=$1 AND document_type=$2 AND document_id=$3 AND id=$4 AND deleted_at IS NULL
     RETURNING *`,
    [companyId, documentType, documentId, attachmentId, deletedBy || null],
  );
  return mapAttachment(result.rows[0]);
}

async function getSignedAttachmentUrl({ companyId, attachmentId, ttlSeconds = 300 }, db = pool) {
  if (!companyId || !attachmentId) throw new Error("Company and attachment IDs are required");
  const ttl = Math.max(30, Math.min(3600, Number(ttlSeconds) || 300));
  const expiresAt = new Date(Date.now() + ttl * 1000);
  const result = await db.query(
    `UPDATE erp_document_attachments SET download_url_expires_at=$3, updated_at=NOW()
     WHERE company_id=$1 AND id=$2 AND deleted_at IS NULL RETURNING *`,
    [companyId, attachmentId, expiresAt],
  );
  if (!result.rows[0]) throw new Error("Attachment not found");
  const key = result.rows[0].storage_key;
  const signed = key ? await objectStorage.getSignedUrl(key, ttl) : { url: `/api/v1/platform/documents/attachments/${attachmentId}/download`, expiresSeconds: ttl };
  return { url: signed.url, expiresAt: expiresAt.toISOString(), expiresSeconds: ttl };
}

module.exports = { ALLOWED_MIME_TYPES, MAX_ATTACHMENT_BYTES, createDocumentAttachment, listDocumentAttachments, getDocumentAttachment, softDeleteDocumentAttachment, getSignedAttachmentUrl };
