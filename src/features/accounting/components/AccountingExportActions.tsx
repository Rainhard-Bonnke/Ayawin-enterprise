import { Button } from "@/components/ui/button";
import { FileDown, Printer } from "lucide-react";

export function AccountingExportActions({ onPrint, onPdf, onWorkbook }: {
  onPrint: () => void;
  onPdf: () => void;
  onWorkbook: () => void;
}) {
  return <div className="flex flex-wrap gap-2">
    <Button variant="outline" onClick={onPrint}><Printer className="mr-2 h-4 w-4" />Print</Button>
    <Button variant="outline" onClick={onPdf}><FileDown className="mr-2 h-4 w-4" />Download PDF</Button>
    <Button variant="outline" onClick={onWorkbook}><FileDown className="mr-2 h-4 w-4" />Export XLSX</Button>
  </div>;
}
