export type ReceivingLine = {
  po_line_id: string;
  item_id: string;
  item_code: string;
  item_name: string;
  ordered_quantity: number;
  received_before: number;
  remaining_quantity: number;
  unit_cost: number;
  lot_tracking_enabled: boolean;
  expiry_tracking_enabled: boolean;
  receive_quantity: string;
  batch_no: string;
  expiry_date: string;
  inspection_status: "accept" | "quarantine" | "reject";
  inspection_reason: string;
};
