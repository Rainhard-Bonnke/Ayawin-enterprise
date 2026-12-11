import { useEffect, useId, useState } from "react";
import { Download, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { v1Api } from "@/lib/api-v1";

type Attachment = Record<string, unknown> & {
  id: string;
  file_name: string;
  content_type: string;
  byte_size: number;
};

export function DocumentAttachmentsPanel({
  documentType,
  documentId,
}: {
  documentType: string;
  documentId: string | null | undefined;
}) {
  const { token } = useAuth();
  const inputId = useId();
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token || !documentId) return;
    let active = true;
    setLoading(true);
    v1Api.platform.documentAttachments(token, documentType, documentId)
      .then((rows) => {
        if (active) setAttachments(Array.isArray(rows) ? rows as Attachment[] : []);
      })
      .catch((error) => toast.error(error instanceof Error ? error.message : "Unable to load attachments"))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token, documentType, documentId]);

  if (!documentId) return null;

  const upload = async (file: File) => {
    if (!token) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Attachments must be 5 MB or smaller");
      return;
    }
    const blob = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
      reader.onerror = () => reject(new Error("Unable to read attachment"));
      reader.readAsDataURL(file);
    }).catch((error) => {
      toast.error(error instanceof Error ? error.message : "Unable to read attachment");
      return "";
    });
    if (!blob) return;
    try {
      await v1Api.platform.uploadDocumentAttachment(token, documentType, documentId, {
        fileName: file.name,
        contentType: file.type,
        byteSize: file.size,
        blob,
      });
      const rows = await v1Api.platform.documentAttachments(token, documentType, documentId);
      setAttachments(Array.isArray(rows) ? rows as Attachment[] : []);
      toast.success("Attachment uploaded");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to upload attachment");
    }
  };

  const download = async (attachment: Attachment) => {
    if (!token) return;
    try {
      const blob = await v1Api.platform.downloadDocumentAttachment(
        token,
        documentType,
        documentId,
        String(attachment.id),
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = String(attachment.file_name);
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to download attachment");
    }
  };

  return (
    <section className="grid gap-2 rounded-md border p-3" aria-label="Document attachments">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-medium">Attachments</h3>
          <p className="text-xs text-muted-foreground">JPEG, PNG, WebP or PDF · up to 5 MB</p>
        </div>
        <label htmlFor={inputId} className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted">
          <Upload className="h-4 w-4" /> Add
        </label>
        <input
          id={inputId}
          className="sr-only"
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void upload(file);
            event.target.value = "";
          }}
        />
      </div>
      {loading ? (
        <p className="text-xs text-muted-foreground">Loading attachments…</p>
      ) : attachments.length ? (
        <ul className="divide-y rounded-md border">
          {attachments.map((attachment) => (
            <li key={attachment.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span className="truncate">{String(attachment.file_name)}</span>
              <Button type="button" size="sm" variant="ghost" aria-label={`Download ${String(attachment.file_name)}`}
                onClick={() => void download(attachment)}>
                <Download className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">No attachments yet.</p>
      )}
    </section>
  );
}
