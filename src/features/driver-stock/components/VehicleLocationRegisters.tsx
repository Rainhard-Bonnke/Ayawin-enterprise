import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { DriverStockRow, FleetLocation } from "@/lib/api-v1";

type VehicleLocationRegistersProps = {
  locations: FleetLocation[];
  vehicleStock: DriverStockRow[];
  loading: boolean;
};

export function VehicleLocationRegisters({
  locations,
  vehicleStock,
  loading,
}: VehicleLocationRegistersProps) {
  const nonzeroStock = vehicleStock.filter((row) => Number(row.quantity) !== 0);

  return (
    <>
      <Card className="xl:col-span-2">
        <CardContent className="p-5">
          <div className="mb-4">
            <h2 className="font-semibold">Vehicle and warehouse locations</h2>
            <p className="text-sm text-muted-foreground">
              Deliveries should be dispatched from the vehicle that carries the stock.
            </p>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Location</TableHead>
                <TableHead>Code / registration</TableHead>
                <TableHead>Assigned driver</TableHead>
                <TableHead>Location type</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {locations.map((location) => (
                <TableRow key={location.id}>
                  <TableCell className="font-medium">{location.name}</TableCell>
                  <TableCell>{location.vehicle_registration || location.code}</TableCell>
                  <TableCell>{location.driver_name || "—"}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{location.location_type}</Badge>
                  </TableCell>
                </TableRow>
              ))}
              {loading && (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                    Loading stock locations…
                  </TableCell>
                </TableRow>
              )}
              {!loading && locations.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                    No stock locations are assigned to this account.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="xl:col-span-2">
        <CardContent className="p-5">
          <div className="mb-4">
            <h2 className="font-semibold">Stock currently on vehicles</h2>
            <p className="text-sm text-muted-foreground">
              This is the system balance by vehicle; use a physical count to record what is
              actually on the vehicle.
            </p>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Vehicle</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead className="text-right">System quantity</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {nonzeroStock.map((row) => (
                <TableRow key={`${row.warehouse_id}-${row.item_id}`}>
                  <TableCell>{row.vehicle_registration || row.vehicle_name}</TableCell>
                  <TableCell className="font-mono text-xs">{row.item_code}</TableCell>
                  <TableCell>{row.item_name}</TableCell>
                  <TableCell>{row.uom_code || "—"}</TableCell>
                  <TableCell className="text-right font-semibold">{Number(row.quantity)}</TableCell>
                </TableRow>
              ))}
              {loading && (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                    Loading vehicle stock…
                  </TableCell>
                </TableRow>
              )}
              {!loading && nonzeroStock.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                    No stock is currently recorded on assigned vehicles.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
