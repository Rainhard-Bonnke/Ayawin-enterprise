import { useState } from "react";
import { toast } from "sonner";
import { importRows } from "@/lib/api-v1";

export type MasterDataImportType = "customers" | "items";

export function parseMasterDataCsv(text: string): Record<string, string>[] {
  const records: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) records.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  row.push(cell.trim());
  if (row.some(Boolean)) records.push(row);
  if (records.length < 2) return [];

  const headers = records[0];
  return records.slice(1).map((cells) => {
    const result: Record<string, string> = {};
    headers.forEach((header, index) => {
      result[header] = cells[index] ?? "";
    });
    return result;
  });
}

export function useMasterDataImport(token: string | null, onImported: (type: MasterDataImportType) => Promise<void>) {
  const [importType, setImportType] = useState<MasterDataImportType>("items");
  const [importing, setImporting] = useState(false);

  const importFile = async (file: File) => {
    if (!token) return;
    setImporting(true);
    try {
      const parsed = parseMasterDataCsv(await file.text());
      const rows = importType === "items"
        ? parsed.map((record) => ({
            item_code: record.item_code || record.sku || record.code,
            name: record.name,
            standard_cost: Number(record.standard_cost || record.cost || 0),
          }))
        : parsed.map((record) => ({
            customer_code: record.customer_code || record.code || record.kra_pin,
            name: record.name,
            email: record.email,
            tax_id: record.tax_id || record.kra_pin,
            credit_limit: Number(record.credit_limit || 0),
          }));

      const invalid = rows.findIndex(
        (record) => !record.name || (!("item_code" in record) ? !record.customer_code : !record.item_code),
      );
      if (invalid >= 0) {
        toast.error(`Row ${invalid + 2} is missing required fields`);
        return;
      }

      const result = await importRows(token, importType, rows, file.name);
      toast.success(`Imported ${result.success} of ${result.total} rows`);
      if (result.errors.length) toast.warning(`${result.errors.length} rows failed — check server logs`);
      await onImported(importType);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Import failed");
    } finally {
      setImporting(false);
    }
  };

  return { importType, setImportType, importing, importFile };
}
