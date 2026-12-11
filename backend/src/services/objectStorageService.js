const fs = require("fs/promises");
const path = require("path");
const crypto = require("crypto");

class LocalObjectStorage {
  constructor(root) { this.root = root; }
  async put(key, buffer) {
    const target = path.resolve(this.root, key);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, buffer);
    return { backend: "local", key };
  }
  async getSignedUrl(key, expiresSeconds = 300) {
    return { url: `/api/v1/storage/files/${encodeURIComponent(key)}?expires=${Date.now() + expiresSeconds * 1000}`, expiresSeconds };
  }
  async get(key) {
    const target = path.resolve(this.root, key);
    return fs.readFile(target).catch((error) => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
  }
}

class S3ObjectStorage {
  constructor(config) {
    const { S3Client, PutObjectCommand, GetObjectCommand } = require("@aws-sdk/client-s3");
    const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
    this.S3Client = S3Client;
    this.PutObjectCommand = PutObjectCommand;
    this.GetObjectCommand = GetObjectCommand;
    this.getSignedUrl = getSignedUrl;
    this.bucket = config.bucket;
    this.client = new S3Client({
      region: config.region,
      endpoint: config.endpoint || undefined,
      forcePathStyle: Boolean(config.forcePathStyle),
      credentials: config.accessKeyId && config.secretAccessKey ? {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      } : undefined,
    });
  }
  async put(key, buffer) {
    await this.client.send(new this.PutObjectCommand({ Bucket: this.bucket, Key: key, Body: buffer }));
    return { backend: "s3", key };
  }
  async getSignedUrl(key, expiresSeconds = 300) {
    const url = await this.getSignedUrl(this.client, new this.GetObjectCommand({ Bucket: this.bucket, Key: key }), { expiresIn: expiresSeconds });
    return { url, expiresSeconds };
  }
  async get(key) {
    const response = await this.client.send(new this.GetObjectCommand({ Bucket: this.bucket, Key: key }));
    const chunks = [];
    for await (const chunk of response.Body) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    return Buffer.concat(chunks);
  }
}

function createObjectStorage() {
  const backend = String(process.env.OBJECT_STORAGE_BACKEND || (process.env.NODE_ENV === "production" ? "s3" : "local")).toLowerCase();
  if (backend === "s3") {
    if (!process.env.S3_BUCKET) throw new Error("S3_BUCKET is required when OBJECT_STORAGE_BACKEND=s3");
    return new S3ObjectStorage({
      bucket: process.env.S3_BUCKET,
      region: process.env.S3_REGION || "us-east-1",
      endpoint: process.env.S3_ENDPOINT || undefined,
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
      accessKeyId: process.env.S3_ACCESS_KEY_ID,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
    });
  }
  return new LocalObjectStorage(process.env.ATTACHMENT_LOCAL_DIR || path.resolve(__dirname, "../../storage/attachments"));
}

async function scanAttachment(buffer, metadata = {}) {
  if (String(process.env.VIRUS_SCAN_MODE || "off").toLowerCase() === "off") {
    return { status: process.env.NODE_ENV === "production" ? "failed" : "pending", reason: "Scanner not configured" };
  }
  if (String(process.env.VIRUS_SCAN_MODE).toLowerCase() === "hook") {
    if (!process.env.VIRUS_SCAN_HOOK_URL) return { status: "failed", reason: "VIRUS_SCAN_HOOK_URL not configured" };
    const digest = crypto.createHash("sha256").update(buffer).digest("hex");
    try {
      const response = await fetch(process.env.VIRUS_SCAN_HOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(process.env.VIRUS_SCAN_HOOK_TOKEN ? { Authorization: `Bearer ${process.env.VIRUS_SCAN_HOOK_TOKEN}` } : {}) },
        body: JSON.stringify({ sha256: digest, byteSize: buffer.length, ...metadata }),
      });
      if (!response.ok) return { status: "failed", reason: `Scanner returned ${response.status}` };
      const result = await response.json().catch(() => ({}));
      if (result.clean === true) return { status: "clean" };
      if (result.infected === true) return { status: "infected", reason: result.reason || "Virus detected" };
      return { status: "failed", reason: "Scanner response did not confirm clean" };
    } catch (error) {
      return { status: "failed", reason: error.message };
    }
  }
  return { status: "failed", reason: "Unsupported scanner mode" };
}

module.exports = { createObjectStorage, scanAttachment };
