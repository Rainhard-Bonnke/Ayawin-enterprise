import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth";
import { normalizeMasterWarehouse, v1Api } from "@/lib/api-v1";
import { useEffect, useMemo, useState } from "react";
import { EMPTY_ARRAY, useList } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import { useSettingsActions } from "./hooks/useSettingsActions";
import { ConfirmActionDialog } from "@/components/ConfirmActionDialog";
import { toast } from "sonner";
import { trackEvent } from "@/lib/event-tracker";
import { useValidatedUrlSearchParam } from "@/lib/urlSearchState";
import { NotificationTemplateForm } from "./components/NotificationTemplateForm";
import { WarehouseDirectory } from "./components/WarehouseDirectory";
import { Link } from "@tanstack/react-router";
import { Phase2PlatformControls } from "./components/Phase2PlatformControls";

const SETTINGS_TAB_VALUES = ["company", "tax", "warehouses", "notifications", "security", "phase2"] as const;


export function SettingsPage() {
  const { token, user } = useAuth();
  const settingsActions = useSettingsActions(token ?? "", user?.id);
  const [tab, setTab] = useValidatedUrlSearchParam("tab", SETTINGS_TAB_VALUES, "company");
  const [warehouseQ, setWarehouseQ] = useState("");
  const [templateCode, setTemplateCode] = useState("invoice_overdue");
  const [templateChannel, setTemplateChannel] = useState("email");
  const [templateSubject, setTemplateSubject] = useState("Invoice follow-up");
  const [templateBody, setTemplateBody] = useState(
    "Hello {{customer_name}}, your invoice {{invoice_number}} is due.",
  );
  const [notificationPreferences, setNotificationPreferences] = useState({
    overdue_invoice_email: true,
    daily_sales_email: true,
    delivery_sms: true,
    low_stock_alert: true,
    expiry_alert: true,
    kra_reminder: false,
  });

  const settingsQuery = useList(
    queryKeys.settings.workspace(user?.id),
    async ({ signal }) => {
      const [warehouseData, etimsSettings, mpesaSettings, templateResult] = await Promise.all([
        v1Api.master.warehouses(token!, signal),
        v1Api.integrations.providerSettings(token!, "etims", "sandbox", signal).catch(() => null),
        v1Api.integrations.providerSettings(token!, "mpesa", "sandbox", signal).catch(() => null),
        v1Api.integrations.notificationTemplates(token!, signal).catch(() => ({ templates: [] })),
      ]);
      const warehouses = warehouseData.map((row) => {
        const warehouse = normalizeMasterWarehouse(row);
        return {
          id: warehouse.id,
          name: warehouse.name,
          location: warehouse.address,
          manager: warehouse.manager || "—",
        };
      });
      return {
        warehouses,
        etimsSettings: etimsSettings as Record<string, unknown> | null,
        mpesaSettings: mpesaSettings as Record<string, unknown> | null,
        templates: templateResult.templates || [],
      };
    },
    { enabled: Boolean(token) },
  );
  const warehouseRows = settingsQuery.data?.warehouses ?? [];
  const etimsSettings = settingsQuery.data?.etimsSettings ?? null;
  const mpesaSettings = settingsQuery.data?.mpesaSettings ?? null;
  const templates = settingsQuery.data?.templates ?? EMPTY_ARRAY;
  const maskedToken = useMemo(() => {
    const value = String(
      (mpesaSettings?.public_config as Record<string, unknown> | undefined)?.callbackBaseUrl || "",
    );
    if (!value) return "Not configured";
    return value.replace(/https?:\/\//, "").replace(/\b([A-Za-z0-9._%+-]+)@/, "***@");
  }, [mpesaSettings]);
  useEffect(() => {
    const first = templates[0];
    if (!first) return;
    setTemplateCode(String(first.template_code || "invoice_overdue"));
    setTemplateChannel(String(first.channel || "email"));
    setTemplateSubject(String(first.subject_template || ""));
    setTemplateBody(String(first.message_template || ""));
  }, [templates]);

  useEffect(() => {
    if (!token) return;
    void v1Api.platform.notificationPreferences(token)
      .then((prefs) => setNotificationPreferences((current) => ({ ...current, ...prefs })))
      .catch(() => undefined);
  }, [token]);

  const filteredWarehouses = warehouseRows.filter((w) =>
    `${w.name} ${w.location} ${w.manager}`.toLowerCase().includes(warehouseQ.toLowerCase()),
  );

  const handleEtimsInitialize = async () => {
    if (!token) return;
    try {
      await settingsActions.initializeEtims.mutateAsync(undefined);
      toast.success("eTIMS device initialised");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to initialise eTIMS");
    }
  };

  const handleEtimsTest = async () => {
    if (!token) return;
    try {
      await settingsActions.testEtims.mutateAsync(undefined);
      toast.success("eTIMS connection test passed");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "eTIMS connection test failed");
    }
  };

  const handleRotateMpesaToken = async () => {
    if (!token) return;
    try {
      await settingsActions.rotateMpesaCallback.mutateAsync(undefined);
      toast.success("Callback token rotated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to rotate callback token");
    }
  };

  const handleTemplateSave = async () => {
    if (!token) return;
    try {
      await settingsActions.saveNotificationTemplate.mutateAsync({
        code: templateCode,
        payload: {
          channel: templateChannel,
          subject: templateSubject,
          body: templateBody,
        },
      });
      toast.success("Notification template saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save template");
    }
  };

  return (
    <div>
      <PageHeader
        title="System Settings"
        description="Company profile, taxes, module access, backups and notifications."
      />

      <Tabs
        value={tab}
        onValueChange={setTab}
      >
        <TabsList className="flex flex-wrap">
          <TabsTrigger value="company">Company</TabsTrigger>
          <TabsTrigger value="tax">Tax & Excise</TabsTrigger>
          <TabsTrigger value="warehouses">Warehouses</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
          <TabsTrigger value="phase2">Platform Controls</TabsTrigger>
        </TabsList>

        <TabsContent value="company" className="mt-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Company Profile</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <Field label="Company Name" value="Ayawin Stock Solution Ltd" />
                <Field label="Company PIN" value="P051999999Z" />
                <Field label="VAT Registration" value="0123456789" />
                <Field label="ETR / TIMS Serial" value="KRACU0010000123" />
                <Field label="Phone" value="+254 711 100 200" />
                <Field label="Email" value="info@ayawinenterprise.co.ke" />
                <Field
                  label="Physical Address"
                  value="Industrial Area, Nairobi"
                  className="sm:col-span-2"
                />
                <Field label="Financial Year Start" value="01/01/2026" />
                <Field label="Default Currency" value="KES" />
                <div className="sm:col-span-2">
                  <Button
                    onClick={() => {
                      void trackEvent({
                        action: "settings_company_saved",
                        entityType: "settings",
                        entityId: "company",
                        details: { company: "Ayawin Stock Solution Ltd", currency: "KES" },
                        scenario: "reports",
                        context: { tab: "company" },
                      });
                      toast.success("Company profile saved");
                    }}
                  >
                    Save changes
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Integration Health</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <InfoRow label="eTIMS" value={String(etimsSettings?.provider_mode || "disabled")} />
                <InfoRow
                  label="M-Pesa"
                  value={String(mpesaSettings?.provider_mode || "disabled")}
                />
                <InfoRow label="Email" value="sandbox" />
                <InfoRow label="SMS" value="sandbox" />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="tax" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Tax & Excise Rates</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Tax rates and excise classifications are managed from the Tax Management workspace.
                This view does not display static rates.
              </p>
              <Button asChild variant="outline"><Link to="/tax-management">Open Tax Management</Link></Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="warehouses" className="mt-4">
          <WarehouseDirectory rows={filteredWarehouses} query={warehouseQ} onSearchChange={setWarehouseQ} />
        </TabsContent>

        <TabsContent value="notifications" className="mt-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Notifications</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Toggle label="Email when invoice goes overdue" checked={notificationPreferences.overdue_invoice_email}
                  onCheckedChange={(checked) => setNotificationPreferences((current) => ({ ...current, overdue_invoice_email: checked }))} />
                <Toggle label="Email daily sales summary at 18:00 EAT" checked={notificationPreferences.daily_sales_email}
                  onCheckedChange={(checked) => setNotificationPreferences((current) => ({ ...current, daily_sales_email: checked }))} />
                <Toggle label="SMS driver on delivery assignment" checked={notificationPreferences.delivery_sms}
                  onCheckedChange={(checked) => setNotificationPreferences((current) => ({ ...current, delivery_sms: checked }))} />
                <Toggle label="Alert when stock falls below minimum" checked={notificationPreferences.low_stock_alert}
                  onCheckedChange={(checked) => setNotificationPreferences((current) => ({ ...current, low_stock_alert: checked }))} />
                <Toggle label="Alert 30 days before product expiry" checked={notificationPreferences.expiry_alert}
                  onCheckedChange={(checked) => setNotificationPreferences((current) => ({ ...current, expiry_alert: checked }))} />
                <Toggle label="Weekly KRA filing reminder" checked={notificationPreferences.kra_reminder}
                  onCheckedChange={(checked) => setNotificationPreferences((current) => ({ ...current, kra_reminder: checked }))} />
                <div className="flex flex-wrap gap-2 pt-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      void (async () => {
                        if (!token) return;
                        await v1Api.platform.saveNotificationPreferences(token, notificationPreferences);
                        await trackEvent({
                        action: "settings_notifications_saved",
                        entityType: "settings",
                        entityId: "notifications",
                        details: { warehouseQ, enabled: true },
                        scenario: "reports",
                        context: { tab: "notifications" },
                        });
                        toast.success("Notification settings saved");
                      })();
                    }}
                  >
                    Save notifications
                  </Button>
                  <ConfirmActionDialog
                    title="Restore backup?"
                    description="This will replace the current environment settings with the last saved backup."
                    confirmLabel="Restore"
                    onConfirm={() => {
                      void trackEvent({
                        action: "settings_backup_restore_queued",
                        entityType: "settings",
                        entityId: "backup",
                        details: { requested: true },
                        scenario: "reports",
                        context: { tab: "notifications" },
                      });
                      toast.success("Backup restore queued");
                    }}
                  >
                    <Button variant="destructive">Restore backup</Button>
                  </ConfirmActionDialog>
                </div>
              </CardContent>
            </Card>

            <NotificationTemplateForm
              code={templateCode}
              channel={templateChannel}
              subject={templateSubject}
              body={templateBody}
              onCodeChange={setTemplateCode}
              onChannelChange={setTemplateChannel}
              onSubjectChange={setTemplateSubject}
              onBodyChange={setTemplateBody}
              onSave={() => void handleTemplateSave()}
            />
          </div>
        </TabsContent>

        <TabsContent value="security" className="mt-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Security and Access</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <Toggle label="Require 2FA for admins and accountants" checked />
                <Toggle label="Log every destructive action" checked />
                <Toggle label="Restrict modules by role" checked />
                <Toggle label="Enable password rotation reminders" checked={false} />
                <div className="sm:col-span-2 flex flex-wrap gap-2 pt-2">
                  <Button
                    onClick={() => {
                      void trackEvent({
                        action: "settings_security_saved",
                        entityType: "settings",
                        entityId: "security",
                        details: { twoFactor: true, moduleRestrictions: true },
                        scenario: "reports",
                        context: { tab: "security" },
                      });
                      toast.success("Security settings saved");
                    }}
                  >
                    Save security settings
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>eTIMS & M-Pesa settings</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-md border p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-medium">eTIMS</span>
                    <span className="text-xs text-muted-foreground">
                      {String(etimsSettings?.provider_mode || "disabled")}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => void handleEtimsInitialize()}>
                      Initialise
                    </Button>
                    <Button variant="outline" onClick={() => void handleEtimsTest()}>
                      Test connection
                    </Button>
                  </div>
                </div>
                <div className="rounded-md border p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-medium">M-Pesa callback</span>
                    <span className="text-xs text-muted-foreground">
                      {String(mpesaSettings?.provider_mode || "disabled")}
                    </span>
                  </div>
                  <InfoRow label="Callback URL" value={maskedToken} />
                  <div className="mt-3 flex gap-2">
                    <Button variant="outline" onClick={() => void handleRotateMpesaToken()}>
                      Rotate token
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="phase2" className="mt-4">
          <Phase2PlatformControls />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Field({ label, value, className }: { label: string; value: string; className?: string }) {
  const id = `settings-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} defaultValue={value} />
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border py-2 text-sm last:border-b-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-right break-all">{value}</span>
    </div>
  );
}

function Toggle({ label, checked, onCheckedChange }: { label: string; checked?: boolean; onCheckedChange?: (checked: boolean) => void }) {
  return (
    <div className="flex items-center justify-between rounded-md border border-border p-3">
      <span className="text-sm">{label}</span>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}
