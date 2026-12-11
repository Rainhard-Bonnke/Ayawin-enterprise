import { useState } from "react";
import { Download, Mail, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";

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
  );
}
