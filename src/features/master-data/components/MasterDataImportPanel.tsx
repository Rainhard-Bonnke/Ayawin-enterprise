import { useRef } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useMasterDataImport } from "@/features/master-data/hooks/useMasterDataImport";
import type { MasterDataImportType } from "@/features/master-data/hooks/useMasterDataImport";

type MasterDataImportPanelProps = {
  token: string | null;
  onImported: (type: MasterDataImportType) => Promise<void>;
};

export function MasterDataImportPanel({ token, onImported }: MasterDataImportPanelProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const { importType, setImportType, importing, importFile } = useMasterDataImport(token, onImported);

  const selectFile = async (file: File) => {
    await importFile(file);
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <Card>
      <CardContent className="space-y-4 p-4">
        <p className="text-sm text-muted-foreground">
          Upload a CSV with a header row. Items: <code>item_code,name,standard_cost</code>.
          Customers: <code>customer_code,name,email,tax_id,credit_limit</code>.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button
            variant={importType === "items" ? "default" : "outline"}
            size="sm"
            onClick={() => setImportType("items")}
          >
            Items
          </Button>
          <Button
            variant={importType === "customers" ? "default" : "outline"}
            size="sm"
            onClick={() => setImportType("customers")}
          >
            Customers
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void selectFile(file);
            }}
          />
          <Button disabled={importing || !token} onClick={() => fileRef.current?.click()}>
            <Upload className="mr-2 h-4 w-4" />
            {importing ? "Importing…" : "Choose CSV file"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
