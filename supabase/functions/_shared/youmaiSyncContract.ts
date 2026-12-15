export const MAX_BATCH = 6

export interface YoumaiPurchaseOrderLine {
  purchase_order_no: string
  purchase_order_line_no: string
  contract_no: string
  material_code: string
  material_name: string
  delivery_date: string
  stock_out_quantity: number
  remarks: string
}

export interface OrderResult {
  orderNo: string
  status: 'imported' | 'retried' | 'existing' | 'conflict' | 'failed' | 'pending' | 'busy'
  lines: YoumaiPurchaseOrderLine[]
  reason?: string
}

export interface SyncBatch {
  results: OrderResult[]
  remaining: string[]
}
