import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function NotificationTemplateForm({ code, channel, subject, body, onCodeChange, onChannelChange, onSubjectChange, onBodyChange, onSave }: {
  code: string;
  channel: string;
  subject: string;
  body: string;
  onCodeChange: (value: string) => void;
  onChannelChange: (value: string) => void;
  onSubjectChange: (value: string) => void;
  onBodyChange: (value: string) => void;
  onSave: () => void;
}) {
  return <Card>
    <CardHeader><CardTitle>Notification Templates</CardTitle></CardHeader>
    <CardContent className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="template-code">Template code</Label><Input id="template-code" value={code} onChange={(event) => onCodeChange(event.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="template-channel">Channel</Label><Input id="template-channel" value={channel} onChange={(event) => onChannelChange(event.target.value)} /></div>
      </div>
      <div className="space-y-2"><Label htmlFor="template-subject">Email subject</Label><Input id="template-subject" value={subject} onChange={(event) => onSubjectChange(event.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="template-body">Template body</Label><textarea id="template-body" className="min-h-32 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={body} onChange={(event) => onBodyChange(event.target.value)} /></div>
      <div className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">Variables supported: {"{{customer_name}}, {{invoice_number}}, {{amount_due}}, {{company_name}}"}</div>
      <Button onClick={onSave}>Save template</Button>
    </CardContent>
  </Card>;
}
