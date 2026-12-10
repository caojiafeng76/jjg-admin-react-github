export interface YoumaiDelayApplicationFormInput {
  /** 供应商反馈预计交期，格式 YYYY-MM-DD */
  expectedDeliveryDate: string
  /** 异常原因 */
  abnormalReason: string
}

export const YOUMAI_DELAY_APPLICATION_FIXED_FIELDS = {
  warehouseName: '横畈- 玻璃门装配',
  supplierName: '银都',
  businessUnit: '横畈工厂',
} as const
