interface MaterialIdentity {
  model: string
  customer_model: string
  specification: string
  category: string
  color_name?: string
}

export function workshopMiscMaterialsKeyOf(row: MaterialIdentity): string {
  return `${row.model}\u0000${row.customer_model}\u0000${row.specification}\u0000${row.category}\u0000${row.color_name?.trim() ?? ''}`
}

export function describeWorkshopMiscMaterial(row: MaterialIdentity): string {
  return `型号“${row.model}”客户型号“${row.customer_model || '无'}”规格“${row.specification || '无'}”类别“${row.category || '无'}”颜色“${row.color_name || '无'}”`
}
