const express = require("express");
const pool = require("../../db");
const {
  authenticateErp,
  requirePermission,
  requireAnyPermission,
} = require("../../middleware/erpAuth");
const { emitEvent, EVENTS, validateWebhookUrl } = require("../../services/webhookService");
const { processImport } = require("../../services/importService");
const integration = require("../../services/integrationService");
const integrationSettings = require("../../services/integrationSettingsService");
const etimsIntegration = require("../../services/etimsIntegrationService");
const mpesa = require("../../services/mpesaService");
const notificationOutbox = require("../../services/notificationOutboxService");
const etimsItems = require("../../services/etimsItemService");
const mpesaStatements = require("../../services/mpesaStatementService");
const mpesaB2c = require("../../services/mpesaB2cService");
const { getOpsStatus } = require("../../services/opsStatusService");
const {
  listApprovalRequests,
  listApprovalWorkflows,
  persistApprovalRequest,
  getApprovalRequest,
  applyApprovalActionById,
  ensureApprovalWorkflow,
  createDelegation,
  listApprovalDelegations,
  getApprovalRequestForDocument,
} = require("../../services/approvalWorkflowService");
const {
  createDocumentAttachment,
  listDocumentAttachments,
  getDocumentAttachment,
  ALLOWED_MIME_TYPES,
} = require("../../services/documentAttachmentService");
const {
  createOrgNode,
  listOrgHierarchy,
  buildOrgTree,
  validateHierarchy,
} = require("../../services/orgHierarchyService");
const {
  createBranchDimension,
  listBranchDimensions,
  summarizeBranchBalances,
  consolidateBranchBalances,
  createBranchJournalEntry,
} = require("../../services/branchDimensionService");
const {
  createReminder,
  listReminders,
  getDueReminders,
} = require("../../services/notificationReminderService");
const { importOpeningBalance } = require("../../services/openingBalanceImportService");
const gl = require("../../services/glPostingService");
const { applyRlsScope, canAccessRecord } = require("../../services/rowLevelSecurityService");
const { logAudit } = require("../../services/auditService");

async function runAuditedMutation(req, entityType, action, mutate, auditRecord) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.company_id', $1, true)", [
      String(req.user.company_id),
    ]);
    const result = await mutate(client);
    const audit = auditRecord(result);
    await logAudit({
      companyId: req.user.company_id,
      userId: req.user.id,
      entityType,
      entityId: audit.entityId,
      action,
      newValues: audit.newValues,
      ipAddress: req.clientIp || null,
      userAgent: req.get("user-agent") || null,
      client,
    });
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

function mutationError(res, error, internalMessage) {
  const databaseFailure = typeof error?.code === "string" && /^[0-9A-Z]{5}$/.test(error.code);
  return res
    .status(databaseFailure ? 500 : 400)
    .json({ error: databaseFailure ? internalMessage : error.message });
}

const router = express.Router();
router.post("/integrations/mpesa/callback", async (req, res) => {
  try {
    const result = await mpesa.receiveMpesaCallback({
      token: req.get("x-mpesa-callback-token"),
      payload: req.body,
    });
    return res
      .status(200)
      .json({ ResultCode: 0, ResultDesc: "Callback received", request_id: result.request_id });
  } catch (error) {
    const status = error.statusCode || 400;
    return res.status(status).json({ ResultCode: 1, ResultDesc: error.message });
  }
});

router.use(authenticateErp);

router.get("/webhooks/events", (req, res) => res.json(EVENTS));

router.get(
  "/integrations/:provider/settings",
  requirePermission("foundation.view"),
  async (req, res) => {
    try {
      const settings = await integrationSettings.getIntegrationSettings({
        companyId: req.user.company_id,
        provider: req.params.provider,
        branchId: req.query.branch_id || null,
        environment: req.query.environment || "sandbox",
      });
      return res.json(
        settings || {
          provider: req.params.provider,
          provider_mode: "disabled",
          environment: "sandbox",
          public_config: {},
          policy:
            req.params.provider === "etims"
              ? { submit_on_post: "required" }
              : { b2c_enabled: false },
          has_secrets: false,
        },
      );
    } catch (error) {
      return res.status(500).json({ error: "Integration settings could not be loaded" });
    }
  },
);

router.post(
  "/integrations/:provider/production-certification",
  requirePermission("integrations.production_certify"),
  async (req, res) => {
    try {
      const certification = await integrationSettings.certifyProductionIntegration({
        companyId: req.user.company_id,
        userId: req.user.id,
        provider: req.params.provider,
        checklist: req.body?.checklist,
      });
      return res.status(201).json(certification);
    } catch (error) {
      return res.status(error.statusCode || 400).json({ error: error.message });
    }
  },
);

router.post(
  "/integrations/notifications/:provider/rotate-delivery-token",
  requirePermission("foundation.edit"),
  async (req, res) => {
    try {
      return res.status(201).json(
        await integrationSettings.rotateNotificationDeliveryToken({
          companyId: req.user.company_id,
          userId: req.user.id,
          provider: req.params.provider,
        }),
      );
    } catch (error) {
      return res
        .status(400)
        .json({ error: error.message || "Unable to rotate notification delivery token" });
    }
  },
);

router.put(
  "/integrations/:provider/settings",
  requirePermission("foundation.edit"),
  async (req, res) => {
    try {
      const body = req.body || {};
      const settings = await integrationSettings.saveIntegrationSettings({
        companyId: req.user.company_id,
        userId: req.user.id,
        branchId: body.branch_id || null,
        provider: req.params.provider,
        providerMode: body.provider_mode,
        environment: body.environment,
        publicConfig: body.public_config,
        secrets: body.secrets,
        policy: body.policy,
      });
      return res.json(settings);
    } catch (error) {
      return res.status(error.statusCode || 400).json({ error: error.message });
    }
  },
);

router.post(
  "/integrations/mpesa/rotate-callback-token",
  requirePermission("foundation.edit"),
  async (req, res) => {
    try {
      const result = await integrationSettings.rotateMpesaCallbackToken({
        companyId: req.user.company_id,
        userId: req.user.id,
        branchId: req.body?.branch_id || null,
      });
      return res.status(201).json(result);
    } catch (error) {
      return res.status(error.statusCode || 400).json({ error: error.message });
    }
  },
);

router.post(
  "/integrations/etims/initialize",
  requirePermission("foundation.edit"),
  async (req, res) => {
    try {
      const result = await etimsIntegration.initializeEtimsDevice({
        companyId: req.user.company_id,
        userId: req.user.id,
        branchId: req.body?.branch_id || null,
      });
      return res.json(result);
    } catch (error) {
      return res.status(error.statusCode || 400).json({ error: error.message });
    }
  },
);

router.post(
  "/integrations/etims/test-connection",
  requirePermission("foundation.view"),
  async (req, res) => {
    try {
      return res.json(
        await etimsIntegration.testEtimsConnection({
          companyId: req.user.company_id,
          branchId: req.body?.branch_id || null,
        }),
      );
    } catch (error) {
      return res.status(502).json({ error: error.message });
    }
  },
);

router.post(
  "/integrations/etims/reference-data/refresh",
  requirePermission("foundation.edit"),
  async (req, res) => {
    try {
      return res.json(
        await etimsItems.refreshEtimsReferenceData({
          companyId: req.user.company_id,
          branchId: req.body?.branch_id || null,
          lastReqDt: req.body?.last_req_dt || null,
        }),
      );
    } catch (error) {
      return res
        .status(400)
        .json({ error: error.message || "Unable to refresh KRA eTIMS reference data" });
    }
  },
);

router.get(
  "/integrations/etims/reference-data/status",
  requirePermission("foundation.view"),
  async (req, res) => {
    try {
      return res.json({
        lists: await etimsItems.listEtimsReferenceSyncStatus({ companyId: req.user.company_id }),
      });
    } catch (error) {
      return res
        .status(400)
        .json({ error: error.message || "Unable to load eTIMS reference status" });
    }
  },
);

router.post(
  "/integrations/etims/items/register",
  requirePermission("master_data.edit"),
  async (req, res) => {
    try {
      const result = await etimsItems.enqueueEtimsItemRegistrations({
        companyId: req.user.company_id,
        userId: req.user.id,
        itemIds: Array.isArray(req.body?.item_ids) ? req.body.item_ids : null,
        dryRun: req.body?.dry_run === true,
      });
      return res.status(req.body?.dry_run ? 200 : 202).json(result);
    } catch (error) {
      return res
        .status(400)
        .json({ error: error.message || "Unable to prepare eTIMS item registration" });
    }
  },
);

router.get("/webhooks", requirePermission("foundation.view"), async (req, res) => {
  const result = await pool.query(
    "SELECT id, name, url, events, is_active, created_at FROM erp_webhook_subscriptions WHERE company_id = $1 AND is_deleted = FALSE",
    [req.user.company_id],
  );
  return res.json(result.rows);
});

router.post("/webhooks", requirePermission("foundation.edit"), async (req, res) => {
  const { name, url, secret, events } = req.body || {};
  if (!name || !url || !events?.length)
    return res.status(400).json({ error: "name, url, events required" });
  try {
    await validateWebhookUrl(url);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
  const result = await pool.query(
    `INSERT INTO erp_webhook_subscriptions (company_id, name, url, secret, events, created_by)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, name, url, events, is_active`,
    [req.user.company_id, name, url, secret, events, req.user.id],
  );
  return res.status(201).json(result.rows[0]);
});

router.post("/webhooks/test", requirePermission("foundation.edit"), async (req, res) => {
  const result = await emitEvent({
    companyId: req.user.company_id,
    eventType: req.body?.event || "invoice.posted",
    payload: req.body?.payload || { test: true },
  });
  return res.json(result);
});

router.get(
  "/approvals/workflows",
  requireAnyPermission("approvals.view", "foundation.view"),
  async (req, res) => {
    try {
      return res.json(await listApprovalWorkflows(req.user.company_id));
    } catch (_error) {
      return res.status(500).json({ error: "Approval workflows could not be loaded" });
    }
  },
);

router.put(
  "/approvals/workflows/:documentType",
  requirePermission("foundation.edit"),
  async (req, res) => {
    const { name, steps } = req.body || {};
    if (!name || !Array.isArray(steps) || steps.length === 0) {
      return res.status(400).json({ error: "name and at least one approval step are required" });
    }
    try {
      const workflow = await runAuditedMutation(
        req,
        "approval_workflow",
        "updated",
        (client) =>
          ensureApprovalWorkflow(
            {
              companyId: req.user.company_id,
              documentType: req.params.documentType,
              name,
              steps,
            },
            client,
          ),
        (record) => ({
          entityId: record.id,
          newValues: { documentType: req.params.documentType, name, stepCount: steps.length },
        }),
      );
      return res.json(workflow);
    } catch (error) {
      return mutationError(res, error, "Approval workflow could not be saved");
    }
  },
);

router.get("/approvals/delegations", requirePermission("approvals.view"), async (req, res) => {
  try {
    return res.json(
      await listApprovalDelegations({ companyId: req.user.company_id, userId: req.user.id }),
    );
  } catch (_error) {
    return res.status(500).json({ error: "Approval delegations could not be loaded" });
  }
});

router.post("/approvals/delegations", requirePermission("approvals.create"), async (req, res) => {
  const { toUserId, startsAt, endsAt, documentTypes } = req.body || {};
  try {
    const delegation = await runAuditedMutation(
      req,
      "approval_delegation",
      "created",
      (client) =>
        createDelegation(
          {
            companyId: req.user.company_id,
            fromUserId: req.user.id,
            toUserId,
            startsAt,
            endsAt,
            documentTypes: documentTypes || [],
          },
          client,
        ),
      (record) => ({
        entityId: record.id,
        newValues: {
          toUserId: record.to_user_id,
          startsAt,
          endsAt,
          documentTypes: documentTypes || [],
        },
      }),
    );
    return res.status(201).json(delegation);
  } catch (error) {
    return mutationError(res, error, "Approval delegation could not be created");
  }
});

router.get("/approvals/requests", requirePermission("approvals.view"), async (req, res) => {
  try {
    return res.json(
      await listApprovalRequests({
        companyId: req.user.company_id,
        actor: {
          id: req.user.id,
          role: req.user.role,
          position: req.user.position,
          email: req.user.email,
        },
        view: req.query.view || "all",
      }),
    );
  } catch (error) {
    return res.status(500).json({ error: "Approval requests could not be loaded" });
  }
});

router.post("/approvals/requests", requirePermission("approvals.create"), async (req, res) => {
  const { documentType, documentId, amount } = req.body || {};
  if (!documentType || !documentId) {
    return res.status(400).json({ error: "documentType and documentId are required" });
  }

  try {
    const request = await runAuditedMutation(
      req,
      "approval_request",
      "created",
      (client) =>
        persistApprovalRequest(
          {
            companyId: req.user.company_id,
            documentType,
            documentId,
            requestedBy: req.user.id,
            amount: Number(amount || 0),
          },
          client,
        ),
      (record) => ({
        entityId: record.id,
        newValues: { documentType, documentId, status: record.status },
      }),
    );
    return res.status(201).json(request);
  } catch (error) {
    return res.status(error.statusCode || 400).json({ error: error.message });
  }
});

router.get("/approvals/requests/:id", requirePermission("approvals.view"), async (req, res) => {
  try {
    const request = await getApprovalRequest(req.params.id, { companyId: req.user.company_id });
    if (!request) return res.status(404).json({ error: "Approval request not found" });
    return res.json(request);
  } catch (_error) {
    return res.status(500).json({ error: "Approval request could not be loaded" });
  }
});

router.get(
  "/documents/:documentType/:documentId/approval-history",
  requirePermission("documents.view"),
  async (req, res) => {
    try {
      const request = await getApprovalRequestForDocument({
        companyId: req.user.company_id,
        documentType: req.params.documentType,
        documentId: req.params.documentId,
      });
      return res.json(request || null);
    } catch (error) {
      return res.status(error.statusCode || 400).json({ error: error.message });
    }
  },
);

router.get("/production/restore-drills", requirePermission("foundation.view"), async (req, res) => {
  const result = await pool.query(
    `SELECT * FROM erp_p7_restore_drills WHERE company_id=$1 ORDER BY started_at DESC`,
    [req.user.company_id],
  );
  return res.json(result.rows);
});

router.post("/production/restore-drills", requirePermission("foundation.edit"), async (req, res) => {
  const name = String(req.body?.drill_name || "").trim();
  if (!name) return res.status(400).json({ error: "Restore drill name is required" });
  const result = await pool.query(
    `INSERT INTO erp_p7_restore_drills
     (company_id,drill_name,backup_path,restore_environment,started_at,completed_at,status,
      restore_duration_seconds,recovery_objectives,evidence_url,created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [req.user.company_id,name,req.body?.backup_path||null,req.body?.restore_environment||"staging",
      req.body?.started_at||new Date().toISOString(),req.body?.completed_at||null,
      req.body?.status||"planned",req.body?.restore_duration_seconds||null,
      req.body?.recovery_objectives||null,req.body?.evidence_url||null,req.user.id],
  );
  return res.status(201).json(result.rows[0]);
});

router.get("/production/uat-signoffs", requirePermission("foundation.view"), async (req, res) => {
  const result = await pool.query(
    `SELECT * FROM erp_p7_uat_signoffs WHERE company_id=$1 ORDER BY module_code,role_name`,
    [req.user.company_id],
  );
  return res.json(result.rows);
});

router.post("/production/uat-signoffs", requirePermission("foundation.edit"), async (req, res) => {
  const { module_code, role_name, signer_name } = req.body || {};
  if (!module_code || !role_name || !signer_name) {
    return res.status(400).json({ error: "Module, role and signer are required" });
  }
  const result = await pool.query(
    `INSERT INTO erp_p7_uat_signoffs
     (company_id,module_code,role_name,signer_name,signed_at,status,evidence_url,exceptions)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [req.user.company_id,module_code,role_name,signer_name,
      req.body.status==="signed"?new Date().toISOString():null,
      req.body.status||"pending",req.body.evidence_url||null,req.body.exceptions||null],
  );
  return res.status(201).json(result.rows[0]);
});

router.get("/production/load-test-runs", requirePermission("foundation.view"), async (req, res) => {
  const result = await pool.query(
    `SELECT * FROM erp_p7_load_test_runs WHERE company_id=$1 ORDER BY created_at DESC`,
    [req.user.company_id],
  );
  return res.json(result.rows);
});

router.post("/production/load-test-runs", requirePermission("foundation.edit"), async (req, res) => {
  const required = ["run_name","scenario"];
  if (required.some((key) => !String(req.body?.[key] || "").trim())) {
    return res.status(400).json({ error: "Run name and scenario are required" });
  }
  const result = await pool.query(
    `INSERT INTO erp_p7_load_test_runs
     (company_id,run_name,scenario,virtual_users,duration_seconds,p95_ms,rps,error_rate_percent,status,evidence_url,created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [req.user.company_id,req.body.run_name,req.body.scenario,Number(req.body.virtual_users||1),
      Number(req.body.duration_seconds||1),req.body.p95_ms||null,req.body.rps||null,
      req.body.error_rate_percent||null,req.body.status||"planned",req.body.evidence_url||null,req.user.id],
  );
  return res.status(201).json(result.rows[0]);
});

router.post("/privacy/data-subject-requests", requirePermission("foundation.edit"), async (req, res) => {
  const types = ["export","erasure","restriction","correction","objection"];
  if (!req.body?.subject_reference || !types.includes(String(req.body?.request_type))) {
    return res.status(400).json({ error:"Subject reference and valid request type are required" });
  }
  const result = await pool.query(
    `INSERT INTO erp_p7_data_subject_requests
     (company_id,subject_type,subject_reference,request_type,status,due_at,response_url,created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [req.user.company_id,req.body.subject_type||"employee",req.body.subject_reference,
      req.body.request_type,req.body.status||"received",req.body.due_at||null,
      req.body.response_url||null,req.user.id],
  );
  return res.status(201).json(result.rows[0]);
});

router.post("/privacy/breach-records", requirePermission("foundation.edit"), async (req, res) => {
  if (!req.body?.incident_no || !req.body?.description || !req.body?.discovered_at) {
    return res.status(400).json({ error:"Incident number, description and discovery time are required" });
  }
  const result = await pool.query(
    `INSERT INTO erp_p7_breach_records
     (company_id,incident_no,discovered_at,description,affected_data,severity,
      commissioner_notification_required,commissioner_notified_at,status,created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [req.user.company_id,req.body.incident_no,req.body.discovered_at,req.body.description,
      req.body.affected_data||null,req.body.severity||"medium",
      req.body.commissioner_notification_required||null,req.body.commissioner_notified_at||null,
      req.body.status||"open",req.user.id],
  );
  return res.status(201).json(result.rows[0]);
});

router.get(
  "/documents/:documentType/:documentId/attachments",
  requirePermission("documents.view"),
  async (req, res) => {
    try {
      return res.json(
        await listDocumentAttachments({
          companyId: req.user.company_id,
          documentType: req.params.documentType,
          documentId: req.params.documentId,
        }),
      );
    } catch (error) {
      return mutationError(res, error, "Approval request could not be created");
    }
  },
);

router.post(
  "/documents/:documentType/:documentId/attachments",
  requirePermission("documents.create"),
  async (req, res) => {
    const { fileName, contentType, byteSize, sha256, metadata, blob } = req.body || {};
    if (!fileName || !contentType || !blob) {
      return res.status(400).json({ error: "fileName, contentType, and blob are required" });
    }
    if (!ALLOWED_MIME_TYPES.has(String(contentType))) {
      return res.status(400).json({ error: "Attachment content type is not allowed" });
    }

    try {
      const attachment = await runAuditedMutation(
        req,
        "document_attachment",
        "uploaded",
        (client) =>
          createDocumentAttachment(
            {
              companyId: req.user.company_id,
              documentType: req.params.documentType,
              documentId: req.params.documentId,
              fileName,
              contentType,
              byteSize: Number(byteSize ?? 0),
              sha256,
              uploadedBy: req.user.id,
              metadata: metadata || {},
              blob,
            },
            client,
          ),
        (record) => ({
          entityId: record.id,
          newValues: {
            documentType: req.params.documentType,
            documentId: req.params.documentId,
            sha256: record.sha256,
          },
        }),
      );
      return res.status(201).json(attachment);
    } catch (error) {
      return mutationError(res, error, "Attachment could not be stored");
    }
  },
);

router.delete(
  "/documents/:documentType/:documentId/attachments/:attachmentId",
  requirePermission("documents.create"),
  async (req, res) => {
    try {
      const attachment = await runAuditedMutation(
        req,
        "document_attachment",
        "deleted",
        (client) =>
          require("../../services/documentAttachmentService").softDeleteDocumentAttachment(
            {
              companyId: req.user.company_id,
              documentType: req.params.documentType,
              documentId: req.params.documentId,
              attachmentId: req.params.attachmentId,
              deletedBy: req.user.id,
            },
            client,
          ),
        (record) => ({ entityId: record?.id, newValues: { deleted: true } }),
      );
      if (!attachment) return res.status(404).json({ error: "Attachment not found" });
      return res.json(attachment);
    } catch (error) {
      return mutationError(res, error, "Attachment could not be deleted");
    }
  },
);

router.post(
  "/documents/:documentType/:documentId/attachments/:attachmentId/signed-url",
  requirePermission("documents.view"),
  async (req, res) => {
    try {
      const signed =
        await require("../../services/documentAttachmentService").getSignedAttachmentUrl({
          companyId: req.user.company_id,
          attachmentId: req.params.attachmentId,
          ttlSeconds: req.body?.ttl_seconds,
        });
      return res.json(signed);
    } catch (error) {
      return mutationError(res, error, "Signed URL could not be created");
    }
  },
);

router.get(
  "/documents/:documentType/:documentId/attachments/:attachmentId",
  requirePermission("documents.view"),
  async (req, res) => {
    try {
      const attachment = await getDocumentAttachment({
        companyId: req.user.company_id,
        documentType: req.params.documentType,
        documentId: req.params.documentId,
        attachmentId: req.params.attachmentId,
      });
      if (!attachment) return res.status(404).json({ error: "Attachment not found" });
      return res.json(attachment);
    } catch (_error) {
      return res.status(500).json({ error: "Attachment could not be loaded" });
    }
  },
);

router.get(
  "/documents/:documentType/:documentId/attachments/:attachmentId/download",
  requirePermission("documents.view"),
  async (req, res) => {
    try {
      const attachment = await getDocumentAttachment({
        companyId: req.user.company_id,
        documentType: req.params.documentType,
        documentId: req.params.documentId,
        attachmentId: req.params.attachmentId,
      });
      if (!attachment) return res.status(404).json({ error: "Attachment not found" });
      if (!attachment.fileData)
        return res.status(410).json({ error: "Attachment binary is no longer available" });
      res.setHeader("Content-Type", String(attachment.contentType));
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${String(attachment.fileName).replace(/["\r\n]/g, "_")}"`,
      );
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "private, no-store");
      return res.send(attachment.fileData);
    } catch (_error) {
      return res.status(500).json({ error: "Attachment could not be downloaded" });
    }
  },
);

router.post(
  "/approvals/requests/:id/actions",
  requirePermission("approvals.approve"),
  async (req, res) => {
    const { action, comment } = req.body || {};
    if (!action) {
      return res.status(400).json({ error: "action is required" });
    }

    try {
      const request = await runAuditedMutation(
        req,
        "approval_request",
        action,
        (client) =>
          applyApprovalActionById(
            req.params.id,
            action,
            {
              id: req.user.id,
              role: req.user.role,
              position: req.user.position,
              email: req.user.email,
            },
            {
              comment,
              companyId: req.user.company_id,
              delegateToUserId: req.body?.delegateToUserId,
              startsAt: req.body?.startsAt,
              endsAt: req.body?.endsAt,
            },
            client,
          ),
        (record) => ({
          entityId: record.id,
          newValues: { status: record.status, currentStep: record.currentStep },
        }),
      );
      return res.json(request);
    } catch (error) {
      return mutationError(res, error, "Approval action could not be stored");
    }
  },
);

router.get("/org-hierarchy", requirePermission("org.view"), async (req, res) => {
  try {
    return res.json({
      companyId: req.user.company_id,
      tree: await buildOrgTree(req.user.company_id),
      validation: await validateHierarchy(req.user.company_id),
    });
  } catch (_error) {
    return res.status(500).json({ error: "Organization hierarchy could not be loaded" });
  }
});

router.post("/org-hierarchy", requirePermission("org.manage"), async (req, res) => {
  try {
    const node = await runAuditedMutation(
      req,
      "org_hierarchy_node",
      "created",
      (client) =>
        createOrgNode(
          {
            companyId: req.user.company_id,
            name: req.body?.name,
            type: req.body?.type,
            parentId: req.body?.parent_id || null,
            branchId: req.body?.branch_id || null,
            metadata: req.body?.metadata || {},
          },
          client,
        ),
      (record) => ({
        entityId: record.id,
        newValues: { name: record.name, type: record.type, parentId: record.parentId },
      }),
    );
    return res.status(201).json(node);
  } catch (error) {
    return mutationError(res, error, "Organization hierarchy node could not be stored");
  }
});

router.get("/org/departments", requirePermission("hr.view"), async (req, res) => {
  const result = await pool.query(
    "SELECT * FROM erp_org_departments WHERE company_id=$1 ORDER BY name",
    [req.user.company_id],
  );
  return res.json(result.rows);
});

router.post("/org/departments", requirePermission("hr.create"), async (req, res) => {
  const code = String(req.body?.code || "").trim();
  const name = String(req.body?.name || "").trim();
  if (!code || !name) return res.status(400).json({ error: "Department code and name are required" });
  const result = await pool.query(
    `INSERT INTO erp_org_departments (company_id,parent_id,code,name,description,status,created_by)
     VALUES ($1,$2,$3,$4,$5,'active',$6)
     ON CONFLICT (company_id,code) DO UPDATE SET name=EXCLUDED.name,description=EXCLUDED.description,
       parent_id=EXCLUDED.parent_id,updated_at=NOW()
     RETURNING *`,
    [req.user.company_id, req.body?.parent_id || null, code, name, req.body?.description || null, req.user.id],
  );
  return res.status(201).json(result.rows[0]);
});

router.get("/org/positions", requirePermission("hr.view"), async (req, res) => {
  const result = await pool.query(
    `SELECT p.*,d.name AS department_name,g.name AS grade_name
     FROM erp_org_positions p
     LEFT JOIN erp_org_departments d ON d.id=p.department_id AND d.company_id=p.company_id
     LEFT JOIN erp_org_grades g ON g.id=p.grade_id AND g.company_id=p.company_id
     WHERE p.company_id=$1 AND p.status<> 'closed' ORDER BY p.title`,
    [req.user.company_id],
  );
  return res.json(result.rows);
});

router.post("/org/positions", requirePermission("hr.create"), async (req, res) => {
  const code = String(req.body?.code || "").trim();
  const title = String(req.body?.title || "").trim();
  if (!code || !title) return res.status(400).json({ error: "Position code and title are required" });
  const result = await pool.query(
    `INSERT INTO erp_org_positions
       (company_id,department_id,code,title,grade_id,reports_to,status,headcount_budget,filled_count,cost_centre_id,created_by)
     VALUES ($1,$2,$3,$4,$5,$6,'active',$7,$8,$9,$10)
     ON CONFLICT (company_id,code) DO UPDATE SET title=EXCLUDED.title,department_id=EXCLUDED.department_id,
       grade_id=EXCLUDED.grade_id,reports_to=EXCLUDED.reports_to,headcount_budget=EXCLUDED.headcount_budget,
       filled_count=EXCLUDED.filled_count,cost_centre_id=EXCLUDED.cost_centre_id,updated_at=NOW()
     RETURNING *`,
    [req.user.company_id, req.body?.department_id || null, code, title, req.body?.grade_id || null,
      req.body?.reports_to || null, Number(req.body?.headcount_budget || 1),
      Number(req.body?.filled_count || 0), req.body?.cost_centre_id || null, req.user.id],
  );
  return res.status(201).json(result.rows[0]);
});

router.get("/org/grades", requirePermission("hr.view"), async (req, res) => {
  const result = await pool.query(
    "SELECT * FROM erp_org_grades WHERE company_id=$1 AND active=TRUE ORDER BY minimum_salary",
    [req.user.company_id],
  );
  return res.json(result.rows);
});

router.post("/org/grades", requirePermission("hr.create"), async (req, res) => {
  const code = String(req.body?.code || "").trim();
  const name = String(req.body?.name || "").trim();
  if (!code || !name) return res.status(400).json({ error: "Grade code and name are required" });
  const result = await pool.query(
    `INSERT INTO erp_org_grades (company_id,code,name,minimum_salary,maximum_salary,active)
     VALUES ($1,$2,$3,$4,$5,TRUE)
     ON CONFLICT (company_id,code) DO UPDATE SET name=EXCLUDED.name,
       minimum_salary=EXCLUDED.minimum_salary,maximum_salary=EXCLUDED.maximum_salary,active=TRUE
     RETURNING *`,
    [req.user.company_id, code, name, Number(req.body?.minimum_salary || req.body?.min_salary || 0),
      Number(req.body?.maximum_salary || req.body?.max_salary || 0)],
  );
  return res.status(201).json(result.rows[0]);
});

router.get("/org/cost-centres", requirePermission("finance.view"), async (req, res) => {
  const result = await pool.query(
    "SELECT * FROM erp_cost_centres WHERE company_id=$1 AND active=TRUE ORDER BY code",
    [req.user.company_id],
  );
  return res.json(result.rows);
});

router.post("/org/cost-centres", requirePermission("finance.branch.manage"), async (req, res) => {
  const code = String(req.body?.code || "").trim();
  const name = String(req.body?.name || "").trim();
  if (!code || !name) return res.status(400).json({ error: "Cost-centre code and name are required" });
  const result = await pool.query(
    `INSERT INTO erp_cost_centres (company_id,code,name,department_id,active)
     VALUES ($1,$2,$3,$4,TRUE)
     ON CONFLICT (company_id,code) DO UPDATE SET name=EXCLUDED.name,department_id=EXCLUDED.department_id,active=TRUE
     RETURNING *`,
    [req.user.company_id, code, name, req.body?.department_id || null],
  );
  return res.status(201).json(result.rows[0]);
});

router.get("/branch-dimensions", requirePermission("finance.view"), async (req, res) => {
  try {
    return res.json(await listBranchDimensions(req.user.company_id));
  } catch (_error) {
    return res.status(500).json({ error: "Branch dimensions could not be loaded" });
  }
});

router.post("/branch-dimensions", requirePermission("finance.branch.manage"), async (req, res) => {
  try {
    const branch = await runAuditedMutation(
      req,
      "branch_dimension",
      "upserted",
      (client) =>
        createBranchDimension(
          {
            companyId: req.user.company_id,
            branchId: req.body?.branch_id,
            branchName: req.body?.branch_name,
            currency: req.body?.currency || "KES",
            allowedAccounts: req.body?.allowed_accounts || [],
          },
          client,
        ),
      (record) => ({
        entityId: record.branchId,
        newValues: { branchName: record.branchName, currency: record.currency },
      }),
    );
    return res.status(201).json(branch);
  } catch (error) {
    return mutationError(res, error, "Branch dimension could not be stored");
  }
});

router.post("/branch-dimensions/consolidate", requirePermission("finance.view"), (req, res) => {
  try {
    const result = consolidateBranchBalances(
      Array.isArray(req.body?.entries) ? req.body.entries : [],
    );
    return res.json(result);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

router.get("/reminders", requirePermission("notifications.view"), async (req, res) => {
  try {
    return res.json(
      await listReminders({ companyId: req.user.company_id, status: req.query?.status || null }),
    );
  } catch (_error) {
    return res.status(500).json({ error: "Reminders could not be loaded" });
  }
});

router.post("/reminders", requirePermission("notifications.create"), async (req, res) => {
  try {
    const reminder = await runAuditedMutation(
      req,
      "notification_reminder",
      "created",
      (client) =>
        createReminder(
          {
            companyId: req.user.company_id,
            entityType: req.body?.entity_type,
            entityId: req.body?.entity_id,
            recipient: req.body?.recipient,
            dueAt: req.body?.due_at,
            subject: req.body?.subject,
            message: req.body?.message,
            channel: req.body?.channel || "email",
          },
          client,
        ),
      (record) => ({
        entityId: record.id,
        newValues: {
          entityType: record.entityType,
          entityId: record.entityId,
          dueAt: record.dueAt,
          channel: record.channel,
        },
      }),
    );
    return res.status(201).json(reminder);
  } catch (error) {
    return mutationError(res, error, "Reminder could not be stored");
  }
});

router.get("/reminders/due", requirePermission("notifications.view"), async (req, res) => {
  try {
    return res.json(
      await getDueReminders({
        companyId: req.user.company_id,
        now: req.query?.now || new Date().toISOString(),
      }),
    );
  } catch (_error) {
    return res.status(500).json({ error: "Due reminders could not be loaded" });
  }
});

router.get("/notifications", requirePermission("notifications.view"), async (req, res) => {
  try {
    const unreadOnly = String(req.query?.unread || "false").toLowerCase() === "true";
    const result = await pool.query(
      `SELECT * FROM erp_notifications
       WHERE company_id=$1 AND user_id=$2
         AND ($3::boolean=FALSE OR unread=TRUE)
       ORDER BY created_at DESC LIMIT 100`,
      [req.user.company_id, req.user.id, unreadOnly],
    );
    const unread = await pool.query(
      `SELECT COUNT(*)::int AS count FROM erp_notifications
       WHERE company_id=$1 AND user_id=$2 AND unread=TRUE`,
      [req.user.company_id, req.user.id],
    );
    return res.json({ notifications: result.rows, unread_count: Number(unread.rows[0].count) });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Notifications could not be loaded" });
  }
});

router.post("/notifications/:id/read", requirePermission("notifications.view"), async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE erp_notifications SET unread=FALSE,read_at=NOW()
       WHERE company_id=$1 AND user_id=$2 AND id=$3 AND unread=TRUE
       RETURNING *`,
      [req.user.company_id, req.user.id, req.params.id],
    );
    return result.rowCount ? res.json(result.rows[0]) : res.status(404).json({ error: "Notification not found" });
  } catch (error) {
    return res.status(400).json({ error: error.message || "Notification could not be marked read" });
  }
});

router.get("/notifications/preferences", requirePermission("notifications.view"), async (req, res) => {
  const result = await pool.query(
    "SELECT notification_preferences FROM erp_user_profiles WHERE user_id=$1 AND company_id=$2",
    [req.user.id, req.user.company_id],
  );
  return res.json(result.rows[0]?.notification_preferences || {});
});

router.put("/notifications/preferences", requirePermission("notifications.view"), async (req, res) => {
  const prefs = req.body && typeof req.body === "object" ? req.body : {};
  const result = await pool.query(
    `INSERT INTO erp_user_profiles (company_id,user_id,notification_preferences)
     VALUES ($2,$1,$3::jsonb)
     ON CONFLICT (user_id) DO UPDATE SET notification_preferences=EXCLUDED.notification_preferences,updated_at=NOW()
     RETURNING notification_preferences`,
    [req.user.id, req.user.company_id, JSON.stringify(prefs)],
  );
  if (!result.rowCount) return res.status(404).json({ error: "User not found" });
  return res.json(result.rows[0].notification_preferences);
});

router.get("/imports/jobs", requirePermission("master_data.view"), async (req, res) => {
  const result = await pool.query(
    `SELECT * FROM erp_import_jobs
     WHERE company_id=$1
     ORDER BY created_at DESC LIMIT 100`,
    [req.user.company_id],
  );
  return res.json(result.rows);
});

router.post("/imports/jobs", requirePermission("master_data.create"), async (req, res) => {
  const entityType = String(req.body?.import_type || req.body?.entity_type || "").trim();
  const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
  if (!entityType) return res.status(400).json({ error: "import_type is required" });
  try {
    const result = await processImport({
      companyId: req.user.company_id,
      userId: req.user.id,
      entityType,
      rows,
      fileName: req.body?.source_file || req.body?.file_name || null,
      dryRun: req.body?.dry_run === true,
    });
    return res.status(req.body?.dry_run === true ? 200 : 201).json(result);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

router.post("/imports/jobs/:id/rollback", requirePermission("master_data.create"), async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const job = await client.query(
      "SELECT * FROM erp_import_jobs WHERE id=$1 AND company_id=$2 FOR UPDATE",
      [req.params.id, req.user.company_id],
    );
    if (!job.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Import job not found" });
    }
    if (job.rows[0].status === "rolled_back") {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "Import job has already been rolled back" });
    }
    const importType = job.rows[0].import_type || job.rows[0].entity_type;
    const report = job.rows[0].report || {};
    const touchedIds = Array.isArray(report.touched_ids) ? report.touched_ids : [];
    const rollbackTable = {
      customers: "erp_customers",
      items: "erp_items",
      attendance: "erp_attendance",
    }[String(importType)];
    if (rollbackTable && touchedIds.length) {
      await client.query(
        `DELETE FROM ${rollbackTable} WHERE company_id=$1 AND id=ANY($2::uuid[])`,
        [req.user.company_id, touchedIds],
      );
    }
    await client.query(
      `UPDATE erp_import_jobs SET status='rolled_back',rolled_back_at=NOW(),updated_at=NOW()
       WHERE id=$1 AND company_id=$2`,
      [req.params.id, req.user.company_id],
    );
    await client.query("COMMIT");
    return res.json({ ok: true, job_id: req.params.id, status: "rolled_back" });
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(400).json({ error: error.message });
  } finally {
    client.release();
  }
});

router.post("/opening-balances/import", requirePermission("finance.edit"), async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = importOpeningBalance({
      companyId: req.user.company_id,
      rows: req.body?.rows || [],
    });
    const lines = [];
    for (const entry of result.entries) {
      const account = await client.query(
        `SELECT id FROM erp_chart_of_accounts
         WHERE company_id=$1 AND account_code=$2 AND is_active=TRUE
           AND is_postable=TRUE AND is_deleted=FALSE`,
        [req.user.company_id, entry.accountCode],
      );
      if (!account.rowCount) throw new Error(`Opening-balance account ${entry.accountCode} was not found`);
      lines.push({
        account_id: account.rows[0].id,
        debit: entry.debit,
        credit: entry.credit,
        description: "Opening balance import",
        cost_centre: null,
        department: null,
      });
    }
    const journal = await gl.createJournalInTransaction(client, {
      companyId: req.user.company_id,
      userId: req.user.id,
      entryDate: req.body?.entry_date || new Date().toISOString().slice(0, 10),
      journalType: "opening",
      source: "opening_balance_import",
      referenceNo: req.body?.reference_no || "OPENING-BALANCE",
      description: "Opening balance import",
      lines,
      branchId: req.body?.branch_id || null,
    });
    await gl.postJournalInTransaction(client, {
      journalId: journal.id,
      companyId: req.user.company_id,
      userId: req.user.id,
    });
    await client.query("COMMIT");
    return res.status(201).json({ ...result, journal_id: journal.id });
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(400).json({ error: error.message });
  } finally {
    client.release();
  }
});

router.post("/rls/access-check", requirePermission("foundation.view"), (req, res) => {
  try {
    const record = req.body?.record || {};
    const scope = req.body?.scope || {
      companyId: req.user.company_id,
      branchId: req.body?.branch_id || null,
      allowedBranches: req.body?.allowed_branches || [],
      role: req.body?.role || req.user.role,
    };
    return res.json({
      allowed: canAccessRecord(record, scope),
      filtered: applyRlsScope(
        Array.isArray(req.body?.records) ? req.body.records : [record],
        scope,
      ),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

router.post("/import", requirePermission("master_data.create"), async (req, res) => {
  const { entity_type, rows, file_name } = req.body || {};
  if (!entity_type || !Array.isArray(rows))
    return res.status(400).json({ error: "entity_type and rows required" });
  try {
    const result = await processImport({
      companyId: req.user.company_id,
      userId: req.user.id,
      entityType: entity_type,
      rows,
      fileName: file_name,
      dryRun: req.body?.dry_run === true,
    });
    return res.status(201).json(result);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.get("/import/:id", requirePermission("master_data.view"), async (req, res) => {
  const result = await pool.query(
    "SELECT * FROM erp_import_jobs WHERE id = $1 AND company_id = $2",
    [req.params.id, req.user.company_id],
  );
  if (!result.rowCount) return res.status(404).json({ error: "Not found" });
  return res.json(result.rows[0]);
});

router.post(
  "/integrations/etims/invoices/:invoiceId/submit",
  requirePermission("sales.invoice.post"),
  async (req, res) => {
    try {
      const result = await integration.queueEtimsInvoice({
        companyId: req.user.company_id,
        userId: req.user.id,
        invoiceId: req.params.invoiceId,
      });
      return res.status(result.queued ? 202 : 200).json(result);
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
  },
);

router.get(
  "/integrations/etims/exceptions",
  requirePermission("foundation.view"),
  async (req, res) => {
    try {
      const submissions = await integration.getEtimsExceptions({
        companyId: req.user.company_id,
        limit: req.query.limit,
      });
      return res.json({ submissions });
    } catch (error) {
      return res.status(400).json({ error: error.message || "Unable to load eTIMS exceptions" });
    }
  },
);

router.get("/integrations/exceptions", requirePermission("reports.view"), async (req, res) => {
  try {
    return res.json({
      exceptions: await integration.getEtimsExceptions({
        companyId: req.user.company_id,
        limit: req.query.limit,
      }),
    });
  } catch (error) {
    return res
      .status(400)
      .json({ error: error.message || "Unable to load integration exceptions" });
  }
});

router.post(
  "/integrations/etims/events/:id/retry",
  requirePermission("integrations.retry"),
  async (req, res) => {
    try {
      return res.json(
        await integration.retryEtimsEvent({
          companyId: req.user.company_id,
          userId: req.user.id,
          eventId: req.params.id,
        }),
      );
    } catch (error) {
      return res.status(400).json({ error: error.message || "Unable to retry eTIMS event" });
    }
  },
);

router.post(
  "/integrations/etims/invoices/:id/retry",
  requirePermission("integrations.retry"),
  async (req, res) => {
    try {
      return res.json(
        await integration.retryEtimsInvoice({
          companyId: req.user.company_id,
          invoiceId: req.params.id,
          userId: req.user.id,
        }),
      );
    } catch (error) {
      return res.status(400).json({ error: error.message || "Unable to retry eTIMS invoice" });
    }
  },
);

router.get(
  "/integrations/etims/invoices/:invoiceId",
  requirePermission("sales.view"),
  async (req, res) => {
    const submission = await integration.getEtimsSubmission({
      companyId: req.user.company_id,
      invoiceId: req.params.invoiceId,
    });
    if (!submission)
      return res.status(404).json({ error: "eTIMS submission not found for this invoice" });
    return res.json(submission);
  },
);

router.post(
  "/integrations/mpesa/invoices/:invoiceId/stk-push",
  requirePermission("sales.receipt.create"),
  async (req, res) => {
    try {
      const result = await mpesa.createStkRequest({
        companyId: req.user.company_id,
        userId: req.user.id,
        invoiceId: req.params.invoiceId,
        phone: req.body?.phone,
        amount: req.body?.amount,
        idempotencyKey: req.get("idempotency-key") || req.body?.idempotency_key,
      });
      return res.status(result.status === "pending" ? 202 : 200).json(result);
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
  },
);

router.get(
  "/integrations/mpesa/requests/:id",
  requirePermission("sales.view"),
  async (req, res) => {
    const request = await mpesa.getMpesaPaymentRequest({
      companyId: req.user.company_id,
      requestId: req.params.id,
    });
    if (!request) return res.status(404).json({ error: "M-Pesa payment request not found" });
    return res.json(request);
  },
);

router.get(
  "/integrations/mpesa/unallocated-payments",
  requirePermission("sales.view"),
  async (req, res) => {
    try {
      return res.json({
        transactions: await mpesa.getUnallocatedMpesaTransactions({
          companyId: req.user.company_id,
          limit: req.query.limit,
        }),
      });
    } catch (error) {
      return res
        .status(400)
        .json({ error: error.message || "Unable to load unallocated M-Pesa payments" });
    }
  },
);

router.post(
  "/integrations/mpesa/unallocated-payments/:id/allocate",
  requirePermission("sales.receipt.create"),
  async (req, res) => {
    try {
      return res.json(
        await mpesa.allocateMpesaTransaction({
          companyId: req.user.company_id,
          userId: req.user.id,
          transactionId: req.params.id,
          customerId: req.body?.customer_id || null,
          invoiceId: req.body?.invoice_id || null,
          allocations: req.body?.allocations || [],
        }),
      );
    } catch (error) {
      return res.status(400).json({ error: error.message || "Unable to allocate M-Pesa payment" });
    }
  },
);

router.post(
  "/integrations/mpesa/unallocated-payments/:id/reject",
  requirePermission("sales.receipt.approve"),
  async (req, res) => {
    try {
      return res.json(
        await mpesa.rejectMpesaTransaction({
          companyId: req.user.company_id,
          userId: req.user.id,
          transactionId: req.params.id,
          reason: req.body?.reason,
        }),
      );
    } catch (error) {
      return res.status(400).json({ error: error.message || "Unable to reject M-Pesa payment" });
    }
  },
);

router.post(
  "/integrations/mpesa/statements/import",
  requirePermission("sales.receipt.approve"),
  express.text({ type: ["text/csv", "application/csv"], limit: "10mb" }),
  async (req, res) => {
    try {
      const csvText = typeof req.body === "string" ? req.body : req.body?.csv;
      const result = await mpesaStatements.importMpesaStatement({
        companyId: req.user.company_id,
        userId: req.user.id,
        statementReference: req.body?.statement_reference || req.get("x-statement-reference"),
        csvText,
        fileName: req.body?.file_name || null,
      });
      return res.status(201).json(result);
    } catch (error) {
      return res.status(400).json({ error: error.message || "Unable to import M-Pesa statement" });
    }
  },
);

router.get(
  "/integrations/mpesa/statements/:id/variance",
  requirePermission("sales.view"),
  async (req, res) => {
    try {
      const report = await mpesaStatements.getMpesaStatementVariance({
        companyId: req.user.company_id,
        importId: req.params.id,
      });
      if (!report) return res.status(404).json({ error: "M-Pesa statement import not found" });
      return res.json(report);
    } catch (error) {
      return res
        .status(400)
        .json({ error: error.message || "Unable to load M-Pesa statement variance" });
    }
  },
);

router.post(
  "/integrations/mpesa/refunds/prepare",
  requirePermission("sales.credit_note.create"),
  async (req, res) => {
    try {
      const result = await mpesaB2c.prepareB2cRefund({
        companyId: req.user.company_id,
        userId: req.user.id,
        creditNoteId: req.body?.credit_note_id,
        phone: req.body?.phone,
        idempotencyKey: req.get("idempotency-key") || req.body?.idempotency_key,
      });
      return res.status(201).json(result);
    } catch (error) {
      return res.status(400).json({ error: error.message || "Unable to prepare M-Pesa refund" });
    }
  },
);

router.get("/integrations/mpesa/refunds", requirePermission("sales.view"), async (req, res) => {
  try {
    return res.json({
      refunds: await mpesaB2c.listB2cRefundRequests({
        companyId: req.user.company_id,
        limit: req.query.limit,
      }),
    });
  } catch (error) {
    return res
      .status(400)
      .json({ error: error.message || "Unable to load M-Pesa refund requests" });
  }
});

router.post(
  "/integrations/mpesa/refunds/:id/approve",
  requirePermission("sales.credit_note.approve"),
  async (req, res) => {
    try {
      return res.json(
        await mpesaB2c.approveAndReleaseB2cRefund({
          companyId: req.user.company_id,
          userId: req.user.id,
          requestId: req.params.id,
        }),
      );
    } catch (error) {
      return res.status(400).json({ error: error.message || "Unable to approve M-Pesa refund" });
    }
  },
);

router.post(
  "/notifications/send",
  requireAnyPermission("foundation.edit", "sales.create"),
  async (req, res) => {
    try {
      const result = await notificationOutbox.enqueueNotification({
        companyId: req.user.company_id,
        userId: req.user.id,
        channel: req.body?.channel || "email",
        destination: req.body?.to,
        subject: req.body?.subject,
        body: req.body?.body,
        idempotencyKey: req.get("idempotency-key") || req.body?.idempotency_key,
      });
      return res.status(result.queued ? 202 : 200).json(result);
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
  },
);

router.get("/notifications/templates", requirePermission("foundation.view"), async (req, res) => {
  try {
    return res.json({
      templates: await notificationOutbox.listNotificationTemplates({
        companyId: req.user.company_id,
      }),
    });
  } catch (error) {
    return res
      .status(400)
      .json({ error: error.message || "Unable to load notification templates" });
  }
});

router.put(
  "/notifications/templates/:code",
  requirePermission("foundation.edit"),
  async (req, res) => {
    try {
      const template = await notificationOutbox.saveNotificationTemplate({
        companyId: req.user.company_id,
        userId: req.user.id,
        code: req.params.code,
        channel: req.body?.channel,
        subject: req.body?.subject,
        body: req.body?.body,
      });
      return res.json(template);
    } catch (error) {
      return res
        .status(400)
        .json({ error: error.message || "Unable to save notification template" });
    }
  },
);

router.post(
  "/notifications/send-template",
  requireAnyPermission("foundation.edit", "sales.create"),
  async (req, res) => {
    try {
      const result = await notificationOutbox.enqueueTemplatedNotification({
        companyId: req.user.company_id,
        userId: req.user.id,
        code: req.body?.template_code,
        destination: req.body?.to,
        variables: req.body?.variables || {},
        idempotencyKey: req.get("idempotency-key") || req.body?.idempotency_key,
      });
      return res.status(result.queued ? 202 : 200).json(result);
    } catch (error) {
      return res.status(400).json({ error: error.message || "Unable to queue notification" });
    }
  },
);

router.post("/notifications/opt-outs", requirePermission("foundation.edit"), async (req, res) => {
  try {
    return res.status(201).json(
      await notificationOutbox.addNotificationOptOut({
        companyId: req.user.company_id,
        userId: req.user.id,
        channel: req.body?.channel,
        destination: req.body?.destination,
        reason: req.body?.reason,
      }),
    );
  } catch (error) {
    return res.status(400).json({ error: error.message || "Unable to add notification opt-out" });
  }
});

router.delete("/notifications/opt-outs", requirePermission("foundation.edit"), async (req, res) => {
  try {
    return res.json(
      await notificationOutbox.removeNotificationOptOut({
        companyId: req.user.company_id,
        channel: req.body?.channel,
        destination: req.body?.destination,
      }),
    );
  } catch (error) {
    return res
      .status(400)
      .json({ error: error.message || "Unable to remove notification opt-out" });
  }
});

router.get(
  "/notifications/:id",
  requireAnyPermission("foundation.view", "sales.view"),
  async (req, res) => {
    const notification = await notificationOutbox.getNotification({
      companyId: req.user.company_id,
      notificationId: req.params.id,
    });
    if (!notification) return res.status(404).json({ error: "Notification not found" });
    return res.json(notification);
  },
);

router.get("/status", requirePermission("foundation.view"), async (req, res) => {
  try {
    return res.json(await getOpsStatus({ companyId: req.user.company_id }));
  } catch (error) {
    return res
      .status(500)
      .json({ error: error.message || "Unable to load platform health status" });
  }
});

router.get("/jobs", requirePermission("foundation.view"), async (req, res) => {
  const result = await pool.query(
    `SELECT * FROM erp_background_jobs WHERE company_id = $1 OR company_id IS NULL
     ORDER BY created_at DESC LIMIT 50`,
    [req.user.company_id],
  );
  return res.json(result.rows);
});

router.post("/jobs", requirePermission("foundation.edit"), async (req, res) => {
  const { job_type, payload, scheduled_at } = req.body || {};
  if (!job_type) return res.status(400).json({ error: "job_type required" });
  const result = await pool.query(
    `INSERT INTO erp_background_jobs (company_id, job_type, payload, scheduled_at, created_by)
     VALUES ($1,$2,$3,COALESCE($4,NOW()),$5) RETURNING *`,
    [req.user.company_id, job_type, payload || {}, scheduled_at, req.user.id],
  );
  return res.status(201).json(result.rows[0]);
});

// Phase 2 document PDF persistence and record listing endpoints
router.get(
  "/documents/:documentType/:documentId/pdf",
  requirePermission("documents.view"),
  async (req, res) => {
    try {
      const engine = require("../../services/documentEngine");
      const payload = await engine.loadDocumentPayload({
        companyId: req.user.company_id,
        documentType: req.params.documentType,
        documentId: req.params.documentId,
        reprint: req.query.copy === "true",
      });
      const pdf = await engine.renderDocumentPdf({
        company: payload.company,
        documentType: payload.documentType,
        title: payload.title,
        number: payload.number,
        issuedAt: payload.issuedAt,
        status: payload.status,
        parties: payload.parties,
        lines: payload.lines,
        totals: payload.totals,
        preparedBy: payload.preparedBy,
        approvedBy: payload.approvedBy,
        qrUrl: `${process.env.APP_PUBLIC_URL || "http://localhost:3000"}/api/v1/platform/documents/${encodeURIComponent(payload.documentType)}/${encodeURIComponent(payload.documentId)}/verify`,
      });
      const record = await engine.persistFinalDocument({
        companyId: req.user.company_id,
        documentType: payload.documentType,
        documentId: req.params.documentId,
        documentNumber: payload.number,
        pdfBuffer: pdf,
        createdBy: req.user.id,
        status: payload.status.toLowerCase(),
      });
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `${req.query.download === "true" ? "attachment" : "inline"}; filename="${payload.documentType}-${payload.number}.pdf"`);
      res.setHeader("X-Document-Sha256", record.sha256);
      return res.send(pdf);
    } catch (error) {
      return res.status(error.statusCode || 400).json({ error: error.message || "Unable to render document" });
    }
  },
);

router.get("/documents", requirePermission("documents.view"), async (req, res) => {
  try {
    const records = await require("../../services/documentEngine").listDocumentRecords({
      companyId: req.user.company_id,
      documentType: req.query?.document_type || null,
      documentId: req.query?.document_id || null,
    });

    router.get(
      "/documents/:documentType/:documentId/verify",
      requirePermission("documents.view"),
      async (req, res) => {
        try {
          const records = await require("../../services/documentEngine").listDocumentRecords({
            companyId: req.user.company_id,
            documentType: req.params.documentType,
            documentId: req.params.documentId,
          });
          if (!records.length) return res.status(404).json({ genuine: false, reason: "Unknown document" });
          const latest = records[0];
          const { createObjectStorage } = require("../../services/objectStorageService");
          const stored = await createObjectStorage().get(latest.storage_key);
          if (!stored) return res.status(404).json({ genuine: false, reason: "Stored document is unavailable" });
          const crypto = require("crypto");
          const hash = crypto.createHash("sha256").update(stored).digest("hex");
          if (hash !== String(latest.sha256).trim()) {
            return res.status(409).json({ genuine: false, reason: "Stored document is tampered" });
          }
          return res.json({
            genuine: true,
            document_type: latest.document_type,
            document_id: latest.document_id,
            document_number: latest.document_number,
            sha256: latest.sha256,
            status: latest.status,
          });
        } catch (error) {
          return res.status(error.statusCode || 400).json({ genuine: false, reason: error.message });
        }
      },
    );
    return res.json(records);
  } catch (error) {
    return mutationError(res, error, "Document records could not be loaded");
  }
});
module.exports = router;
