const crypto = require("crypto");
const pool = require("../db");

function mapReminder(row) {
  if (!row) return null;
  return { id: row.id, companyId: row.company_id, entityType: row.entity_type, entityId: row.entity_id,
    recipient: row.recipient, dueAt: row.due_at, subject: row.subject, message: row.message,
    channel: row.channel, status: row.status, createdAt: row.created_at };
}

async function createReminder({ companyId, entityType, entityId, recipient, dueAt, subject, message, channel = "email" }, db = pool) {
  if (!companyId || !entityType || !entityId || !recipient || !dueAt) throw new Error("companyId, entityType, entityId, recipient, and dueAt are required");
  const due = new Date(dueAt);
  if (Number.isNaN(due.getTime())) throw new Error("dueAt must be a valid date");
  const normalizedChannel = String(channel).toLowerCase();
  if (!["email", "sms"].includes(normalizedChannel)) throw new Error("channel must be email or sms");
  const result = await db.query(
    `INSERT INTO erp_notification_reminders(id, company_id, entity_type, entity_id, recipient, due_at, subject, message, channel)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
    [crypto.randomUUID(), companyId, entityType, entityId, recipient, due.toISOString(), String(subject || "Reminder"), String(message || ""), normalizedChannel],
  );
  return mapReminder(result.rows[0]);
}

async function listReminders({ companyId, status = null } = {}, db = pool) {
  if (!companyId) throw new Error("companyId is required to list reminders");
  const result = await db.query(
    "SELECT * FROM erp_notification_reminders WHERE company_id=$1 AND ($2::text IS NULL OR status=$2) ORDER BY due_at",
    [companyId, status],
  );
  return result.rows.map(mapReminder);
}

async function getDueReminders({ companyId, now = new Date() } = {}, db = pool) {
  if (!companyId) throw new Error("companyId is required to list due reminders");
  const result = await db.query(
    "SELECT * FROM erp_notification_reminders WHERE company_id=$1 AND status='pending' AND due_at <= $2 ORDER BY due_at",
    [companyId, new Date(now).toISOString()],
  );
  return result.rows.map(mapReminder);
}

async function markReminderSent(reminderId, { companyId } = {}, db = pool) {
  if (!companyId) throw new Error("companyId is required to update a reminder");
  const result = await db.query(
    "UPDATE erp_notification_reminders SET status='sent' WHERE id=$1 AND company_id=$2 AND status='pending' RETURNING *",
    [reminderId, companyId],
  );
  return mapReminder(result.rows[0]);
}

module.exports = { createReminder, listReminders, getDueReminders, markReminderSent };
