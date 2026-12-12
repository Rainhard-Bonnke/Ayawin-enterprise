# P7 Production Readiness

Status: repository and test controls are implemented; external provider certification and signed operational/go-live approvals remain blocked.

## P7.1 eTIMS

- Official KRA overview and system-to-system integration pages were re-read.
- The operative OSCU v2.0 operations are documented in [backend/docs/integrations/etims-SPEC-NOTES.md](../backend/docs/integrations/etims-SPEC-NOTES.md).
- Item registration, purchase and stock operations have sandbox-provider and outbox implementations.
- Ambiguous retries require status reconciliation and are not resubmitted blindly.
- Production submission remains disabled until KRA sandbox vetting and production certification.

## P7.2 M-Pesa

- Daraja source notes are in [backend/docs/integrations/daraja-SPEC-NOTES.md](../backend/docs/integrations/daraja-SPEC-NOTES.md).
- Callback source CIDRs are configurable and disabled by default.
- STK, transaction-status, C2B, B2C, callback, retry and statement reconciliation implementations have deterministic tests.
- Production B2C posting requires independent approval and a live shortcode.

## P7.3 Security and privacy

- Helmet supplies production HSTS and CSP.
- Authentication, authorization and tenant isolation have focused tests.
- Logs redact secrets and mask phone numbers.
- CI includes dependency, secret and container scanning.
- ASVS L2 work, the Data Protection Act privacy notice, data-subject handling and breach procedure require documented sign-off before production.

## P7.4 Operations

- The Render blueprint contains API, frontend, database, Redis and worker services.
- Separate staging and production credentials must be provisioned in the platform secret store.
- Backup and restore scripts exist; a production restore drill, retained evidence and backup object-store encryption are not assumed complete until executed.

## P7.5 Performance

- P95 targets are recorded for POS/posting and stock/financial summaries.
- Generate and execute the realistic load plan with `npm run p7:load-plan`.
- `docs/P7-LOAD-TEST-PLAN.json` records the prepared scenarios; no live load result is claimed until an authenticated staging run produces evidence.

## P7.6 UAT and cutover

- Role UAT scripts are under [docs/UAT](./UAT/).
- Sign-off records, cutover freeze, stock count, balance confirmations, rollback criteria and on-call ownership must be completed in the persisted production-readiness workflows.
- Migration 097 usage must be audited in every environment before cleanup or migration rehearsal sign-off.

## P7.7 Documentation

- Deployment, disaster recovery and module documentation exist.
- OpenAPI JSON is available at `/api/docs.json`; it must be extended to the complete route surface before external integration certification.
- ER and architecture diagrams remain operational artifacts and must be versioned with the final deployment topology.

## External blockers

The following cannot be certified by code alone:

1. KRA sandbox vetting and production eTIMS certification.
2. Safaricom live shortcode and B2C/go-live approval.
3. Accountant and operational stakeholder sign-off.
4. Completed restore drill evidence.
5. Security, load and UAT acceptance records.
