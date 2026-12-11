import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { KES, fmtDate } from "@/lib/format";
import type { FixedAsset } from "@/lib/api-v1";
import { BriefcaseBusiness, Search, Trash2 } from "lucide-react";
import { monthlyDepreciation } from "../calculations";
import { ApprovalTimeline } from "@/features/approvals/ApprovalTimeline";

export function AssetRegister({ assets, loading, query, onSearch, onDispose, onRemove }: {
  assets: FixedAsset[];
  loading: boolean;
  query: string;
  onSearch: (query: string) => void;
  onDispose: (asset: FixedAsset) => void;
  onRemove: (asset: FixedAsset) => void;
}) {
  return <Card><CardContent className="p-0">
    <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2 font-semibold"><BriefcaseBusiness className="h-4 w-4 text-primary" /> Asset register</div>
      <div className="relative w-full sm:max-w-xs">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={query} onChange={(event) => onSearch(event.target.value)} placeholder="Search assets" className="pl-9" />
      </div>
    </div>
    <div className="overflow-x-auto"><Table>
      <TableHeader><TableRow>
        <TableHead>Asset</TableHead><TableHead>Category</TableHead><TableHead>Acquired</TableHead><TableHead className="text-right">Cost</TableHead>
        <TableHead className="text-right">Monthly depreciation</TableHead><TableHead>Location</TableHead><TableHead>Status</TableHead><TableHead className="w-24">Actions</TableHead>
      </TableRow></TableHeader>
      <TableBody>
        {loading ? <TableRow><TableCell colSpan={8} className="py-10 text-center text-muted-foreground">Loading asset register...</TableCell></TableRow> : assets.length ? assets.map((asset) => (
          <TableRow key={asset.id}>
            <TableCell><div className="font-medium">{asset.name}</div><div className="text-xs text-muted-foreground">{asset.asset_code}{asset.serial_number ? ` - ${asset.serial_number}` : ""}</div></TableCell>
            <TableCell>{asset.category}</TableCell><TableCell>{fmtDate(asset.acquisition_date)}</TableCell>
            <TableCell className="text-right tabular-nums">{KES(Number(asset.acquisition_cost))}</TableCell>
            <TableCell className="text-right tabular-nums">{KES(monthlyDepreciation(asset))}</TableCell>
            <TableCell>{asset.location || "-"}</TableCell>
            <TableCell>
              <Badge variant={asset.status === "active" && asset.acquisition_approval_status === "approved" ? "default" : "secondary"}>
                {asset.acquisition_approval_status !== "approved"
                  ? `Acquisition ${asset.acquisition_approval_status}`
                  : asset.disposal_approval_status === "pending"
                    ? "Disposal pending approval"
                    : asset.disposal_approval_status === "rejected"
                      ? "Disposal rejected (active)"
                    : asset.status}
              </Badge>
              {Array.isArray(asset.approval_history) && asset.approval_history.length > 0 && (
                <details className="mt-1 text-xs">
                  <summary className="cursor-pointer text-primary">Approval timeline</summary>
                  <div className="space-y-2 py-2">
                    {asset.approval_history.map((approval, index) => (
                      <div key={`${approval.document_type}-${index}`} className="space-y-1">
                        <p className="font-medium">{approval.document_type.replaceAll("_", " ")} · {approval.status}</p>
                        <ApprovalTimeline actions={approval.actions} />
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </TableCell>
            <TableCell><div className="flex items-center gap-1">
              {asset.status === "active" && asset.acquisition_approval_status === "approved" && asset.disposal_approval_status !== "pending" && <Button size="sm" variant="ghost" onClick={() => onDispose(asset)}>Dispose</Button>}
              <Button size="icon" variant="ghost" aria-label={`Remove ${asset.asset_code}`} disabled={(asset.status === "active" && asset.acquisition_approval_status !== "rejected") || asset.acquisition_approval_status === "pending" || asset.disposal_approval_status === "pending"} title={asset.status === "active" ? "Dispose the asset before deleting it from the register" : `Remove ${asset.asset_code}`} onClick={() => onRemove(asset)}><Trash2 className="h-4 w-4" /></Button>
            </div></TableCell>
          </TableRow>
        )) : <TableRow><TableCell colSpan={8} className="py-12 text-center text-sm text-muted-foreground">No assets in this register yet. Add your first asset to begin tracking cost and depreciation.</TableCell></TableRow>}
      </TableBody>
    </Table></div>
  </CardContent></Card>;
}
