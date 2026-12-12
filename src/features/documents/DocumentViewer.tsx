import { useEffect, useState } from "react";
import { Download, Mail, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { ApprovalTimeline } from "@/features/approvals/ApprovalTimeline";

export function DocumentViewer({
  documentType,
  documentId,
}: {
  documentType: string;
  documentId: string;
}) {
  const { token } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [approvalHistory, setApprovalHistory] = useState<unknown[]>([]);
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    void fetch(
      `/api/v1/platform/documents/${encodeURIComponent(documentType)}/${encodeURIComponent(documentId)}/approval-history`,
      { headers: { Authorization: `Bearer ${token}` } },
    )
      .then(async (response) => {
        if (!response.ok) return null;
        return response.json();
      })
      .then((request) => {
        if (!cancelled) {
          setApprovalHistory(request?.actions && Array.isArray(request.actions) ? request.actions : []);
        }
      })
      .catch(() => {
        if (!cancelled) setApprovalHistory([]);
      });
    return () => {
      cancelled = true;
    };
  }, [token, documentType, documentId]);
  const pdfUrl = `/api/v1/platform/documents/${encodeURIComponent(documentType)}/${encodeURIComponent(documentId)}/pdf`;

  const openPdf = async (download = false, copy = false) => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `${pdfUrl}?download=${download ? "true" : "false"}&copy=${copy ? "true" : "false"}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!response.ok) throw new Error((await response.json()).error || "Unable to open document");
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      if (download) {
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = `${documentType}-${documentId}.pdf`;
        link.click();
      } else {
        window.open(objectUrl, "_blank", "noopener,noreferrer");
      }
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to open document");
    } finally {
      setLoading(false);
    }
  };

  const printPdf = () => {
    void openPdf(false, false);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="outline" size="sm" disabled={loading} onClick={() => void openPdf(false, false)}>
        Preview
      </Button>
      <Button type="button" variant="outline" size="sm" disabled={loading} onClick={() => void openPdf(true, false)}>
        <Download className="mr-1 h-3.5 w-3.5" /> Download
      </Button>
      <Button type="button" variant="outline" size="sm" disabled={loading} onClick={printPdf}>
        <Printer className="mr-1 h-3.5 w-3.5" /> Print
      </Button>
      <Button type="button" variant="outline" size="sm" disabled={loading} onClick={() => void openPdf(false, true)}>
        <Mail className="mr-1 h-3.5 w-3.5" /> Reprint COPY
      </Button>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      </div>
      {approvalHistory.length > 0 && (
        <div className="rounded-md border p-3">
          <p className="mb-2 text-xs font-medium">Approval timeline</p>
          <ApprovalTimeline actions={approvalHistory} />
        </div>
      )}
    </div>
  );
}
