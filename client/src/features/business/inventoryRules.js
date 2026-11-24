const LOOSE_CATEGORIES = new Set([
  'Rice',
  'Grains',
  'Pulses',
  'Spices',
  'Oil',
  'Sugar',
  'Vegetables',
  'Fruits',
])

const REORDER_LEVELS = {
  Rice: 10,
  Grains: 10,
  Pulses: 10,
  Oil: 8,
  Ghee: 5,
  Spices: 5,
  Dairy: 5,
  Beverages: 6,
  Snacks: 10,
  Sugar: 10,
  Household: 5,
  'Personal Care': 5,
  Baby: 3,
  Vegetables: 5,
  Fruits: 5,
  'Dry Fruits': 3,
  Misc: 3,
}

const EXPIRY_REQUIRED_CATEGORIES = new Set([
  'Dairy',
  'Snacks',
  'Beverages',
  'Baby',
  'Personal Care',
  'Spices',
])

export const ALLOWED_QUANTITY_UNITS = new Set([
  'kg',
  'g',
  'L',
  'ml',
  'pc',
  'pack',
  'dozen',
  'bunch',
  'strip',
  'roll',
])

const money = (value) => Math.round((value + Number.EPSILON) * 100) / 100

function parseCatalogUnit(label) {
  const match = /^\s*(\d+(?:\.\d+)?)\s*(kg|g|l|ml|pc|pcs|pack|dozen|bunch|roll|strip|sachet|bags?)\s*$/i.exec(label || '')
  if (match) {
    return { quantity: Number(match[1]), unit: match[2].toLowerCase() }
  }
  const packMatch = /^\s*(\d+(?:\.\d+)?)-pack\s*$/i.exec(label || '')
  return packMatch ? { quantity: Number(packMatch[1]), unit: 'pack' } : null
}

function quantityUnitFor(parsed, isLoose) {
  if (!parsed) return 'pc'
  if (isLoose) {
    if (parsed.unit === 'kg' || parsed.unit === 'g') return 'kg'
    if (parsed.unit === 'l' || parsed.unit === 'ml') return 'L'
    if (parsed.unit === 'pcs' || parsed.unit === 'pc') return 'pc'
    if (parsed.unit === 'dozen' || parsed.unit === 'bunch') return parsed.unit
  }
  if (parsed.unit === 'roll' || parsed.unit === 'strip') return parsed.unit
  if ((parsed.unit === 'pc' || parsed.unit === 'pcs') && parsed.quantity === 1) return 'pc'
  return 'pack'
}

function priceUnitSizeFor(parsed, quantityUnit, isLoose) {
  if (!parsed || !isLoose) return 1
  if (quantityUnit === 'kg' && parsed.unit === 'g') return parsed.quantity / 1000
  if (quantityUnit === 'L' && parsed.unit === 'ml') return parsed.quantity / 1000
  return parsed.quantity
}

export function getCatalogProductRules(product) {
  const parsedUnit = parseCatalogUnit(product.unit)
  const isLoose =
    LOOSE_CATEGORIES.has(product.category) &&
    !(product.category === 'Oil' && /pouch|bottle|pack/i.test(product.name))
  const quantityUnit = quantityUnitFor(parsedUnit, isLoose)
  const dailyPrice = product.category === 'Vegetables' || product.category === 'Fruits'
  const personalCareItem = /diaper|soap|lotion|shampoo|wipes|powder/i.test(product.name)
  const gstPercent =
    product.category === 'Household' ||
    product.category === 'Personal Care' ||
    (product.category === 'Baby' && personalCareItem)
      ? 18
      : ['Rice', 'Grains', 'Pulses', 'Vegetables', 'Fruits'].includes(product.category)
        ? 0
        : 5

  return {
    quantityUnit,
    priceUnitSize: priceUnitSizeFor(parsedUnit, quantityUnit, isLoose),
    isLoose,
    dailyPrice,
    reorderLevel: REORDER_LEVELS[product.category] ?? 5,
    requiresExpiry: EXPIRY_REQUIRED_CATEGORIES.has(product.category),
    expiryAlertDays: product.category === 'Dairy' ? 3 : 30,
    gstPercent,
  }
}

function getBillCustomerValues(details = {}) {
  return {
    customerName: String(details?.name || '').trim(),
    customerPhone: String(details?.phone || '').replace(/\D/g, ''),
    customerEmail: String(details?.email || '').trim().toLowerCase(),
  }
}

export function isValidBillCustomerDetails(details) {
  if (!details) return true
  const { customerName, customerPhone, customerEmail } = getBillCustomerValues(details)
  if (customerName.length > 80) return false
  if (customerPhone && !/^\d{10}$/.test(customerPhone)) return false
  if (customerEmail && (customerEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail))) return false
  return true
}

export function normalizeBillCustomerDetails(details = {}) {
  if (!isValidBillCustomerDetails(details)) {
    throw new Error('Please enter a valid customer name, 10-digit phone number, or email address.')
  }
  return getBillCustomerValues(details)
}

export function getProductAmount(product, quantity, price = product.price) {
  const unitSize = Number(product.priceUnitSize || 1)
  return money(Number(price) * Number(quantity) / unitSize)
}

export function isValidProductQuantity(product, quantity) {
  const value = Number(quantity)
  return (
    Number.isFinite(value) &&
    value > 0 &&
    Math.abs(value * 1000 - Math.round(value * 1000)) < 1e-7 &&
    (product.isLoose !== false || Math.abs(value - Math.round(value)) < 1e-7)
  )
}

export function getTodayDateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function formatBillNumber(id) {
  return `BILL-${String(id).padStart(6, '0')}`
}
