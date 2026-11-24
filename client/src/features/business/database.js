import Dexie from 'dexie'
import { kiranaCatalog } from './catalog.js'
import {
  ALLOWED_QUANTITY_UNITS,
  formatBillNumber,
  getCatalogProductRules,
  getProductAmount,
  getTodayDateKey,
  isValidProductQuantity,
  normalizeBillCustomerDetails,
} from './inventoryRules.js'

export const businessDb = new Dexie('dukaani-business-os')

businessDb.version(1).stores({
  products: '++id, name, category, stock',
  customers: '++id, name, phone',
  sales: '++id, createdAt, paymentMethod, customerId',
  saleItems: '++id, saleId, productId',
  ledger: '++id, customerId, createdAt, type',
  drafts: 'id',
  syncQueue: '++id, createdAt, status',
  settings: 'key',
})

businessDb.version(2).stores({
  products: '++id, name, category, stock, sku, supplierId, expiryDate',
  customers: '++id, name, phone',
  sales: '++id, createdAt, paymentMethod, customerId',
  saleItems: '++id, saleId, productId',
  ledger: '++id, customerId, createdAt, type',
  suppliers: '++id, name, phone',
  purchases: '++id, createdAt, supplierId',
  purchaseItems: '++id, purchaseId, productId',
  stockAdjustments: '++id, productId, createdAt, reason',
  drafts: 'id',
  syncQueue: '++id, createdAt, status',
  settings: 'key',
})

businessDb.version(3).stores({
  products: '++id, name, category, stock, sku, supplierId, expiryDate, active',
  customers: '++id, name, phone',
  sales: '++id, createdAt, paymentMethod, customerId, returnedAt',
  saleItems: '++id, saleId, productId',
  ledger: '++id, customerId, createdAt, type',
  suppliers: '++id, name, phone',
  purchases: '++id, createdAt, supplierId',
  purchaseItems: '++id, purchaseId, productId',
  stockAdjustments: '++id, productId, createdAt, reason',
  drafts: 'id',
  syncQueue: '++id, createdAt, status',
  settings: 'key',
}).upgrade(async (transaction) => {
  await transaction.table('products').toCollection().modify((product) => {
    Object.assign(product, normalizeProduct(product, product.sku || ''))
  })
  await transaction.table('customers').toCollection().modify((customer) => {
    customer.creditLimit = Number.isFinite(Number(customer.creditLimit))
      ? Number(customer.creditLimit)
      : 2000
  })
  await transaction.table('sales').toCollection().modify((sale) => {
    sale.roundingAmount = Number(sale.roundingAmount || 0)
    sale.discountAuthorized = Boolean(sale.discountAuthorized)
    sale.returnedAt = sale.returnedAt ?? null
    sale.returnReason = sale.returnReason ?? ''
  })
  await transaction.table('saleItems').toCollection().modify((item) => {
    item.priceUnitSize = Number(item.priceUnitSize || 1)
    item.quantityUnit = item.quantityUnit || 'pc'
    item.isLoose = Boolean(item.isLoose)
  })
})

businessDb.version(4).stores({
  products: '++id, name, category, stock, sku, supplierId, expiryDate, active',
  customers: '++id, name, phone',
  sales: '++id, createdAt, paymentMethod, customerId, returnedAt',
  saleItems: '++id, saleId, productId',
  ledger: '++id, customerId, createdAt, type',
  suppliers: '++id, name, phone',
  purchases: '++id, createdAt, supplierId',
  purchaseItems: '++id, purchaseId, productId',
  stockAdjustments: '++id, productId, createdAt, reason',
  drafts: 'id',
  syncQueue: '++id, createdAt, status',
  settings: 'key',
}).upgrade(async (transaction) => {
  await transaction.table('sales').toCollection().modify((sale) => {
    sale.customerName = sale.customerName ?? ''
    sale.customerPhone = sale.customerPhone ?? ''
    sale.customerEmail = sale.customerEmail ?? ''
  })
})

const roundMoney = (value) => Math.round((value + Number.EPSILON) * 100) / 100
const roundQuantity = (value) => Math.round((value + Number.EPSILON) * 1000) / 1000
const isValidDate = (value) => {
  if (typeof value !== 'string') return false
  const clean = value.length > 10 ? value.slice(0, 10) : value
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return false
  }
  const date = new Date(`${clean}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === clean
}

function nextProductSku(products) {
  const nextNumber = products.reduce((largest, product) => {
    const match = /^GRO-(\d+)$/.exec(product.sku || '')
    return match ? Math.max(largest, Number(match[1])) : largest
  }, kiranaCatalog.length) + 1
  return `GRO-${String(nextNumber).padStart(4, '0')}`
}

function normalizeProduct(product, sku) {
  const rules = getCatalogProductRules(product)
  return {
    sku: product.sku || sku,
    unit: product.unit || 'pcs',
    mrp: product.mrp ?? product.price,
    gstPercent: product.gstPercent ?? rules.gstPercent,
    supplierId: product.supplierId ?? null,
    expiryDate: product.expiryDate ? String(product.expiryDate).slice(0, 10) : null,
    quantityUnit: product.quantityUnit || rules.quantityUnit,
    priceUnitSize: Number(product.priceUnitSize || rules.priceUnitSize || 1),
    isLoose: product.isLoose ?? rules.isLoose,
    dailyPrice: product.dailyPrice ?? rules.dailyPrice,
    priceUpdatedAt: product.priceUpdatedAt ?? null,
    priceHistory: Array.isArray(product.priceHistory) ? product.priceHistory : [],
    costPriceHistory: Array.isArray(product.costPriceHistory) ? product.costPriceHistory : [],
    requiresExpiry: product.requiresExpiry ?? rules.requiresExpiry,
    expiryAlertDays: Number(product.expiryAlertDays || rules.expiryAlertDays),
    receivedDate: product.receivedDate ? String(product.receivedDate).slice(0, 10) : null,
    active: product.active !== false,
    stockUpdatedAt: product.stockUpdatedAt ?? null,
  }
}

function appendHistory(history, entry, limit = Infinity) {
  return [...(Array.isArray(history) ? history : []), entry].slice(-limit)
}

function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '')
}

export async function initializeBusinessDb() {
  await businessDb.open()

  await businessDb.transaction(
    'rw',
    [
      businessDb.products,
      businessDb.customers,
      businessDb.sales,
      businessDb.saleItems,
      businessDb.ledger,
      businessDb.suppliers,
      businessDb.purchases,
      businessDb.purchaseItems,
      businessDb.stockAdjustments,
      businessDb.settings,
      businessDb.syncQueue,
    ],
    async () => {
      const existingProducts = await businessDb.products.toArray()
      const existingSkus = new Set(existingProducts.map((product) => product.sku).filter(Boolean))
      const catalogBySku = new Map(kiranaCatalog.map((product) => [product.sku, product]))
      const catalogByNameUnit = new Map(kiranaCatalog.map((product) => [
        `${product.name.trim().toLocaleLowerCase()}|${product.unit.trim().toLocaleLowerCase()}`,
        product,
      ]))
      const shouldMigrateCatalogRules = !(await businessDb.settings.get('kirana-catalog-rules-v1'))
      const savedUser = await businessDb.settings.get('sync-user-id')
      let skuSource = [...existingProducts]
      for (const product of existingProducts) {
        const defaults = normalizeProduct(product, nextProductSku(skuSource))
        const catalogProduct = catalogBySku.get(product.sku) || catalogByNameUnit.get(
          `${product.name.trim().toLocaleLowerCase()}|${String(product.unit || 'pcs').trim().toLocaleLowerCase()}`,
        )
        if (shouldMigrateCatalogRules && catalogProduct) {
          const rules = getCatalogProductRules(catalogProduct)
          Object.assign(defaults, rules, {
            gstPercent: rules.gstPercent,
            reorderLevel: Number(product.reorderLevel) === 5 ? rules.reorderLevel : product.reorderLevel,
            priceUpdatedAt: product.priceUpdatedAt ?? null,
            priceHistory: Array.isArray(product.priceHistory) ? product.priceHistory : [],
            costPriceHistory: Array.isArray(product.costPriceHistory) ? product.costPriceHistory : [],
            receivedDate: product.receivedDate ?? null,
            active: product.active !== false,
          })
          if (savedUser?.value) {
            await businessDb.syncQueue.add({
              type: 'product',
              recordId: product.id,
              createdAt: Date.now(),
              status: 'pending',
            })
          }
        }
        if (!existingSkus.has(defaults.sku)) {
          existingSkus.add(defaults.sku)
          skuSource = [...skuSource, { sku: defaults.sku }]
        }
        await businessDb.products.update(product.id, {
          ...defaults,
          stockUpdatedAt: product.stockUpdatedAt ?? null,
        })
      }

      if (shouldMigrateCatalogRules) {
        await businessDb.settings.put({ key: 'kirana-catalog-rules-v1', value: true })
      }

      if (await businessDb.settings.get('demo-seeded') || existingProducts.length) {
        await businessDb.settings.put({ key: 'demo-seeded', value: true })
        return
      }

      const products = kiranaCatalog.map((product) => {
        const rules = getCatalogProductRules(product)
        return {
          ...product,
          ...rules,
          nameTe: '',
          costPrice: roundMoney(product.price * 0.9),
          mrp: product.price,
          stock: 0,
          stockUpdatedAt: null,
          supplierId: null,
          expiryDate: null,
          receivedDate: null,
          priceUpdatedAt: null,
          priceHistory: [],
          costPriceHistory: [],
          active: true,
        }
      })
      await businessDb.products.bulkAdd(products)

      await businessDb.settings.put({ key: 'demo-seeded', value: true })
      await businessDb.settings.put({ key: 'kirana-catalog-rules-v1', value: true })
    },
  )
}

export async function loadBusinessSnapshot() {
  const [products, customers, sales, saleItems, ledger, suppliers, purchases, purchaseItems, stockAdjustments, draft, pendingChanges] = await Promise.all([
    businessDb.products.toArray(),
    businessDb.customers.toArray(),
    businessDb.sales.orderBy('createdAt').reverse().toArray(),
    businessDb.saleItems.toArray(),
    businessDb.ledger.orderBy('createdAt').reverse().toArray(),
    businessDb.suppliers.toArray(),
    businessDb.purchases.orderBy('createdAt').reverse().toArray(),
    businessDb.purchaseItems.toArray(),
    businessDb.stockAdjustments.orderBy('createdAt').reverse().toArray(),
    businessDb.drafts.get('active'),
    businessDb.syncQueue.where('status').equals('pending').count(),
  ])

  const productsById = new Map(products.map((product) => [product.id, product]))
  return {
    products: products.map((product) => ({
      ...product,
      ...normalizeProduct(product, product.sku || ''),
    })),
    customers: customers.map((customer) => ({
      ...customer,
      creditLimit: Number(customer.creditLimit ?? 2000),
    })),
    sales: sales.map((sale) => ({
      ...sale,
      discount: sale.discount ?? 0,
      roundingAmount: sale.roundingAmount ?? 0,
      discountAuthorized: Boolean(sale.discountAuthorized),
      billNumber: sale.billNumber || formatBillNumber(sale.id),
      returnedAt: sale.returnedAt ?? null,
      returnReason: sale.returnReason ?? '',
      returnAmount: sale.returnAmount ?? 0,
      customerName: sale.customerName ?? '',
      customerPhone: sale.customerPhone ?? '',
      customerEmail: sale.customerEmail ?? '',
    })),
    saleItems: saleItems.map((item) => {
      const product = productsById.get(item.productId)
      const unitPrice = item.unitPrice ?? product?.price ?? 0
      return {
        ...item,
        productName: item.productName || product?.name || '',
        unit: item.unit || product?.unit || 'pcs',
        unitPrice,
        unitCost: item.unitCost ?? product?.costPrice ?? 0,
        gstPercent: item.gstPercent ?? product?.gstPercent ?? 0,
        gstAmount: item.gstAmount ?? 0,
        lineTotal: item.lineTotal ?? roundMoney(unitPrice * item.quantity),
        priceUnitSize: Number(item.priceUnitSize || 1),
        quantityUnit: item.quantityUnit || product?.quantityUnit || 'pc',
        isLoose: item.isLoose ?? product?.isLoose ?? false,
      }
    }),
    ledger,
    suppliers,
    purchases,
    purchaseItems,
    stockAdjustments,
    draft: draft?.items?.length
      ? {
          items: draft.items,
          paymentMethod: draft.paymentMethod,
          customerId: draft.customerId ? Number(draft.customerId) : null,
          discount: Number(draft.discount || 0),
          customerDetails: {
            name: draft.customerDetails?.name || '',
            phone: draft.customerDetails?.phone || '',
            email: draft.customerDetails?.email || '',
          },
          updatedAt: draft.updatedAt || Date.now(),
        }
      : null,
    pendingChanges,
  }
}

export function calculateBillTotals(
  items,
  productsById,
  discountAmount = 0,
  discountAuthorized = false,
) {
  if (!items.length) {
    throw new Error('Add at least one item before completing the bill.')
  }

  const quantitiesByProduct = new Map()
  for (const item of items) {
    const productId = Number(item.productId)
    quantitiesByProduct.set(
      productId,
      (quantitiesByProduct.get(productId) || 0) + Number(item.quantity),
    )
  }
  const billItems = [...quantitiesByProduct.entries()].map(([productId, itemQuantity]) => {
    const product = productsById.get(productId)
    const quantity = roundQuantity(itemQuantity)
    if (!product) {
      throw new Error('A product in this bill is no longer available.')
    }
    if (!isValidProductQuantity(product, itemQuantity) || quantity > product.stock) {
      throw new Error(`Not enough stock for ${product.name}.`)
    }
    if (product.active === false) {
      throw new Error(`${product.name} is archived and cannot be sold.`)
    }
    if (product.expiryDate && product.expiryDate < getTodayDateKey()) {
      throw new Error(`${product.name} has expired and cannot be sold.`)
    }
    return {
      product,
      quantity,
      gross: getProductAmount(product, quantity),
    }
  })

  const subtotal = roundMoney(billItems.reduce((sum, item) => sum + item.gross, 0))
  const discount = roundMoney(Number(discountAmount))
  if (!Number.isFinite(discount) || discount < 0 || discount > subtotal) {
    throw new Error('Discount must be between zero and the bill subtotal.')
  }
  if (discount > subtotal * 0.1 + 0.005 && !discountAuthorized) {
    throw new Error('Discounts above 10% require admin confirmation.')
  }

  let discountAllocated = 0
  const lines = billItems.map((item, index) => {
    const isLast = index === billItems.length - 1
    const lineDiscount = isLast
      ? roundMoney(discount - discountAllocated)
      : subtotal === 0 ? 0 : roundMoney(discount * item.gross / subtotal)
    discountAllocated = roundMoney(discountAllocated + lineDiscount)
    const lineTotal = roundMoney(item.gross - lineDiscount)
    const gstPercent = Number(item.product.gstPercent || 0)
    const taxableAmount = roundMoney(lineTotal / (1 + gstPercent / 100))
    return {
      product: item.product,
      quantity: item.quantity,
      unitPrice: item.product.price,
      unitCost: item.product.costPrice,
      gstPercent,
      gstAmount: roundMoney(lineTotal - taxableAmount),
      lineTotal,
    }
  })

  return {
    subtotal,
    discount,
    roundingAmount: roundMoney(Math.round(subtotal - discount) - (subtotal - discount)),
    total: Math.round(subtotal - discount),
    discountAuthorized: discount <= subtotal * 0.1 + 0.005 ? false : Boolean(discountAuthorized),
    items: lines,
    gstBreakdown: lines.reduce((breakdown, item) => {
      breakdown[item.gstPercent] = roundMoney((breakdown[item.gstPercent] || 0) + item.gstAmount)
      return breakdown
    }, {}),
  }
}

export async function saveBill({
  items,
  paymentMethod,
  customerId,
  customerDetails,
  discount = 0,
  discountAuthorized = false,
}) {
  if (!['cash', 'upi', 'credit'].includes(paymentMethod)) {
    throw new Error('Choose a valid payment method.')
  }
  const billCustomer = normalizeBillCustomerDetails(customerDetails)

  return businessDb.transaction(
    'rw',
    [
      businessDb.products,
      businessDb.customers,
      businessDb.sales,
      businessDb.saleItems,
      businessDb.ledger,
      businessDb.syncQueue,
    ],
    async () => {
      if (paymentMethod === 'credit' && !customerId) {
        throw new Error('Choose a customer for an udhaar sale.')
      }

      const currentProducts = new Map(
        (await businessDb.products.toArray()).map((product) => [product.id, product]),
      )
      const bill = calculateBillTotals(items, currentProducts, discount, discountAuthorized)
      const customer = paymentMethod === 'credit'
        ? await businessDb.customers.get(Number(customerId))
        : null
      if (paymentMethod === 'credit' && !customer) {
        throw new Error('Choose a valid customer for this udhaar sale.')
      }
      if (
        paymentMethod === 'credit' &&
        customer.balance + bill.total > Number(customer.creditLimit ?? 2000)
      ) {
        throw new Error(`This bill exceeds the customer's credit limit of ₹${Number(customer.creditLimit ?? 2000).toFixed(2)}.`)
      }
      const createdAt = Date.now()
      const saleId = await businessDb.sales.add({
        createdAt,
        total: bill.total,
        discount: bill.discount,
        roundingAmount: bill.roundingAmount,
        discountAuthorized: bill.discountAuthorized,
        paymentMethod,
        customerId: paymentMethod === 'credit' ? Number(customerId) : null,
        ...billCustomer,
        returnedAt: null,
        returnReason: '',
      })
      await businessDb.sales.update(saleId, { billNumber: formatBillNumber(saleId) })

      for (const item of bill.items) {
        const { product, ...saleItem } = item
        await businessDb.saleItems.add({
          ...saleItem,
          saleId,
          productId: product.id,
          productName: product.name,
          unit: product.unit || 'pcs',
          quantityUnit: product.quantityUnit || 'pc',
          priceUnitSize: Number(product.priceUnitSize || 1),
          isLoose: Boolean(product.isLoose),
        })
        await businessDb.products.update(product.id, {
          stock: Math.max(0, roundQuantity(product.stock - item.quantity)),
          stockUpdatedAt: createdAt,
        })
      }

      if (paymentMethod === 'credit') {
        await businessDb.customers.update(customer.id, { balance: roundMoney(customer.balance + bill.total) })
        await businessDb.ledger.add({
          customerId: customer.id,
          type: 'credit',
          amount: bill.total,
          saleId,
          createdAt,
        })
      }

      await businessDb.syncQueue.add({ type: 'sale', recordId: saleId, createdAt, status: 'pending' })
      return {
        saleId,
        billNumber: formatBillNumber(saleId),
        total: bill.total,
        discount: bill.discount,
        roundingAmount: bill.roundingAmount,
        gstBreakdown: bill.gstBreakdown,
      }
    },
  )
}

function validateProduct(product, products, currentId, allowBelowCost = false) {
  const name = typeof product.name === 'string' ? product.name.trim() : ''
  const sku = (product.sku || '').trim() || nextProductSku(products)
  const price = Number(product.price)
  const costPrice = Number(product.costPrice)
  const stock = Number(product.stock)
  const reorderLevel = Number(product.reorderLevel)
  const mrp = Number(product.mrp ?? price)
  const gstPercent = Number(product.gstPercent ?? getCatalogProductRules(product).gstPercent)
  const rules = getCatalogProductRules(product)
  const quantityUnit = product.quantityUnit || rules.quantityUnit
  const isLoose = product.isLoose ?? rules.isLoose
  const priceUnitSize = Number(product.priceUnitSize ?? rules.priceUnitSize ?? 1)
  const rawExpiry = (product.expiryDate || '').trim()
  const expiryDate = rawExpiry ? rawExpiry.slice(0, 10) : null
  const unit = (product.unit || '').trim() || 'pcs'
  const category = (product.category || '').trim() || 'General'
  const normalizedName = name.toLocaleLowerCase()
  const normalizedUnit = unit.toLocaleLowerCase()

  if (
    !name ||
      !Number.isFinite(price) || price < 0 ||
    !Number.isFinite(costPrice) || costPrice < 0 ||
      !Number.isFinite(stock) || stock < 0 || Math.abs(stock - roundQuantity(stock)) > 1e-8 ||
      !Number.isFinite(reorderLevel) || reorderLevel < 0 || Math.abs(reorderLevel - roundQuantity(reorderLevel)) > 1e-8 ||
      !Number.isFinite(mrp) || mrp < price ||
      !ALLOWED_QUANTITY_UNITS.has(quantityUnit) ||
      !Number.isFinite(priceUnitSize) || priceUnitSize <= 0 ||
      !Number.isFinite(gstPercent) || gstPercent < 0 || gstPercent > 100 ||
    (expiryDate && !isValidDate(expiryDate)) ||
    (product.supplierId && (!Number.isSafeInteger(Number(product.supplierId)) || Number(product.supplierId) <= 0))
  ) {
    throw new Error('Enter a name, non-negative prices and stock, a valid GST rate, and a valid expiry date.')
  }
  if (!isLoose && (!Number.isInteger(stock) || !Number.isInteger(reorderLevel))) {
    throw new Error('Packaged products must use whole-number stock and reorder quantities.')
  }
  if (price < costPrice && !allowBelowCost) {
    throw new Error('Selling price is below cost. Confirm this loss-making price before saving.')
  }
  if (rules.requiresExpiry && !expiryDate) {
    throw new Error('Enter an expiry date for this product category.')
  }

  if (products.some((existing) => existing.id !== currentId && existing.sku === sku)) {
    throw new Error(`SKU ${sku} is already in use.`)
  }
  if (products.some((existing) => (
    existing.id !== currentId &&
    existing.name.trim().toLocaleLowerCase() === normalizedName &&
    String(existing.unit || 'pcs').trim().toLocaleLowerCase() === normalizedUnit
  ))) {
    throw new Error(`${name} (${unit}) already exists.`)
  }

  return {
    sku,
    name,
    nameTe: product.nameTe?.trim() || '',
    category,
    unit,
    quantityUnit,
    priceUnitSize: roundQuantity(priceUnitSize),
    isLoose: Boolean(isLoose),
    price: roundMoney(price),
    costPrice: roundMoney(costPrice),
    mrp: roundMoney(mrp),
    gstPercent,
    stock: roundQuantity(stock),
    reorderLevel: roundQuantity(reorderLevel),
    dailyPrice: Boolean(product.dailyPrice ?? rules.dailyPrice),
    priceUpdatedAt: product.priceUpdatedAt ?? null,
    priceHistory: Array.isArray(product.priceHistory) ? product.priceHistory : [],
    costPriceHistory: Array.isArray(product.costPriceHistory) ? product.costPriceHistory : [],
    requiresExpiry: Boolean(product.requiresExpiry ?? rules.requiresExpiry),
    expiryAlertDays: Number(product.expiryAlertDays || rules.expiryAlertDays),
    receivedDate: product.receivedDate ?? null,
    active: product.active !== false,
    supplierId: product.supplierId ? Number(product.supplierId) : null,
    expiryDate,
  }
}

async function validateSupplierReference(product) {
  if (product.supplierId && !(await businessDb.suppliers.get(product.supplierId))) {
    throw new Error('Choose a supplier that exists in this business.')
  }
}

export async function addProduct(product, { allowBelowCost = false } = {}) {
  return businessDb.transaction('rw', [businessDb.products, businessDb.suppliers, businessDb.syncQueue], async () => {
      const products = await businessDb.products.toArray()
      const cleanProduct = validateProduct(product, products, undefined, allowBelowCost)
      await validateSupplierReference(cleanProduct)
      const createdAt = Date.now()
      const id = await businessDb.products.add({
        ...cleanProduct,
        priceUpdatedAt: cleanProduct.dailyPrice ? createdAt : cleanProduct.priceUpdatedAt,
        stockUpdatedAt: cleanProduct.stock > 0 ? createdAt : null,
      })

      await businessDb.syncQueue.add({ type: 'product', recordId: id, createdAt, status: 'pending' })
    return id
  })
}

export async function addProducts(newProducts, { allowBelowCost = false } = {}) {
  if (!Array.isArray(newProducts) || !newProducts.length) {
    throw new Error('Add at least one product.')
  }

  return businessDb.transaction('rw', [businessDb.products, businessDb.suppliers, businessDb.syncQueue], async () => {
    const products = await businessDb.products.toArray()
    const createdAt = Date.now()
    const productIds = []

    for (const product of newProducts) {
      const cleanProduct = validateProduct(product, products, undefined, allowBelowCost)
      await validateSupplierReference(cleanProduct)
      const id = await businessDb.products.add({
        ...cleanProduct,
        priceUpdatedAt: cleanProduct.dailyPrice ? createdAt : cleanProduct.priceUpdatedAt,
        stockUpdatedAt: cleanProduct.stock > 0 ? createdAt : null,
      })
      await businessDb.syncQueue.add({ type: 'product', recordId: id, createdAt, status: 'pending' })
      products.push({ ...cleanProduct, id })
      productIds.push(id)
    }

    return productIds
  })
}

export async function updateProduct(productId, product, { allowBelowCost = false } = {}) {
  return businessDb.transaction('rw', [businessDb.products, businessDb.suppliers, businessDb.syncQueue], async () => {
      const products = await businessDb.products.toArray()
      const current = products.find((entry) => entry.id === Number(productId))
      if (!current) {
        throw new Error('That product is no longer available.')
      }
      const cleanProduct = validateProduct(
        { ...current, ...product },
        products,
        current.id,
        allowBelowCost,
      )
      await validateSupplierReference(cleanProduct)
      const createdAt = Date.now()
      const priceChanged = cleanProduct.price !== current.price
      await businessDb.products.update(current.id, {
        ...cleanProduct,
        priceUpdatedAt: priceChanged ? createdAt : current.priceUpdatedAt ?? null,
        priceHistory: priceChanged
          ? appendHistory(current.priceHistory, {
              oldPrice: current.price,
              newPrice: cleanProduct.price,
              changedAt: createdAt,
            })
          : current.priceHistory ?? [],
        stockUpdatedAt: cleanProduct.stock === current.stock ? current.stockUpdatedAt ?? null : createdAt,
      })
      await businessDb.syncQueue.add({ type: 'product', recordId: current.id, createdAt, status: 'pending' })
  })
}

export async function setProductActive(productId, active) {
  return businessDb.transaction('rw', [businessDb.products, businessDb.syncQueue], async () => {
    const product = await businessDb.products.get(Number(productId))
    if (!product) throw new Error('That product is no longer available.')
    const createdAt = Date.now()
    await businessDb.products.update(product.id, { active: Boolean(active) })
    await businessDb.syncQueue.add({ type: 'product', recordId: product.id, createdAt, status: 'pending' })
  })
}

export async function markDailyPriceUpdated(productId) {
  return businessDb.transaction('rw', [businessDb.products, businessDb.syncQueue], async () => {
    const product = await businessDb.products.get(Number(productId))
    if (!product || !product.dailyPrice) {
      throw new Error('This item is not configured for daily price checks.')
    }
    const createdAt = Date.now()
    await businessDb.products.update(product.id, { priceUpdatedAt: createdAt })
    await businessDb.syncQueue.add({ type: 'product', recordId: product.id, createdAt, status: 'pending' })
  })
}

export async function deleteProduct(productId) {
  return businessDb.transaction(
      'rw',
      [businessDb.products, businessDb.saleItems, businessDb.purchaseItems, businessDb.stockAdjustments, businessDb.syncQueue],
      async () => {
        const product = await businessDb.products.get(Number(productId))
        if (!product) {
          throw new Error('That product is no longer available.')
        }
        const [saleItems, purchaseItems, adjustments] = await Promise.all([
          businessDb.saleItems.where('productId').equals(product.id).count(),
          businessDb.purchaseItems.where('productId').equals(product.id).count(),
          businessDb.stockAdjustments.where('productId').equals(product.id).count(),
        ])
        if (saleItems || purchaseItems || adjustments) {
          throw new Error('Products with sales, purchases, or stock history cannot be deleted.')
        }
        await businessDb.products.delete(product.id)
        await businessDb.syncQueue.add({ type: 'product-delete', recordId: product.id, createdAt: Date.now(), status: 'pending' })
      },
  )
}

export async function importKiranaCatalog() {
  return businessDb.transaction('rw', [businessDb.products, businessDb.syncQueue], async () => {
      const products = await businessDb.products.toArray()
      const existingSkus = new Set(products.map((product) => product.sku).filter(Boolean))
      const existingNames = new Set(products.map((product) => (
        `${product.name.trim().toLocaleLowerCase()}|${String(product.unit || 'pcs').trim().toLocaleLowerCase()}`
      )))
      const createdAt = Date.now()
      let added = 0

      for (const catalogProduct of kiranaCatalog) {
        const nameKey = `${catalogProduct.name.trim().toLocaleLowerCase()}|${catalogProduct.unit.trim().toLocaleLowerCase()}`
        if (existingSkus.has(catalogProduct.sku) || existingNames.has(nameKey)) {
          continue
        }
        const rules = getCatalogProductRules(catalogProduct)
        const product = {
          ...catalogProduct,
          ...rules,
          nameTe: '',
          costPrice: roundMoney(catalogProduct.price * 0.9),
          mrp: catalogProduct.price,
          stock: rules.isLoose ? 25 : Math.max(rules.reorderLevel * 2 || 20, 20),
          supplierId: null,
          expiryDate: rules.requiresExpiry ? '2027-12-31' : null,
          receivedDate: getTodayDateKey(),
          stockUpdatedAt: createdAt,
          priceUpdatedAt: null,
          priceHistory: [],
          costPriceHistory: [],
          active: true,
        }
        const id = await businessDb.products.add(product)
        await businessDb.syncQueue.add({ type: 'product', recordId: id, createdAt, status: 'pending' })
        existingSkus.add(product.sku)
        existingNames.add(nameKey)
        added += 1
      }
      return added
  })
}

export async function adjustProductStock(productId, delta, reason = 'Correction') {
  const quantityChange = Number(delta)
  if (!Number.isFinite(quantityChange) || quantityChange === 0 || Math.abs(quantityChange - roundQuantity(quantityChange)) > 1e-8) {
      throw new Error('Enter a non-zero stock change with at most three decimal places.')
  }
  if (!['Damage', 'Expired', 'Spillage', 'Correction'].includes(reason)) {
      throw new Error('Choose a valid stock adjustment reason.')
  }

  return businessDb.transaction(
      'rw',
      [businessDb.products, businessDb.stockAdjustments, businessDb.syncQueue],
      async () => {
    const product = await businessDb.products.get(productId)
      if (!product || product.stock + quantityChange < 0) {
      throw new Error('Stock cannot be reduced below zero.')
    }
    if (!product.isLoose && !Number.isInteger(quantityChange)) {
      throw new Error('Packaged products require whole-number stock adjustments.')
    }

    const createdAt = Date.now()
    await businessDb.products.update(productId, {
        stock: roundQuantity(product.stock + quantityChange),
      stockUpdatedAt: createdAt,
    })
      const adjustmentId = await businessDb.stockAdjustments.add({
        productId: product.id,
        quantityChange,
        reason,
        createdAt,
      })
    await businessDb.syncQueue.add({
      type: 'stock-adjustment',
        recordId: adjustmentId,
      createdAt,
      status: 'pending',
    })
      },
  )
}

export async function quickRestockProduct(productId, targetStock, extra = {}) {
  const product = await businessDb.products.get(productId)
  if (!product) return null
  const now = Date.now()
  const stock = Math.max(0, roundQuantity(targetStock))
  await businessDb.products.update(productId, {
    stock,
    stockUpdatedAt: now,
    ...extra,
  })
  return stock
}

export async function addSupplier(supplier) {
  const name = (supplier.name || '').trim()
  const phone = (supplier.phone || '').trim()
  const address = (supplier.address || '').trim()
  if (!name || name.length > 120 || phone.length > 32 || address.length > 240) {
      throw new Error('Enter a supplier name and valid contact details.')
  }

  return businessDb.transaction('rw', [businessDb.suppliers, businessDb.syncQueue], async () => {
      const id = await businessDb.suppliers.add({ name, phone, address })
      await businessDb.syncQueue.add({ type: 'supplier', recordId: id, createdAt: Date.now(), status: 'pending' })
      return id
  })
}

export async function savePurchase({ supplierId, items, allowBelowCost = false }) {
  if (!Array.isArray(items) || !items.length) {
      throw new Error('Add at least one item to the purchase.')
  }
  const numericSupplierId = Number(supplierId)
  return businessDb.transaction(
      'rw',
      [businessDb.products, businessDb.suppliers, businessDb.purchases, businessDb.purchaseItems, businessDb.syncQueue],
      async () => {
        const supplier = await businessDb.suppliers.get(numericSupplierId)
        if (!supplier) {
          throw new Error('Choose a valid supplier.')
        }
        const products = new Map((await businessDb.products.toArray()).map((product) => [product.id, product]))
        const purchaseLines = items.map((item) => {
          const product = products.get(Number(item.productId))
          const quantity = Number(item.quantity)
          const unitCost = Number(item.unitCost)
          if (
            !product ||
            !isValidProductQuantity(product, quantity) ||
            !Number.isFinite(unitCost) || unitCost < 0
          ) {
            throw new Error('Check each purchase item, quantity, and cost price.')
          }
          if (unitCost > product.price && !allowBelowCost) {
            throw new Error(`Purchase cost exceeds selling price for ${product.name}; confirm to continue.`)
          }
          return { product, quantity: roundQuantity(quantity), unitCost: roundMoney(unitCost) }
        })
        if (new Set(purchaseLines.map((item) => item.product.id)).size !== purchaseLines.length) {
          throw new Error('Add each product only once to a purchase.')
        }
        const total = roundMoney(purchaseLines.reduce(
          (sum, item) => sum + getProductAmount(item.product, item.quantity, item.unitCost),
          0,
        ))
        const createdAt = Date.now()
        const purchaseId = await businessDb.purchases.add({ supplierId: supplier.id, createdAt, total })

        for (const item of purchaseLines) {
          await businessDb.purchaseItems.add({
            purchaseId,
            productId: item.product.id,
            quantity: item.quantity,
            unitCost: item.unitCost,
            priceUnitSize: Number(item.product.priceUnitSize || 1),
            quantityUnit: item.product.quantityUnit || 'pc',
          })
          await businessDb.products.update(item.product.id, {
            stock: roundQuantity(item.product.stock + item.quantity),
            costPrice: item.unitCost,
            costPriceHistory: appendHistory(item.product.costPriceHistory, {
              price: item.unitCost,
              changedAt: createdAt,
            }, 5),
            supplierId: supplier.id,
            stockUpdatedAt: createdAt,
            receivedDate: getTodayDateKey(),
          })
        }
        await businessDb.syncQueue.add({ type: 'purchase', recordId: purchaseId, createdAt, status: 'pending' })
        return { purchaseId, total }
      },
  )
}

export async function bulkUpdateCategoryPrices(category, percentChange, { allowBelowCost = false } = {}) {
  const normalizedCategory = (category || '').trim()
  const percent = Number(percentChange)
  if (!normalizedCategory || !Number.isFinite(percent) || percent <= -100 || percent > 1000) {
      throw new Error('Choose a category and a price change greater than -100%.')
  }

  return businessDb.transaction('rw', [businessDb.products, businessDb.syncQueue], async () => {
      const products = await businessDb.products.where('category').equals(normalizedCategory).toArray()
      if (!products.length) {
        throw new Error('There are no products in that category.')
      }
      const updatedPrices = products.map((product) => roundMoney(product.price * (1 + percent / 100)))
      if (products.some((product, index) => updatedPrices[index] < product.costPrice) && !allowBelowCost) {
        throw new Error('This change would price items below cost. Confirm the loss-making update to continue.')
      }
      const createdAt = Date.now()
      for (const [index, product] of products.entries()) {
        const price = updatedPrices[index]
        await businessDb.products.update(product.id, {
          price,
          mrp: roundMoney(product.mrp === product.price ? price : Math.max(product.mrp, price)),
          priceUpdatedAt: createdAt,
          priceHistory: appendHistory(product.priceHistory, {
            oldPrice: product.price,
            newPrice: price,
            changedAt: createdAt,
          }),
        })
        await businessDb.syncQueue.add({ type: 'product', recordId: product.id, createdAt, status: 'pending' })
      }
      return products.length
  })
}

export async function bulkRestockProducts({
  productIds,
  supplierId = null,
  quantityMode = 'fixed',
  fixedQuantity = 20,
  reason = 'Correction',
} = {}) {
  return businessDb.transaction(
    'rw',
    [businessDb.products, businessDb.stockAdjustments, businessDb.suppliers, businessDb.syncQueue],
    async () => {
      let targetProducts
      const allProducts = await businessDb.products.toArray()
      if (Array.isArray(productIds) && productIds.length > 0) {
        const idSet = new Set(productIds.map(Number))
        targetProducts = allProducts.filter((p) => idSet.has(p.id) && p.active !== false)
      } else {
        targetProducts = allProducts.filter((p) => p.active !== false && p.stock <= p.reorderLevel)
      }

      if (!targetProducts.length) {
        throw new Error('No eligible products found to restock.')
      }

      const numericSupplierId = supplierId ? Number(supplierId) : null
      if (numericSupplierId && !(await businessDb.suppliers.get(numericSupplierId))) {
        throw new Error('Selected supplier does not exist.')
      }

      const createdAt = Date.now()
      const today = getTodayDateKey()
      let updatedCount = 0

      for (const product of targetProducts) {
        let quantityToAdd = 0
        if (quantityMode === 'reorderLevel') {
          const needed = Math.max(product.reorderLevel * 2 - product.stock, 5)
          quantityToAdd = product.isLoose ? roundQuantity(needed) : Math.ceil(needed)
        } else {
          const qty = Number(fixedQuantity) || 20
          quantityToAdd = product.isLoose ? roundQuantity(qty) : Math.round(qty)
        }

        if (quantityToAdd <= 0) continue

        const newStock = roundQuantity(product.stock + quantityToAdd)
        await businessDb.products.update(product.id, {
          stock: newStock,
          stockUpdatedAt: createdAt,
          receivedDate: today,
          ...(numericSupplierId ? { supplierId: numericSupplierId } : {}),
        })

        const adjustmentId = await businessDb.stockAdjustments.add({
          productId: product.id,
          quantityChange: quantityToAdd,
          reason: ['Damage', 'Expired', 'Spillage', 'Correction'].includes(reason) ? reason : 'Correction',
          createdAt,
        })

        await businessDb.syncQueue.add({
          type: 'stock-adjustment',
          recordId: adjustmentId,
          createdAt,
          status: 'pending',
        })

        await businessDb.syncQueue.add({
          type: 'product',
          recordId: product.id,
          createdAt,
          status: 'pending',
        })

        updatedCount += 1
      }

      return updatedCount
    },
  )
}

export async function importProducts(importedProducts, { allowBelowCost = false } = {}) {
  if (!Array.isArray(importedProducts) || !importedProducts.length) {
      throw new Error('The CSV file does not contain any products.')
  }
  return businessDb.transaction('rw', [businessDb.products, businessDb.suppliers, businessDb.syncQueue], async () => {
      let products = await businessDb.products.toArray()
      const skuToProduct = new Map(products.filter((product) => product.sku).map((product) => [product.sku, product]))
      const createdAt = Date.now()
      let imported = 0

      for (const row of importedProducts) {
        const sku = (row.sku || '').trim()
        const existing = sku ? skuToProduct.get(sku) : null
        const cleanProduct = validateProduct(
          { ...(existing || {}), ...row, sku: sku || nextProductSku(products) },
          products,
          existing?.id,
          allowBelowCost,
        )
        await validateSupplierReference(cleanProduct)
        if (existing) {
          const priceChanged = cleanProduct.price !== existing.price
          await businessDb.products.update(existing.id, {
            ...cleanProduct,
            priceUpdatedAt: priceChanged ? createdAt : existing.priceUpdatedAt ?? null,
            priceHistory: priceChanged
              ? appendHistory(existing.priceHistory, {
                  oldPrice: existing.price,
                  newPrice: cleanProduct.price,
                  changedAt: createdAt,
                })
              : existing.priceHistory ?? [],
            stockUpdatedAt: cleanProduct.stock === existing.stock ? existing.stockUpdatedAt ?? null : createdAt,
          })
        } else {
          const id = await businessDb.products.add({
            ...cleanProduct,
            priceUpdatedAt: cleanProduct.dailyPrice ? createdAt : cleanProduct.priceUpdatedAt,
            stockUpdatedAt: cleanProduct.stock > 0 ? createdAt : null,
          })
          const inserted = { ...cleanProduct, id }
          products = [...products, inserted]
          skuToProduct.set(cleanProduct.sku, inserted)
        }
        await businessDb.syncQueue.add({
          type: 'product',
          recordId: existing ? existing.id : products[products.length - 1].id,
          createdAt,
          status: 'pending',
        })
        imported += 1
      }
      return imported
  })
}

export async function addCustomer(customer) {
  const name = String(customer.name || '').trim()
  const phone = normalizePhone(customer.phone)
  const creditLimit = Number(customer.creditLimit ?? 2000)
  if (!name || !/^\d{10}$/.test(phone) || !Number.isFinite(creditLimit) || creditLimit < 0) {
    throw new Error('Enter a customer name, 10-digit phone number, and valid credit limit.')
  }

  return businessDb.transaction('rw', [businessDb.customers, businessDb.syncQueue], async () => {
    const id = await businessDb.customers.add({
      name,
      nameTe: customer.nameTe?.trim() || name,
      phone,
      balance: 0,
      creditLimit: roundMoney(creditLimit),
    })
    await businessDb.syncQueue.add({ type: 'customer', recordId: id, createdAt: Date.now(), status: 'pending' })
    return id
  })
}

export async function updateCustomerCreditLimit(customerId, creditLimit) {
  const limit = Number(creditLimit)
  if (!Number.isFinite(limit) || limit < 0) {
    throw new Error('Enter a valid credit limit.')
  }
  return businessDb.transaction('rw', [businessDb.customers, businessDb.syncQueue], async () => {
    const customer = await businessDb.customers.get(Number(customerId))
    if (!customer) throw new Error('Choose a valid customer.')
    const createdAt = Date.now()
    await businessDb.customers.update(customer.id, { creditLimit: roundMoney(limit) })
    await businessDb.syncQueue.add({ type: 'customer', recordId: customer.id, createdAt, status: 'pending' })
  })
}
export async function recordCreditPayment(customerId, amount) {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Enter a payment amount greater than zero.')
  }

  return businessDb.transaction('rw', [businessDb.customers, businessDb.ledger, businessDb.syncQueue], async () => {
    const customer = await businessDb.customers.get(Number(customerId))
    if (!customer) {
      throw new Error('Choose a valid customer.')
    }
    if (amount > customer.balance) {
      throw new Error('Payment cannot be more than the customer balance.')
    }

    const createdAt = Date.now()
    await businessDb.customers.update(customer.id, { balance: customer.balance - amount })
    await businessDb.ledger.add({
      customerId: customer.id,
      type: 'payment',
      amount,
      createdAt,
    })
    await businessDb.syncQueue.add({
      type: 'credit-payment',
      recordId: customer.id,
      createdAt,
      status: 'pending',
    })
  })
}

export async function returnBill(saleId, reason) {
  const returnReason = String(reason || '').trim()
  if (!returnReason || returnReason.length > 200) {
    throw new Error('Enter a return or cancellation reason (up to 200 characters).')
  }

  return businessDb.transaction(
    'rw',
    [
      businessDb.products,
      businessDb.sales,
      businessDb.saleItems,
      businessDb.customers,
      businessDb.ledger,
      businessDb.syncQueue,
    ],
    async () => {
      const sale = await businessDb.sales.get(Number(saleId))
      if (!sale) throw new Error('That bill is no longer available.')
      if (sale.returnedAt) throw new Error('This bill has already been returned or cancelled.')

      const items = await businessDb.saleItems.where('saleId').equals(sale.id).toArray()
      if (!items.length) throw new Error('The bill has no saved items to return.')
      const createdAt = Date.now()
      for (const item of items) {
        const product = await businessDb.products.get(item.productId)
        if (!product) throw new Error(`The product for bill item ${item.productName} is missing.`)
        await businessDb.products.update(product.id, {
          stock: roundQuantity(product.stock + item.quantity),
          stockUpdatedAt: createdAt,
        })
        await businessDb.syncQueue.add({
          type: 'product',
          recordId: product.id,
          createdAt,
          status: 'pending',
        })
      }

      if (sale.paymentMethod === 'credit' && sale.customerId) {
        const customer = await businessDb.customers.get(sale.customerId)
        if (!customer) throw new Error('The customer for this credit bill is missing.')
        await businessDb.customers.update(customer.id, {
          balance: roundMoney(Math.max(0, customer.balance - sale.total)),
        })
        await businessDb.ledger.add({
          customerId: customer.id,
          type: 'return',
          amount: sale.total,
          saleId: sale.id,
          createdAt,
        })
        await businessDb.syncQueue.add({
          type: 'customer',
          recordId: customer.id,
          createdAt,
          status: 'pending',
        })
      }

      await businessDb.sales.update(sale.id, {
        returnedAt: createdAt,
        returnReason,
        returnAmount: sale.total,
      })
      await businessDb.syncQueue.add({
        type: 'sale',
        recordId: sale.id,
        createdAt,
        status: 'pending',
      })
      return { saleId: sale.id, total: sale.total }
    },
  )
}
