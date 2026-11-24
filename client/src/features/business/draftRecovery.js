export function mapRecoveredDraft(payload, currentProducts, messages) {
  const draft = payload?.draft
  if (!Array.isArray(draft?.items) || !Array.isArray(payload?.products)) {
    throw new Error(messages.invalidRecoveryFile)
  }

  const sourceProducts = new Map(
    payload.products.map((product) => [Number(product.id), product]),
  )
  const currentBySku = new Map(
    currentProducts
      .filter((product) => product.sku)
      .map((product) => [product.sku.trim().toLowerCase(), product]),
  )
  const currentByName = new Map()
  for (const product of currentProducts) {
    const key = product.name.trim().toLowerCase()
    currentByName.set(key, currentByName.has(key) ? null : product)
  }

  const items = draft.items.map((item) => {
    const sourceProduct = sourceProducts.get(Number(item.productId))
    const product = (
      (sourceProduct?.sku && currentBySku.get(sourceProduct.sku.trim().toLowerCase())) ||
      (sourceProduct?.name && currentByName.get(sourceProduct.name.trim().toLowerCase()))
    )
    if (!product) {
      throw new Error(`${messages.recoveryProductMissing} ${sourceProduct?.name || `#${item.productId}`}`)
    }

    const quantity = Number(item.quantity)
    if (
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      Math.abs(quantity * 1000 - Math.round(quantity * 1000)) > 1e-7
    ) {
      throw new Error(messages.invalidRecoveryFile)
    }
    return { productId: product.id, quantity }
  })

  if (!['cash', 'upi', 'credit'].includes(draft.paymentMethod)) {
    throw new Error(messages.invalidRecoveryFile)
  }
  const discount = Number(draft.discount ?? 0)
  if (!Number.isFinite(discount) || discount < 0) {
    throw new Error(messages.invalidRecoveryFile)
  }

  return {
    items,
    paymentMethod: draft.paymentMethod,
    discount,
    customerDetails: {
      name: typeof draft.customerDetails?.name === 'string' ? draft.customerDetails.name : '',
      phone: typeof draft.customerDetails?.phone === 'string' ? draft.customerDetails.phone : '',
      email: typeof draft.customerDetails?.email === 'string' ? draft.customerDetails.email : '',
    },
  }
}
