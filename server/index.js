import 'dotenv/config'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import bcrypt from 'bcryptjs'
import compression from 'compression'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import connectPgSimple from 'connect-pg-simple'
import express from 'express'
import nodemailer from 'nodemailer'
import session from 'express-session'
import pg from 'pg'

const { Pool } = pg
const port = Number(process.env.PORT || 3001)
const databaseUrl = process.env.DATABASE_URL
const sessionSecret = process.env.SESSION_SECRET

if (!databaseUrl) {
  throw new Error('DATABASE_URL is required. Copy server/.env.example to server/.env and configure it.')
}

if (!sessionSecret || sessionSecret.length < 32) {
  throw new Error('SESSION_SECRET must contain at least 32 characters.')
}

const pool = new Pool({ connectionString: databaseUrl })
const app = express()
const PgSession = connectPgSimple(session)
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const dummyPasswordHash = bcrypt.hashSync('not-a-real-password', 12)

app.set('trust proxy', 1)
app.use((_req, res, next) => {
  res.setHeader('Permissions-Policy', 'unload=*')
  next()
})
app.use(compression())
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  }),
)
app.use(express.json({ limit: '10mb' }))

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again after 15 minutes.' },
})

const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many contact submissions. Please try again after an hour.' },
})
app.use(
  session({
    name: 'obito.sid',
    store: new PgSession({ pool, createTableIfMissing: true }),
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    },
  }),
)

const asyncHandler = (handler) => (request, response, next) => {
  Promise.resolve(handler(request, response, next)).catch(next)
}

const validEmail = (email) =>
  email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const isId = (value) => Number.isSafeInteger(value) && value > 0
const isMoney = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0
const isSignedMoney = (value) => typeof value === 'number' && Number.isFinite(value)
const isTimestamp = (value) => Number.isSafeInteger(value) && value >= 0
const isOptionalTimestamp = (value) => value === null || value === undefined || isTimestamp(value)
const quantityUnits = new Set(['kg', 'g', 'L', 'ml', 'pc', 'pack', 'dozen', 'bunch', 'strip', 'roll'])
const isQuantity = (value, allowZero = true) =>
  typeof value === 'number' &&
  Number.isFinite(value) &&
  (allowZero ? value >= 0 : value > 0) &&
  Math.abs(value * 1000 - Math.round(value * 1000)) < 1e-7
const formatDateClean = (value) => {
  if (!value) return null
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  if (typeof value === 'string') return value.slice(0, 10)
  return null
}

const isOptionalDate = (value) => {
  if (value === null || value === undefined) return true
  if (typeof value !== 'string') return false
  const clean = value.length > 10 ? value.slice(0, 10) : value
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(clean) &&
    Number.isFinite(new Date(`${clean}T00:00:00Z`).getTime()) &&
    new Date(`${clean}T00:00:00Z`).toISOString().slice(0, 10) === clean
  )
}

const isValidBusinessSnapshot = (snapshot) => {
  if (!isRecord(snapshot)) {
    return false
  }

  const collections = [
    'products',
    'customers',
    'sales',
    'saleItems',
    'ledger',
    'suppliers',
    'purchases',
    'purchaseItems',
    'stockAdjustments',
  ]
  if (collections.some((key) => !Array.isArray(snapshot[key]) || snapshot[key].length > 20000)) {
    return false
  }

  const hasUniqueIds = (rows) => {
    const ids = rows.map((row) => row?.id)
    return ids.every(isId) && new Set(ids).size === ids.length
  }
  const productNameUnits = snapshot.products
    .filter((row) => isRecord(row) && typeof row.name === 'string' && typeof row.unit === 'string')
    .map((row) => `${row.name.trim().toLocaleLowerCase()}|${row.unit.trim().toLocaleLowerCase()}`)
  const productNameUnitsUnique =
    productNameUnits.length === snapshot.products.length &&
    new Set(productNameUnits).size === productNameUnits.length
  const productsValid =
    hasUniqueIds(snapshot.products) &&
    productNameUnitsUnique &&
    snapshot.products.every(
      (row) =>
        isRecord(row) &&
        typeof row.name === 'string' &&
        row.name.trim().length > 0 &&
        typeof row.nameTe === 'string' &&
        typeof row.category === 'string' &&
        typeof row.sku === 'string' &&
        row.sku.length <= 80 &&
        typeof row.unit === 'string' &&
        (row.quantityUnit === undefined || quantityUnits.has(row.quantityUnit)) &&
        (row.priceUnitSize === undefined || (typeof row.priceUnitSize === 'number' && Number.isFinite(row.priceUnitSize) && row.priceUnitSize > 0)) &&
        (row.isLoose === undefined || typeof row.isLoose === 'boolean') &&
        (row.dailyPrice === undefined || typeof row.dailyPrice === 'boolean') &&
        isOptionalTimestamp(row.priceUpdatedAt) &&
        (row.priceHistory === undefined || (
          Array.isArray(row.priceHistory) &&
          row.priceHistory.length <= 20000 &&
          row.priceHistory.every((entry) =>
            isRecord(entry) &&
            isMoney(entry.oldPrice) &&
            isMoney(entry.newPrice) &&
            isTimestamp(entry.changedAt),
          )
        )) &&
        (row.costPriceHistory === undefined || (
          Array.isArray(row.costPriceHistory) &&
          row.costPriceHistory.length <= 5 &&
          row.costPriceHistory.every((entry) =>
            isRecord(entry) &&
            isMoney(entry.price) &&
            isTimestamp(entry.changedAt),
          )
        )) &&
        (row.requiresExpiry === undefined || typeof row.requiresExpiry === 'boolean') &&
        (row.expiryAlertDays === undefined || (Number.isInteger(row.expiryAlertDays) && row.expiryAlertDays >= 1 && row.expiryAlertDays <= 365)) &&
        (row.receivedDate === undefined || isOptionalDate(row.receivedDate)) &&
        (row.active === undefined || typeof row.active === 'boolean') &&
        isMoney(row.price) &&
        isMoney(row.mrp) &&
        row.mrp >= row.price &&
        isMoney(row.costPrice) &&
        isQuantity(row.stock) &&
        (row.stockUpdatedAt === undefined || row.stockUpdatedAt === null || isTimestamp(row.stockUpdatedAt)) &&
        isQuantity(row.reorderLevel) &&
        typeof row.gstPercent === 'number' &&
        Number.isFinite(row.gstPercent) &&
        row.gstPercent >= 0 &&
        row.gstPercent <= 100 &&
        (row.supplierId === null || isId(row.supplierId)) &&
        isOptionalDate(row.expiryDate),
    )
  const customersValid =
    hasUniqueIds(snapshot.customers) &&
    snapshot.customers.every(
      (row) =>
        isRecord(row) &&
        typeof row.name === 'string' &&
        row.name.trim().length > 0 &&
        typeof row.nameTe === 'string' &&
        typeof row.phone === 'string' &&
        isMoney(row.balance) &&
        (row.creditLimit === undefined || isMoney(row.creditLimit)),
    )
  const salesValid =
    hasUniqueIds(snapshot.sales) &&
    snapshot.sales.every(
      (row) =>
        isRecord(row) &&
        isTimestamp(row.createdAt) &&
        isMoney(row.total) &&
        isMoney(row.discount) &&
        (row.billNumber === undefined || (typeof row.billNumber === 'string' && row.billNumber.length <= 80)) &&
        (row.roundingAmount === undefined || isSignedMoney(row.roundingAmount)) &&
        (row.discountAuthorized === undefined || typeof row.discountAuthorized === 'boolean') &&
        isOptionalTimestamp(row.returnedAt) &&
        (row.returnReason === undefined || (typeof row.returnReason === 'string' && row.returnReason.length <= 200)) &&
        (row.returnAmount === undefined || isMoney(row.returnAmount)) &&
        (row.customerName === undefined || (typeof row.customerName === 'string' && row.customerName.length <= 80)) &&
        (row.customerPhone === undefined || (
          typeof row.customerPhone === 'string' &&
          row.customerPhone.length <= 20 &&
          (!row.customerPhone || /^\d{10}$/.test(row.customerPhone))
        )) &&
        (row.customerEmail === undefined || (
          typeof row.customerEmail === 'string' &&
          row.customerEmail.length <= 254 &&
          (!row.customerEmail || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.customerEmail))
        )) &&
        ['cash', 'upi', 'credit'].includes(row.paymentMethod) &&
        (row.customerId === null || isId(row.customerId)),
    )
  const saleItemsValid =
    hasUniqueIds(snapshot.saleItems) &&
    snapshot.saleItems.every(
      (row) =>
        isRecord(row) &&
        isId(row.saleId) &&
        isId(row.productId) &&
        isQuantity(row.quantity, false) &&
        isMoney(row.unitPrice) &&
        isMoney(row.unitCost) &&
        typeof row.productName === 'string' &&
        typeof row.unit === 'string' &&
        (row.quantityUnit === undefined || quantityUnits.has(row.quantityUnit)) &&
        (row.priceUnitSize === undefined || (typeof row.priceUnitSize === 'number' && Number.isFinite(row.priceUnitSize) && row.priceUnitSize > 0)) &&
        (row.isLoose === undefined || typeof row.isLoose === 'boolean') &&
        typeof row.gstPercent === 'number' &&
        Number.isFinite(row.gstPercent) &&
        row.gstPercent >= 0 &&
        row.gstPercent <= 100 &&
        isMoney(row.gstAmount) &&
        isMoney(row.lineTotal),
    )
  const ledgerValid =
    hasUniqueIds(snapshot.ledger) &&
    snapshot.ledger.every(
      (row) =>
        isRecord(row) &&
        isId(row.customerId) &&
        ['credit', 'payment', 'opening', 'return'].includes(row.type) &&
        isMoney(row.amount) &&
        (row.saleId === undefined || row.saleId === null || isId(row.saleId)) &&
        isTimestamp(row.createdAt),
    )
  const suppliersValid =
    hasUniqueIds(snapshot.suppliers) &&
    snapshot.suppliers.every(
      (row) =>
        isRecord(row) &&
        typeof row.name === 'string' &&
        row.name.trim().length > 0 &&
        typeof row.phone === 'string' &&
        typeof row.address === 'string',
    )
  const purchasesValid =
    hasUniqueIds(snapshot.purchases) &&
    snapshot.purchases.every(
      (row) =>
        isRecord(row) &&
        isTimestamp(row.createdAt) &&
        isMoney(row.total) &&
        isId(row.supplierId),
    )
  const purchaseItemsValid =
    hasUniqueIds(snapshot.purchaseItems) &&
    snapshot.purchaseItems.every(
      (row) =>
        isRecord(row) &&
        isId(row.purchaseId) &&
        isId(row.productId) &&
        isQuantity(row.quantity, false) &&
        isMoney(row.unitCost) &&
        (row.quantityUnit === undefined || quantityUnits.has(row.quantityUnit)) &&
        (row.priceUnitSize === undefined || (typeof row.priceUnitSize === 'number' && Number.isFinite(row.priceUnitSize) && row.priceUnitSize > 0)),
    )
  const stockAdjustmentsValid =
    hasUniqueIds(snapshot.stockAdjustments) &&
    snapshot.stockAdjustments.every(
      (row) =>
        isRecord(row) &&
        isId(row.productId) &&
        typeof row.quantityChange === 'number' &&
        Number.isFinite(row.quantityChange) &&
        row.quantityChange !== 0 &&
        Math.abs(row.quantityChange * 1000 - Math.round(row.quantityChange * 1000)) < 1e-7 &&
        ['Damage', 'Expired', 'Spillage', 'Correction'].includes(row.reason) &&
        isTimestamp(row.createdAt),
    )
  const supplierIds = new Set(snapshot.suppliers.map((row) => row.id))
  const productIds = new Set(snapshot.products.map((row) => row.id))
  const customerIds = new Set(snapshot.customers.map((row) => row.id))
  const saleIds = new Set(snapshot.sales.map((row) => row.id))
  const purchaseIds = new Set(snapshot.purchases.map((row) => row.id))
  const referencesValid =
    snapshot.products.every((row) => row.supplierId === null || supplierIds.has(row.supplierId)) &&
    snapshot.sales.every((row) => row.customerId === null || customerIds.has(row.customerId)) &&
    snapshot.saleItems.every((row) => saleIds.has(row.saleId) && productIds.has(row.productId)) &&
    snapshot.ledger.every((row) => customerIds.has(row.customerId) && (row.saleId == null || saleIds.has(row.saleId))) &&
    snapshot.purchases.every((row) => supplierIds.has(row.supplierId)) &&
    snapshot.purchaseItems.every((row) => purchaseIds.has(row.purchaseId) && productIds.has(row.productId)) &&
    snapshot.stockAdjustments.every((row) => productIds.has(row.productId))
  const draftValid =
    snapshot.draft === undefined ||
    snapshot.draft === null ||
    (
      isRecord(snapshot.draft) &&
      Array.isArray(snapshot.draft.items) &&
      snapshot.draft.items.length <= 20000 &&
      snapshot.draft.items.every(
        (item) =>
          isRecord(item) &&
          isId(item.productId) &&
          isQuantity(item.quantity, false),
      ) &&
      ['cash', 'upi', 'credit'].includes(snapshot.draft.paymentMethod) &&
      (snapshot.draft.customerId === null || isId(snapshot.draft.customerId)) &&
      isMoney(snapshot.draft.discount) &&
      isTimestamp(snapshot.draft.updatedAt)
    )

  return (
    productsValid &&
    customersValid &&
    salesValid &&
    saleItemsValid &&
    ledgerValid &&
    suppliersValid &&
    purchasesValid &&
    purchaseItemsValid &&
    stockAdjustmentsValid &&
    referencesValid &&
    draftValid
  )
}

const requireSignedInUser = (request, response) => {
  if (!request.session.userId) {
    response.status(401).json({ error: 'Sign in to sync business data.' })
    return null
  }

  return request.session.userId
}

app.get(
  '/api/health',
  asyncHandler(async (_request, response) => {
    await pool.query('SELECT 1')
    response.set('Cache-Control', 'no-store')
    response.json({ database: 'connected' })
  }),
)

app.get(
  '/api/business/snapshot',
  asyncHandler(async (request, response) => {
    const userId = requireSignedInUser(request, response)
    if (!userId) {
      return
    }

    const client = await pool.connect()
    try {
      await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
      const state = await client.query(
        'SELECT version FROM business_sync_state WHERE user_id = $1',
        [userId],
      )
      const products = await client.query(
        `SELECT id, sku, name, name_te, category, unit, quantity_unit, price_unit_size, is_loose,
                price, cost_price, mrp, gst_percent, stock, stock_updated_at, reorder_level,
                supplier_id, expiry_date, requires_expiry, expiry_alert_days, received_date,
                active, daily_price, price_updated_at, price_history, cost_price_history
         FROM business_products WHERE user_id = $1 ORDER BY id`,
        [userId],
      )
      const customers = await client.query(
        'SELECT id, name, name_te, phone, balance, credit_limit FROM business_customers WHERE user_id = $1 ORDER BY id',
        [userId],
      )
      const sales = await client.query(
        `SELECT id, created_at, total, discount, bill_number, rounding_amount, discount_authorized,
                returned_at, return_reason, return_amount, payment_method, customer_id,
                customer_name, customer_phone, customer_email
         FROM business_sales WHERE user_id = $1 ORDER BY created_at DESC`,
        [userId],
      )
      const saleItems = await client.query(
        `SELECT id, sale_id, product_id, product_name, unit, quantity_unit, price_unit_size, is_loose,
                quantity, unit_price, unit_cost, gst_percent, gst_amount, line_total
         FROM business_sale_items WHERE user_id = $1 ORDER BY id`,
        [userId],
      )
      const ledger = await client.query(
        'SELECT id, customer_id, type, amount, sale_id, created_at FROM business_ledger WHERE user_id = $1 ORDER BY created_at DESC',
        [userId],
      )
      const suppliers = await client.query(
        'SELECT id, name, phone, address FROM business_suppliers WHERE user_id = $1 ORDER BY id',
        [userId],
      )
      const purchases = await client.query(
        'SELECT id, supplier_id, created_at, total FROM business_purchases WHERE user_id = $1 ORDER BY created_at DESC',
        [userId],
      )
      const purchaseItems = await client.query(
        'SELECT id, purchase_id, product_id, quantity, unit_cost, quantity_unit, price_unit_size FROM business_purchase_items WHERE user_id = $1 ORDER BY id',
        [userId],
      )
      const stockAdjustments = await client.query(
        'SELECT id, product_id, quantity_change, reason, created_at FROM business_stock_adjustments WHERE user_id = $1 ORDER BY created_at DESC',
        [userId],
      )
      const draft = await client.query(
        'SELECT draft FROM business_drafts WHERE user_id = $1',
        [userId],
      )
      await client.query('COMMIT')

      response.json({
        version: Number(state.rows[0]?.version || 0),
        snapshot: {
          products: products.rows.map((row) => ({
            id: Number(row.id),
            sku: row.sku,
            name: row.name,
            nameTe: row.name_te,
            category: row.category,
            unit: row.unit,
            quantityUnit: row.quantity_unit,
            priceUnitSize: row.price_unit_size === null ? null : Number(row.price_unit_size),
            isLoose: row.is_loose,
            price: Number(row.price),
            costPrice: Number(row.cost_price),
            mrp: Number(row.mrp),
            gstPercent: Number(row.gst_percent),
            stock: Number(row.stock),
            stockUpdatedAt: row.stock_updated_at === null ? null : Number(row.stock_updated_at),
            reorderLevel: Number(row.reorder_level),
            supplierId: row.supplier_id === null ? null : Number(row.supplier_id),
            expiryDate: formatDateClean(row.expiry_date),
            requiresExpiry: row.requires_expiry,
            expiryAlertDays: row.expiry_alert_days,
            receivedDate: formatDateClean(row.received_date),
            active: row.active,
            dailyPrice: row.daily_price,
            priceUpdatedAt: row.price_updated_at === null ? null : Number(row.price_updated_at),
            priceHistory: row.price_history,
            costPriceHistory: row.cost_price_history,
          })),
          customers: customers.rows.map((row) => ({
            id: Number(row.id),
            name: row.name,
            nameTe: row.name_te,
            phone: row.phone,
            balance: Number(row.balance),
            creditLimit: Number(row.credit_limit),
          })),
          sales: sales.rows.map((row) => ({
            id: Number(row.id),
            createdAt: Number(row.created_at),
            total: Number(row.total),
            discount: Number(row.discount),
            billNumber: row.bill_number || `BILL-${String(row.id).padStart(6, '0')}`,
            roundingAmount: Number(row.rounding_amount),
            discountAuthorized: row.discount_authorized,
            returnedAt: row.returned_at === null ? null : Number(row.returned_at),
            returnReason: row.return_reason,
            returnAmount: Number(row.return_amount),
            paymentMethod: row.payment_method,
            customerId: row.customer_id === null ? null : Number(row.customer_id),
            customerName: row.customer_name,
            customerPhone: row.customer_phone,
            customerEmail: row.customer_email,
          })),
          saleItems: saleItems.rows.map((row) => ({
            id: Number(row.id),
            saleId: Number(row.sale_id),
            productId: Number(row.product_id),
            quantity: Number(row.quantity),
            productName: row.product_name,
            unit: row.unit,
            quantityUnit: row.quantity_unit,
            priceUnitSize: row.price_unit_size === null ? null : Number(row.price_unit_size),
            isLoose: row.is_loose,
            unitPrice: Number(row.unit_price),
            unitCost: Number(row.unit_cost),
            gstPercent: Number(row.gst_percent),
            gstAmount: Number(row.gst_amount),
            lineTotal: Number(row.line_total),
          })),
          draft: draft.rows[0]?.draft || null,
          ledger: ledger.rows.map((row) => ({
            id: Number(row.id),
            customerId: Number(row.customer_id),
            type: row.type,
            amount: Number(row.amount),
            saleId: row.sale_id === null ? undefined : Number(row.sale_id),
            createdAt: Number(row.created_at),
          })),
          suppliers: suppliers.rows.map((row) => ({
            id: Number(row.id),
            name: row.name,
            phone: row.phone,
            address: row.address,
          })),
          purchases: purchases.rows.map((row) => ({
            id: Number(row.id),
            supplierId: Number(row.supplier_id),
            createdAt: Number(row.created_at),
            total: Number(row.total),
          })),
          purchaseItems: purchaseItems.rows.map((row) => ({
            id: Number(row.id),
            purchaseId: Number(row.purchase_id),
            productId: Number(row.product_id),
            quantity: Number(row.quantity),
            unitCost: Number(row.unit_cost),
            quantityUnit: row.quantity_unit,
            priceUnitSize: Number(row.price_unit_size),
          })),
          stockAdjustments: stockAdjustments.rows.map((row) => ({
            id: Number(row.id),
            productId: Number(row.product_id),
            quantityChange: Number(row.quantity_change),
            reason: row.reason,
            createdAt: Number(row.created_at),
          })),
        },
      })
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }),
)

app.put(
  '/api/business/snapshot',
  asyncHandler(async (request, response) => {
    const userId = requireSignedInUser(request, response)
    if (!userId) {
      return
    }

    const { snapshot, version } = request.body || {}
    if (!Number.isSafeInteger(version) || version < 0 || !isValidBusinessSnapshot(snapshot)) {
      response.status(400).json({ error: 'The business data is invalid.' })
      return
    }

    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId])
      const current = await client.query(
        'SELECT version FROM business_sync_state WHERE user_id = $1',
        [userId],
      )
      const currentVersion = Number(current.rows[0]?.version || 0)
      if (currentVersion !== version) {
        await client.query('ROLLBACK')
        response.status(409).json({
          error: 'Business data changed on another device. Local edits were kept; resolve the conflict before retrying.',
          version: currentVersion,
        })
        return
      }

      await client.query('DELETE FROM business_ledger WHERE user_id = $1', [userId])
      await client.query('DELETE FROM business_drafts WHERE user_id = $1', [userId])
      await client.query('DELETE FROM business_stock_adjustments WHERE user_id = $1', [userId])
      await client.query('DELETE FROM business_purchase_items WHERE user_id = $1', [userId])
      await client.query('DELETE FROM business_purchases WHERE user_id = $1', [userId])
      await client.query('DELETE FROM business_sale_items WHERE user_id = $1', [userId])
      await client.query('DELETE FROM business_sales WHERE user_id = $1', [userId])
      await client.query('DELETE FROM business_customers WHERE user_id = $1', [userId])
      await client.query('DELETE FROM business_products WHERE user_id = $1', [userId])
      await client.query('DELETE FROM business_suppliers WHERE user_id = $1', [userId])

      for (const supplier of snapshot.suppliers) {
        await client.query(
          `INSERT INTO business_suppliers (user_id, id, name, phone, address)
           VALUES ($1, $2, $3, $4, $5)`,
          [userId, supplier.id, supplier.name, supplier.phone, supplier.address],
        )
      }
      for (const product of snapshot.products) {
        await client.query(
          `INSERT INTO business_products
            (user_id, id, sku, name, name_te, category, unit, quantity_unit, price_unit_size, is_loose,
             price, cost_price, mrp, gst_percent, stock, stock_updated_at, reorder_level, supplier_id,
             expiry_date, requires_expiry, expiry_alert_days, received_date, active, daily_price,
             price_updated_at, price_history, cost_price_history)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16,
                   $17, $18, $19, $20, $21, $22, $23, $24, $25, $26::jsonb, $27::jsonb)`,
          [
            userId,
            product.id,
            product.sku,
            product.name,
            product.nameTe,
            product.category,
            product.unit,
            product.quantityUnit ?? null,
            product.priceUnitSize ?? null,
            product.isLoose ?? null,
            product.price,
            product.costPrice,
            product.mrp,
            product.gstPercent,
            product.stock,
            product.stockUpdatedAt ?? null,
            product.reorderLevel,
            product.supplierId,
            formatDateClean(product.expiryDate),
            product.requiresExpiry ?? null,
            product.expiryAlertDays ?? null,
            formatDateClean(product.receivedDate),
            product.active ?? true,
            product.dailyPrice ?? false,
            product.priceUpdatedAt ?? null,
            JSON.stringify(product.priceHistory || []),
            JSON.stringify(product.costPriceHistory || []),
          ],
        )
      }
      for (const customer of snapshot.customers) {
        await client.query(
          `INSERT INTO business_customers (user_id, id, name, name_te, phone, balance, credit_limit)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            userId,
            customer.id,
            customer.name,
            customer.nameTe,
            customer.phone,
            customer.balance,
            customer.creditLimit ?? 2000,
          ],
        )
      }
      for (const sale of snapshot.sales) {
        await client.query(
          `INSERT INTO business_sales
            (user_id, id, created_at, total, discount, bill_number, rounding_amount, discount_authorized,
             returned_at, return_reason, return_amount, payment_method, customer_id,
             customer_name, customer_phone, customer_email)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
          [
            userId,
            sale.id,
            sale.createdAt,
            sale.total,
            sale.discount,
            sale.billNumber || `BILL-${String(sale.id).padStart(6, '0')}`,
            sale.roundingAmount ?? 0,
            sale.discountAuthorized ?? false,
            sale.returnedAt ?? null,
            sale.returnReason ?? '',
            sale.returnAmount ?? 0,
            sale.paymentMethod,
            sale.customerId,
            sale.customerName ?? '',
            sale.customerPhone ?? '',
            sale.customerEmail ?? '',
          ],
        )
      }
      for (const item of snapshot.saleItems) {
        await client.query(
          `INSERT INTO business_sale_items
            (user_id, id, sale_id, product_id, product_name, unit, quantity_unit, price_unit_size,
             is_loose, quantity, unit_price, unit_cost, gst_percent, gst_amount, line_total)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
          [
            userId,
            item.id,
            item.saleId,
            item.productId,
            item.productName,
            item.unit,
            item.quantityUnit ?? null,
            item.priceUnitSize ?? null,
            item.isLoose ?? null,
            item.quantity,
            item.unitPrice,
            item.unitCost,
            item.gstPercent,
            item.gstAmount,
            item.lineTotal,
          ],
        )
      }
      for (const entry of snapshot.ledger) {
        await client.query(
          `INSERT INTO business_ledger
            (user_id, id, customer_id, type, amount, sale_id, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            userId,
            entry.id,
            entry.customerId,
            entry.type,
            entry.amount,
            entry.saleId ?? null,
            entry.createdAt,
          ],
        )
      }
      for (const purchase of snapshot.purchases) {
        await client.query(
          `INSERT INTO business_purchases (user_id, id, supplier_id, created_at, total)
           VALUES ($1, $2, $3, $4, $5)`,
          [userId, purchase.id, purchase.supplierId, purchase.createdAt, purchase.total],
        )
      }
      for (const item of snapshot.purchaseItems) {
        await client.query(
          `INSERT INTO business_purchase_items
            (user_id, id, purchase_id, product_id, quantity, unit_cost, quantity_unit, price_unit_size)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            userId,
            item.id,
            item.purchaseId,
            item.productId,
            item.quantity,
            item.unitCost,
            item.quantityUnit ?? 'pc',
            item.priceUnitSize ?? 1,
          ],
        )
      }
      for (const adjustment of snapshot.stockAdjustments) {
        await client.query(
          `INSERT INTO business_stock_adjustments
            (user_id, id, product_id, quantity_change, reason, created_at)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            userId,
            adjustment.id,
            adjustment.productId,
            adjustment.quantityChange,
            adjustment.reason,
            adjustment.createdAt,
          ],
        )
      }
      if (snapshot.draft?.items?.length) {
        await client.query(
          `INSERT INTO business_drafts (user_id, draft, updated_at)
           VALUES ($1, $2::jsonb, $3)`,
          [userId, JSON.stringify(snapshot.draft), snapshot.draft.updatedAt],
        )
      }

      const nextVersion = currentVersion + 1
      await client.query(
        `INSERT INTO business_sync_state (user_id, version, updated_at)
         VALUES ($1, $2, NOW())
         ON CONFLICT (user_id)
         DO UPDATE SET version = EXCLUDED.version, updated_at = EXCLUDED.updated_at`,
        [userId, nextVersion],
      )
      await client.query('COMMIT')
      response.json({ version: nextVersion })
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }),
)

app.post(
  '/api/contact',
  contactLimiter,
  asyncHandler(async (request, response) => {
    const name = typeof request.body?.name === 'string' ? request.body.name.trim() : ''
    const email = typeof request.body?.email === 'string' ? request.body.email.trim() : ''
    const message = typeof request.body?.message === 'string' ? request.body.message.trim() : ''

    if (
      !name ||
      name.length > 120 ||
      /[\u0000-\u001f\u007f]/.test(name) ||
      !validEmail(email) ||
      !message ||
      Buffer.byteLength(message, 'utf8') > 8000
    ) {
      response.status(400).json({ error: 'Enter a name, valid email, and message under 8 KB.' })
      return
    }

    const host = process.env.SMTP_HOST
    const user = process.env.SMTP_USER
    const password = process.env.SMTP_PASSWORD
    const recipient = process.env.CONTACT_EMAIL
    const smtpPort = Number(process.env.SMTP_PORT || 587)

    if (
      !host ||
      !user ||
      !password ||
      !recipient ||
      !Number.isInteger(smtpPort) ||
      smtpPort < 1 ||
      smtpPort > 65535
    ) {
      response.status(503).json({ error: 'Contact email delivery is not configured.' })
      return
    }

    const transporter = nodemailer.createTransport({
      host,
      port: smtpPort,
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user, pass: password },
    })

    await transporter.sendMail({
      from: { name: 'Obito Tube', address: user },
      to: recipient,
      replyTo: { name, address: email },
      subject: 'New message from the Obito Tube contact form',
      text: `Name: ${name}\nEmail: ${email}\n\n${message}`,
    })

    response.status(202).json({ message: 'Your note was sent.' })
  }),
)

const saveSession = (request) =>
  new Promise((resolve, reject) => {
    request.session.save((error) => {
      if (error) {
        reject(error)
        return
      }

      resolve()
    })
  })

const regenerateSession = (request) =>
  new Promise((resolve, reject) => {
    request.session.regenerate((error) => {
      if (error) {
        reject(error)
        return
      }

      resolve()
    })
  })

const destroySession = (request) =>
  new Promise((resolve, reject) => {
    request.session.destroy((error) => {
      if (error) {
        reject(error)
        return
      }

      resolve()
    })
  })

const createAccountSession = async (request, userId) => {
  await regenerateSession(request)
  request.session.userId = String(userId)
  await saveSession(request)
}

app.post(
  '/api/auth/register',
  authLimiter,
  asyncHandler(async (request, response) => {
    const email =
      typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : ''
    const password = typeof request.body?.password === 'string' ? request.body.password : ''

    if (!validEmail(email)) {
      response.status(400).json({ error: 'Enter a valid email address.' })
      return
    }

    if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
      response.status(400).json({ error: 'Password must be 8–72 bytes long.' })
      return
    }

    const passwordHash = await bcrypt.hash(password, 12)
    let result

    try {
      result = await pool.query(
        'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email',
        [email, passwordHash],
      )
    } catch (error) {
      if (error.code === '23505') {
        response.status(409).json({ error: 'An account with this email already exists.' })
        return
      }

      throw error
    }

    const user = result.rows[0]
    await createAccountSession(request, user.id)
    response.status(201).json({ user: { id: String(user.id), email: user.email } })
  }),
)

app.post(
  '/api/auth/login',
  authLimiter,
  asyncHandler(async (request, response) => {
    const email =
      typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : ''
    const password = typeof request.body?.password === 'string' ? request.body.password : ''

    if (!validEmail(email) || password.length === 0 || Buffer.byteLength(password, 'utf8') > 72) {
      response.status(400).json({ error: 'Enter a valid email and password.' })
      return
    }

    const result = await pool.query(
      'SELECT id, email, password_hash FROM users WHERE email = $1',
      [email],
    )
    const user = result.rows[0]
    const passwordMatches = await bcrypt.compare(password, user?.password_hash || dummyPasswordHash)

    if (!user || !passwordMatches) {
      response.status(401).json({ error: 'Email or password is incorrect.' })
      return
    }

    await createAccountSession(request, user.id)
    response.json({ user: { id: String(user.id), email: user.email } })
  }),
)

app.get(
  '/api/auth/me',
  asyncHandler(async (request, response) => {
    if (!request.session.userId) {
      response.status(401).json({ error: 'You are not signed in.' })
      return
    }

    const result = await pool.query('SELECT id, email FROM users WHERE id = $1', [
      request.session.userId,
    ])
    const user = result.rows[0]

    if (!user) {
      await destroySession(request)
      response.clearCookie('obito.sid')
      response.status(401).json({ error: 'You are not signed in.' })
      return
    }

    response.json({ user: { id: String(user.id), email: user.email } })
  }),
)

app.post(
  '/api/auth/logout',
  asyncHandler(async (request, response) => {
    if (request.session) {
      await destroySession(request)
    }

    response.clearCookie('obito.sid', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    })
    response.status(204).end()
  }),
)

app.use((error, _request, response, next) => {
  console.error('Request failed:', error)

  if (response.headersSent) {
    next(error)
    return
  }

  response.status(500).json({ error: 'The request could not be completed.' })
})

const startServer = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      email VARCHAR(254) NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)

  await pool.query(`
    CREATE TABLE IF NOT EXISTS business_suppliers (
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      id BIGINT NOT NULL,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      PRIMARY KEY (user_id, id)
    )
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS business_products (
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      id BIGINT NOT NULL,
      sku TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL,
      name_te TEXT NOT NULL,
      category TEXT NOT NULL,
      unit TEXT NOT NULL DEFAULT 'pcs',
      quantity_unit TEXT,
      price_unit_size NUMERIC(12, 3) CHECK (price_unit_size > 0),
      is_loose BOOLEAN,
      price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
      cost_price NUMERIC(12, 2) NOT NULL CHECK (cost_price >= 0),
      mrp NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (mrp >= 0),
      gst_percent NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (gst_percent >= 0 AND gst_percent <= 100),
      stock NUMERIC(12, 3) NOT NULL CHECK (stock >= 0),
      stock_updated_at BIGINT,
      reorder_level NUMERIC(12, 3) NOT NULL CHECK (reorder_level >= 0),
      supplier_id BIGINT,
      expiry_date DATE,
      requires_expiry BOOLEAN,
      expiry_alert_days INTEGER CHECK (expiry_alert_days BETWEEN 1 AND 365),
      received_date DATE,
      active BOOLEAN NOT NULL DEFAULT TRUE,
      daily_price BOOLEAN,
      price_updated_at BIGINT,
      price_history JSONB NOT NULL DEFAULT '[]'::jsonb,
      cost_price_history JSONB NOT NULL DEFAULT '[]'::jsonb,
      PRIMARY KEY (user_id, id)
    )
  `)
  await pool.query(`
    ALTER TABLE business_products
      ADD COLUMN IF NOT EXISTS sku TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS unit TEXT NOT NULL DEFAULT 'pcs',
      ADD COLUMN IF NOT EXISTS mrp NUMERIC(12, 2) NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS gst_percent NUMERIC(5, 2) NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS supplier_id BIGINT,
      ADD COLUMN IF NOT EXISTS expiry_date DATE,
      ADD COLUMN IF NOT EXISTS stock_updated_at BIGINT,
      ADD COLUMN IF NOT EXISTS quantity_unit TEXT,
      ADD COLUMN IF NOT EXISTS price_unit_size NUMERIC(12, 3),
      ADD COLUMN IF NOT EXISTS is_loose BOOLEAN,
      ADD COLUMN IF NOT EXISTS requires_expiry BOOLEAN,
      ADD COLUMN IF NOT EXISTS expiry_alert_days INTEGER,
      ADD COLUMN IF NOT EXISTS received_date DATE,
      ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE,
      ADD COLUMN IF NOT EXISTS daily_price BOOLEAN,
      ADD COLUMN IF NOT EXISTS price_updated_at BIGINT,
      ADD COLUMN IF NOT EXISTS price_history JSONB NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS cost_price_history JSONB NOT NULL DEFAULT '[]'::jsonb,
      ALTER COLUMN stock TYPE NUMERIC(12, 3) USING stock::numeric,
      ALTER COLUMN reorder_level TYPE NUMERIC(12, 3) USING reorder_level::numeric
  `)
  await pool.query(`
    UPDATE business_products
    SET mrp = price
    WHERE mrp = 0 AND price > 0
  `)
  await pool.query(`
    ALTER TABLE business_products
      DROP CONSTRAINT IF EXISTS business_products_price_check,
      DROP CONSTRAINT IF EXISTS business_products_price_nonnegative_check,
      ADD CONSTRAINT business_products_price_nonnegative_check CHECK (price >= 0)
  `)
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS business_products_user_sku_unique_idx
    ON business_products (user_id, sku)
    WHERE sku <> ''
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS business_customers (
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      id BIGINT NOT NULL,
      name TEXT NOT NULL,
      name_te TEXT NOT NULL,
      phone TEXT NOT NULL,
      balance NUMERIC(12, 2) NOT NULL CHECK (balance >= 0),
      credit_limit NUMERIC(12, 2) NOT NULL DEFAULT 2000 CHECK (credit_limit >= 0),
      PRIMARY KEY (user_id, id)
    )
  `)
  await pool.query(`
    ALTER TABLE business_customers
      ADD COLUMN IF NOT EXISTS credit_limit NUMERIC(12, 2) NOT NULL DEFAULT 2000
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS business_sales (
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      id BIGINT NOT NULL,
      created_at BIGINT NOT NULL,
      total NUMERIC(12, 2) NOT NULL CHECK (total >= 0),
      discount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
      bill_number TEXT NOT NULL DEFAULT '',
      rounding_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      discount_authorized BOOLEAN NOT NULL DEFAULT FALSE,
      returned_at BIGINT,
      return_reason TEXT NOT NULL DEFAULT '',
      return_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (return_amount >= 0),
      payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'upi', 'credit')),
      customer_name TEXT NOT NULL DEFAULT '',
      customer_phone TEXT NOT NULL DEFAULT '',
      customer_email TEXT NOT NULL DEFAULT '',
      customer_id BIGINT,
      PRIMARY KEY (user_id, id),
      FOREIGN KEY (user_id, customer_id)
        REFERENCES business_customers(user_id, id) ON DELETE RESTRICT
    )
  `)
  await pool.query(`
    ALTER TABLE business_sales
      ADD COLUMN IF NOT EXISTS discount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS bill_number TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS rounding_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS discount_authorized BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS returned_at BIGINT,
      ADD COLUMN IF NOT EXISTS return_reason TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS return_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS customer_name TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS customer_phone TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS customer_email TEXT NOT NULL DEFAULT '',
      DROP CONSTRAINT IF EXISTS business_sales_payment_method_check,
      ADD CONSTRAINT business_sales_payment_method_check
        CHECK (payment_method IN ('cash', 'upi', 'credit'))
  `)
  await pool.query(`
    UPDATE business_sales
    SET bill_number = 'BILL-' || LPAD(id::text, 6, '0')
    WHERE bill_number = ''
  `)
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS business_sales_user_bill_number_unique_idx
    ON business_sales (user_id, bill_number)
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS business_sale_items (
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      id BIGINT NOT NULL,
      sale_id BIGINT NOT NULL,
      product_id BIGINT NOT NULL,
      product_name TEXT NOT NULL DEFAULT '',
      unit TEXT NOT NULL DEFAULT 'pcs',
      quantity_unit TEXT,
      price_unit_size NUMERIC(12, 3) CHECK (price_unit_size > 0),
      is_loose BOOLEAN,
      quantity NUMERIC(12, 3) NOT NULL CHECK (quantity > 0),
      unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
      unit_cost NUMERIC(12, 2) NOT NULL CHECK (unit_cost >= 0),
      gst_percent NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (gst_percent >= 0 AND gst_percent <= 100),
      gst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (gst_amount >= 0),
      line_total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (line_total >= 0),
      PRIMARY KEY (user_id, id),
      FOREIGN KEY (user_id, sale_id)
        REFERENCES business_sales(user_id, id) ON DELETE CASCADE,
      FOREIGN KEY (user_id, product_id)
        REFERENCES business_products(user_id, id) ON DELETE RESTRICT
    )
  `)
  await pool.query(`
    ALTER TABLE business_sale_items
      ADD COLUMN IF NOT EXISTS product_name TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS unit TEXT NOT NULL DEFAULT 'pcs',
      ADD COLUMN IF NOT EXISTS quantity_unit TEXT,
      ADD COLUMN IF NOT EXISTS price_unit_size NUMERIC(12, 3),
      ADD COLUMN IF NOT EXISTS is_loose BOOLEAN,
      ADD COLUMN IF NOT EXISTS gst_percent NUMERIC(5, 2) NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS gst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS line_total NUMERIC(12, 2) NOT NULL DEFAULT 0,
      ALTER COLUMN quantity TYPE NUMERIC(12, 3) USING quantity::numeric
  `)
  await pool.query(`
    UPDATE business_sale_items AS item
    SET product_name = product.name,
        unit = product.unit,
        line_total = ROUND(item.unit_price * item.quantity, 2)
    FROM business_products AS product
    WHERE item.user_id = product.user_id
      AND item.product_id = product.id
      AND (item.product_name = '' OR item.line_total = 0)
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS business_purchases (
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      id BIGINT NOT NULL,
      supplier_id BIGINT NOT NULL,
      created_at BIGINT NOT NULL,
      total NUMERIC(12, 2) NOT NULL CHECK (total >= 0),
      PRIMARY KEY (user_id, id),
      FOREIGN KEY (user_id, supplier_id)
        REFERENCES business_suppliers(user_id, id) ON DELETE RESTRICT
    )
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS business_purchase_items (
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      id BIGINT NOT NULL,
      purchase_id BIGINT NOT NULL,
      product_id BIGINT NOT NULL,
      quantity NUMERIC(12, 3) NOT NULL CHECK (quantity > 0),
      unit_cost NUMERIC(12, 2) NOT NULL CHECK (unit_cost >= 0),
      quantity_unit TEXT NOT NULL DEFAULT 'pc',
      price_unit_size NUMERIC(12, 3) NOT NULL DEFAULT 1 CHECK (price_unit_size > 0),
      PRIMARY KEY (user_id, id),
      FOREIGN KEY (user_id, purchase_id)
        REFERENCES business_purchases(user_id, id) ON DELETE CASCADE,
      FOREIGN KEY (user_id, product_id)
        REFERENCES business_products(user_id, id) ON DELETE RESTRICT
    )
  `)
  await pool.query(`
    ALTER TABLE business_purchase_items
      ADD COLUMN IF NOT EXISTS quantity_unit TEXT NOT NULL DEFAULT 'pc',
      ADD COLUMN IF NOT EXISTS price_unit_size NUMERIC(12, 3) NOT NULL DEFAULT 1
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS business_stock_adjustments (
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      id BIGINT NOT NULL,
      product_id BIGINT NOT NULL,
      quantity_change NUMERIC(12, 3) NOT NULL CHECK (quantity_change <> 0),
      reason TEXT NOT NULL CHECK (reason IN ('Damage', 'Expired', 'Spillage', 'Correction')),
      created_at BIGINT NOT NULL,
      PRIMARY KEY (user_id, id),
      FOREIGN KEY (user_id, product_id)
        REFERENCES business_products(user_id, id) ON DELETE RESTRICT
    )
  `)
  await pool.query(`
    ALTER TABLE business_stock_adjustments
      DROP CONSTRAINT IF EXISTS business_stock_adjustments_reason_check,
      ADD CONSTRAINT business_stock_adjustments_reason_check
        CHECK (reason IN ('Damage', 'Expired', 'Spillage', 'Correction'))
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS business_ledger (
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      id BIGINT NOT NULL,
      customer_id BIGINT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('credit', 'payment', 'opening')),
      amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
      sale_id BIGINT,
      created_at BIGINT NOT NULL,
      PRIMARY KEY (user_id, id),
      FOREIGN KEY (user_id, customer_id)
        REFERENCES business_customers(user_id, id) ON DELETE RESTRICT,
      FOREIGN KEY (user_id, sale_id)
        REFERENCES business_sales(user_id, id) ON DELETE RESTRICT
    )
  `)
  await pool.query(`
    ALTER TABLE business_ledger
      DROP CONSTRAINT IF EXISTS business_ledger_type_check,
      ADD CONSTRAINT business_ledger_type_check
        CHECK (type IN ('credit', 'payment', 'opening', 'return'))
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS business_drafts (
      user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      draft JSONB NOT NULL,
      updated_at BIGINT NOT NULL
    )
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS business_sync_state (
      user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      version BIGINT NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)

  const clientDistPath = path.resolve(__dirname, '../client/dist')
  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(clientDistPath))
    app.use((request, response, next) => {
      if (request.method === 'GET' && !request.path.startsWith('/api')) {
        return response.sendFile(path.join(clientDistPath, 'index.html'))
      }
      next()
    })
  }

  const server = app.listen(port, () => {
    console.info(`Sign-in server listening on http://localhost:${port}`)
  })

  const handleShutdown = async (signal) => {
    console.info(`Received ${signal}. Shutting down gracefully...`)
    server.close(async () => {
      try {
        await pool.end()
        console.info('Database pool closed. Exiting process.')
        process.exit(0)
      } catch (error) {
        console.error('Error closing database pool:', error.message)
        process.exit(1)
      }
    })
    setTimeout(() => {
      console.error('Forced shutdown after timeout.')
      process.exit(1)
    }, 10000).unref()
  }

  process.on('SIGTERM', () => handleShutdown('SIGTERM'))
  process.on('SIGINT', () => handleShutdown('SIGINT'))
}

startServer().catch(async (error) => {
  console.error('Could not start the sign-in server:', error.message)
  await pool.end()
  process.exitCode = 1
})
