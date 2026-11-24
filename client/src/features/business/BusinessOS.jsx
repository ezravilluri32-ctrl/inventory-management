import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth.js'
import {
  addCustomer,
  addProduct,
  addProducts,
  addSupplier,
  bulkRestockProducts,
  bulkUpdateCategoryPrices,
  adjustProductStock,
  businessDb,
  deleteProduct,
  importKiranaCatalog,
  importProducts,
  initializeBusinessDb,
  loadBusinessSnapshot,
  markDailyPriceUpdated,
  recordCreditPayment,
  returnBill,
  saveBill,
  savePurchase,
  setProductActive,
  updateProduct,
  updateCustomerCreditLimit,
} from './database.js'
import { kiranaCatalog } from './catalog.js'
import { mapRecoveredDraft } from './draftRecovery.js'
import { prepareBusinessAccount, syncBusinessData } from './sync.js'
import {
  formatBillNumber,
  getCatalogProductRules,
  getProductAmount,
  getTodayDateKey,
  isValidBillCustomerDetails,
  isValidProductQuantity,
} from './inventoryRules.js'
import i18n from '../../i18n/i18n'
import DatabaseStatus from '../auth/DatabaseStatus.jsx'

const APP_DATE = new Date()
const APP_DAY_START = new Date(
  APP_DATE.getFullYear(),
  APP_DATE.getMonth(),
  APP_DATE.getDate(),
).getTime()
const ADD_CUSTOMER_OPTION = 'add-new-customer'
const LAST_SEVEN_DATES = Array.from({ length: 7 }, (_, index) => (
  new Date(APP_DATE.getFullYear(), APP_DATE.getMonth(), APP_DATE.getDate() - (6 - index))
))
const LAST_THIRTY_DATES = Array.from({ length: 30 }, (_, index) => (
  new Date(APP_DATE.getFullYear(), APP_DATE.getMonth(), APP_DATE.getDate() - (29 - index))
))
const APP_MONTH_START = new Date(APP_DATE.getFullYear(), APP_DATE.getMonth(), 1).getTime()

async function getStartupData() {
  await initializeBusinessDb()
  const [snapshot, draft] = await Promise.all([
    loadBusinessSnapshot(),
    businessDb.drafts.get('active'),
  ])
  return { snapshot, draft }
}

function createEmptyProductForm() {
  return {
    sku: '',
    name: '',
    nameTe: '',
    category: '',
    unit: 'pc',
    quantityUnit: 'pc',
    priceUnitSize: '1',
    isLoose: false,
    dailyPrice: false,
    requiresExpiry: false,
    price: '',
    costPrice: '',
    mrp: '',
    gstPercent: '0',
    stock: '0',
    reorderLevel: '5',
    expiryDate: '',
    supplierId: '',
  }
}

function createEmptyBulkProductRow() {
  return {
    sku: '',
    name: '',
    category: '',
    unit: '',
    price: '',
    costPrice: '',
    mrp: '',
    stock: '',
    expiryDate: '',
  }
}

const translations = {
  en: {
    appName: 'Dukaan',
    appSub: 'BUSINESS OS',
    darkMode: 'Switch to dark mode',
    lightMode: 'Switch to light mode',
    store: 'C Vasundhara Departmental Stores',
    location: 'K.Kotapadu, Anakapalli District - 531034',
    shopAddress: 'K.Kotapadu, Opposite to United Rock Church, Anakapalli District, PIN Code: 531034',
    contactEmail: 'ezravilluri32@gmail.com',
    contactPhone: '7569092867',
    shopAddressTitle: 'Shop Address',
    contactTitle: 'Contact & Support',
    rightsReserved: 'All rights reserved.',
    tagline: 'Retail & Wholesale Grocery · Fast Checkout & Accurate Billing',
    previous: 'Previous',
    next: 'Next',
    page: 'Page',
    of: 'of',
    showing: 'Showing',
    ownerWorkspace: 'OWNER WORKSPACE',
    openMenu: 'Open navigation menu',
    overview: 'Overview',
    billing: 'Billing',
    inventory: 'Inventory',
    purchases: 'Purchases',
    udhaar: 'Udhaar',
    reports: 'Reports',
    offlineReady: 'Offline-ready',
    online: 'Online',
    offline: 'Offline',
    today: 'Today',
    goodMorning: 'Your shop, at a glance',
    dashboardDescription: 'A clear picture of sales, stock, and customer credit.',
    newBill: 'New bill',
    addProduct: 'Add product',
    addMultipleProducts: 'Add multiple products',
    bulkProductsDescription: 'Enter ten products or add more rows, then save them together.',
    bulkProductsAdded: '{count} products added to your inventory.',
    addRow: 'Add another row',
    removeRow: 'Remove row',
    saveProducts: 'Save products',
    noBulkProducts: 'Enter at least one product before saving.',
    incompleteBulkProduct: 'Complete the name, category, unit, price, and opening stock for row {row}.',
    bulkExpiryRequired: 'Enter an expiry date for row {row}; this category requires it.',
    addSupplier: 'Add supplier',
    loadCatalog: 'Add starter catalog',
    catalogAdded: 'Starter catalog items added.',
    salesToday: "Today's sales",
    monthSales: 'This month',
    profit: 'Estimated profit',
    stockValue: 'Stock value',
    creditOutstanding: 'Udhaar outstanding',
    productsInStock: 'Products in stock',
    trackedItems: 'tracked items',
    lowStock: 'Low stock',
    salesTrend: 'Sales trend',
    last7Days: 'Last 7 days',
    recentSales: 'Recent sales',
    seeAll: 'See all',
    lowStockTitle: 'Needs restocking',
    restock: 'Restock',
    noRecentSales: 'Your completed bills will show up here.',
    billsToday: 'bills today',
    billingTitle: 'Create a bill',
    billingDescription: 'Add products to the bill, then choose how the customer pays.',
    searchProducts: 'Search products',
    allItems: 'All items',
    inventoryItems: 'inventory items',
    add: 'Add',
    outOfStock: 'Out of stock',
    inStock: 'in stock',
    stockShortage: 'Stock shortage',
    onlyAvailable: 'only',
    allInCart: 'All in bill',
    cartHasShortage: 'Cart contains out-of-stock items or quantities exceeding available stock.',
    maxStockReached: 'Maximum available stock reached',
    stockCannotBeNegative: 'Stock cannot be reduced below zero.',
    stockNonNegative: 'Stock must be 0 or greater.',
    yourBill: 'Current bill',
    billCustomerDetails: 'Customer details (optional)',
    emailAddress: 'Email address',
    billCustomerRequired: 'Optional. Enter customer name, phone, or email if needed for receipt.',
    billCustomerInvalid: 'Please enter a valid 10-digit phone number or valid email address.',
    optional: 'Optional',
    emptyBill: 'Tap a product to add it to this bill.',
    subtotal: 'Subtotal',
    paymentMethod: 'Payment method',
    cash: 'Cash',
    upi: 'UPI',
    udhaarOption: 'Udhaar',
    discount: 'Discount (₹)',
    gstIncluded: 'GST included',
    gstBreakup: 'GST breakup',
    printReceipt: 'Print receipt',
    receiptWidth: 'Receipt width',
    unavailableCartItem: 'This saved bill references a product that is no longer in inventory. Remove the line or restore the product before checkout.',
    removeCartItem: 'Remove item',
    invalidCartItem: 'Check the saved bill quantities before checkout.',
    exportSavedBill: 'Export saved bill',
    importSavedBill: 'Restore saved bill',
    billRestored: 'Saved bill restored on this device. It will sync when online.',
    recoveryProductMissing: 'Add or match this product in inventory before restoring the bill:',
    invalidRecoveryFile: 'Choose a valid bill recovery JSON file.',
    chooseCustomer: 'Choose customer',
    addNewCustomer: 'Add new customer',
    completeBill: 'Complete bill',
    billCompleted: 'Bill completed',
    billSaved: 'Bill saved on this device.',
    billSynced: 'Bill synced to the PostgreSQL database.',
    billSyncPending: 'Bill is saved offline and will sync when connected.',
    inventoryTitle: 'Your inventory',
    inventoryDescription: 'Keep prices and stock counts up to date.',
    product: 'Product',
    category: 'Category',
    price: 'Selling price',
    stock: 'Stock',
    stockUpdated: 'Stock updated',
    notRecorded: 'Not recorded',
    status: 'Status',
    actions: 'Actions',
    healthy: 'In stock',
    restockNeeded: 'Restock soon',
    newProduct: 'New product',
    productName: 'Product name',
    teluguName: 'Name in Telugu (optional)',
    categoryName: 'Category',
    sku: 'SKU / barcode',
    unit: 'Unit',
    quantityUnit: 'Stock and sale unit',
    priceUnitSize: 'Quantity covered by listed price',
    looseItem: 'Sell as a loose item',
    dailyPrice: 'Daily price item',
    priceNeedsUpdate: 'Update price today',
    priceUpdatedToday: 'Price updated today',
    markPriceChecked: 'Mark checked today',
    expiryRequired: 'Expiry date required',
    agedProduce: 'Produce received over 3 days ago',
    archive: 'Archive',
    unarchive: 'Restore',
    archived: 'Archived',
    creditLimit: 'Credit limit (₹)',
    remainingCredit: 'Available credit',
    updated: 'updated',
    returnBill: 'Return / cancel bill',
    returnReason: 'Return reason',
    billReturned: 'was returned; stock and credit were adjusted.',
    returned: 'Returned',
    completed: 'Completed',
    rounding: 'Rounding adjustment',
    spillage: 'Spillage',
    exportPurchases: 'Export purchases',
    exportStockAdjustments: 'Export stock adjustments',
    exportPriceHistory: 'Export price history',
    exportCreditLedger: 'Export credit ledger',
    phoneInvalid: 'Enter a valid 10-digit customer phone number.',
    costPrice: 'Cost price',
    mrp: 'MRP',
    gstPercent: 'GST (%)',
    expiryDate: 'Expiry date',
    openingStock: 'Opening stock',
    reorderAt: 'Low-stock alert at',
    saveProduct: 'Save product',
    cancel: 'Cancel',
    productAdded: 'Product added to your inventory.',
    productUpdated: 'Product updated.',
    productDeleted: 'Product deleted.',
    edit: 'Edit',
    delete: 'Delete',
    confirmDelete: 'Delete this product? This cannot be undone.',
    sortBy: 'Sort by',
    sortName: 'Name',
    sortPrice: 'Price',
    sortStock: 'Stock',
    sortExpiry: 'Expiry',
    filterCategory: 'Category',
    allCategories: 'All categories',
    lowStockFilter: 'Low stock',
    expiringFilter: 'Expiring within 30 days',
    exportProducts: 'Export products',
    importProducts: 'Import CSV',
    exportReorder: 'Export reorder list',
    exportCsv: 'Export CSV',
    quickRestock: 'Receive vendor stock',
    restockAllLow: '1-Click restock all',
    restockScope: 'Restock scope',
    allLowStock: 'Low stock items',
    allActiveProducts: 'All products',
    restockQtyPerItem: 'Quantity to add per item',
    restockToReorder: 'Fill to 2x reorder level',
    addFixedQty: 'Add fixed quantity',
    vendorStockUpdated: 'Successfully restocked {count} products from vendor.',
    confirmRestock: 'Restock {count} products from vendor now?',
    generalVendor: 'General / Current Vendor',
    filteredProducts: 'Filtered items',
    bulkPrices: 'Bulk price update',
    percentChange: 'Change (%)',
    apply: 'Apply',
    pricesUpdated: 'Category prices updated.',
    adjustmentReason: 'Adjustment reason',
    damage: 'Damage',
    expiredReason: 'Expired',
    correction: 'Correction',
    reorderTitle: 'Reorder list',
    expiryAlerts: 'Expiry alerts',
    expiring: 'Expiring soon',
    expired: 'Expired',
    purchaseEntry: 'Record a purchase',
    suppliers: 'Suppliers',
    supplierName: 'Supplier name',
    supplierPhone: 'Phone',
    supplierAddress: 'Address',
    chooseSupplier: 'Choose supplier',
    supplierRequired: 'Add a supplier before recording a purchase.',
    purchaseProduct: 'Product',
    purchaseQuantity: 'Quantity',
    purchaseCost: 'Unit cost (₹)',
    addLine: 'Add item',
    removeLine: 'Remove',
    purchaseTotal: 'Purchase total',
    savePurchase: 'Save purchase',
    purchaseSaved: 'Purchase saved and stock updated.',
    supplierAdded: 'Supplier added.',
    purchaseHistory: 'Recent purchases',
    noPurchases: 'Purchases will appear here.',
    creditTitle: 'Customer udhaar',
    creditDescription: 'Track balances and record payments as they come in.',
    outstandingBalance: 'Outstanding balance',
    customers: 'Customers',
    collectPayment: 'Collect payment',
    amountReceived: 'Amount received',
    recordPayment: 'Record payment',
    paymentSaved: 'Payment recorded.',
    addCustomer: 'Add customer',
    customerName: 'Customer name',
    customerNameTelugu: 'Name in Telugu (optional)',
    phoneNumber: 'Phone number',
    customerAdded: 'Customer added.',
    noCredit: 'No outstanding balance',
    reportsTitle: 'Shop reports',
    reportsDescription: 'A simple view of sales, best sellers, and stock movement.',
    grossMargin: 'Estimated gross margin',
    topSellers: 'Top sellers',
    topTen: 'Top 10 selling items',
    categorySales: 'Sales by category',
    lastThirtyDays: 'Last 30 days',
    dailySales: 'Daily sales',
    monthlySales: 'Monthly sales',
    salesReport: 'Sales report',
    slowMoving: 'Slow-moving stock',
    unitsSold: 'units sold',
    noSalesYet: 'No sales recorded yet.',
    healthyStock: 'Healthy stock',
    noSlowItems: 'No slow-moving items to show.',
    localData: 'Your data stays on this device',
    localDataDescription: 'Bills and stock changes save instantly, even without internet.',
    dataError: 'Could not open your local shop data.',
    retry: 'Try again',
    errorTitle: 'Could not save that change',
    dismiss: 'Dismiss',
    sale: 'Sale',
    walkIn: 'Walk-in',
    recentActivity: 'Recent activity',
    receipt: 'Bill',
    quantity: 'Qty',
    customer: 'Customer',
    noProducts: 'No products match your search.',
    noCustomers: 'Add a customer to start tracking udhaar.',
    nameRequired: 'Enter a product name.',
    customerRequired: 'Enter a customer name and phone number.',
    invalidPrice: 'Enter a valid selling price and stock quantity.',
    chooseCustomerError: 'Choose a customer for an udhaar sale.',
    loading: 'Preparing your shop…',
    todayLabel: 'TODAY',
    language: 'తెలుగు',
    weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    payment: 'Payment',
    openingBalance: 'Opening balance',
    deviceStorage: 'Saved on this device',
    localChanges: 'local changes',
    signInSync: 'Sign in to sync',
    syncNow: 'Sync now',
    syncing: 'Syncing',
    synced: 'Synced',
    syncPending: 'Changes waiting to sync',
    syncFailed: 'Sync failed',
    syncConflict: 'Sync conflict',
    conflictChoice: 'Your local edits differ from the server. Choose which copy to keep; the other copy will be replaced.',
    useServerData: 'Use server data',
    useLocalData: 'Keep this device',
    confirmUseServer: 'Replace this device’s local data and unsynced edits with the server copy?',
    confirmUseLocal: 'Replace the server copy with all data on this device? This can overwrite changes from other devices.',
    conflictOffline: 'Reconnect to resolve this sync conflict.',
  },
  te: {
    appName: 'దుకాణం',
    appSub: 'వ్యాపార నిర్వహణ',
    darkMode: 'డార్క్ మోడ్‌కు మార్చండి',
    lightMode: 'లైట్ మోడ్‌కు మార్చండి',
    store: 'సి వసుంధర డిపార్ట్‌మెంటల్ స్టోర్స్',
    location: 'కె.కోటపాడు, అనకాపల్లి జిల్లా - 531034',
    shopAddress: 'కె.కోటపాడు, యునైటెడ్ రాక్ చర్చి ఎదురుగా, అనకాపల్లి జిల్లా, పిన్ కోడ్: 531034',
    contactEmail: 'ezravilluri32@gmail.com',
    contactPhone: '7569092867',
    shopAddressTitle: 'దుకాణం చిరునామా',
    contactTitle: 'సంప్రదించండి & మద్దతు',
    rightsReserved: 'సర్వహక్కులు ప్రత్యేకించబడ్డాయి.',
    tagline: 'నాణ్యమైన కిరాణా మరియు నిత్యావసరాలు · వేగవంతమైన బిల్లింగ్',
    previous: 'మునుపటి',
    next: 'తరువాతి',
    page: 'పేజీ',
    of: '/',
    showing: 'చూపిస్తున్నది',
    ownerWorkspace: 'యజమాని వర్క్‌స్పేస్',
    openMenu: 'నావిగేషన్ మెనూ తెరవండి',
    overview: 'అవలోకనం',
    billing: 'బిల్లింగ్',
    inventory: 'స్టాక్',
    purchases: 'కొనుగోళ్లు',
    udhaar: 'ఉధార్',
    reports: 'నివేదికలు',
    offlineReady: 'ఆఫ్‌లైన్‌కు సిద్ధం',
    online: 'ఆన్‌లైన్',
    offline: 'ఆఫ్‌లైన్',
    today: 'ఈ రోజు',
    goodMorning: 'మీ దుకాణం — ఒక చూపులో',
    dashboardDescription: 'అమ్మకాలు, స్టాక్, కస్టమర్ బాకీల స్పష్టమైన వివరాలు.',
    newBill: 'కొత్త బిల్లు',
    addProduct: 'వస్తువు చేర్చండి',
    addMultipleProducts: 'అనేక వస్తువులు చేర్చండి',
    bulkProductsDescription: 'పది వస్తువులు నమోదు చేయండి లేదా మరిన్ని వరుసలు చేర్చి ఒకేసారి భద్రపరచండి.',
    bulkProductsAdded: '{count} వస్తువులు స్టాక్‌లో చేర్చబడ్డాయి.',
    addRow: 'మరొక వరుస చేర్చండి',
    removeRow: 'వరుస తొలగించండి',
    saveProducts: 'వస్తువులను భద్రపరచండి',
    noBulkProducts: 'భద్రపరచడానికి కనీసం ఒక వస్తువు వివరాలు నమోదు చేయండి.',
    incompleteBulkProduct: 'వరుస {row} కోసం పేరు, వర్గం, యూనిట్, ధర మరియు ప్రారంభ స్టాక్ నమోదు చేయండి.',
    bulkExpiryRequired: 'వరుస {row} కోసం గడువు తేదీ నమోదు చేయండి; ఈ వర్గానికి అది అవసరం.',
    addSupplier: 'సరఫరాదారుని చేర్చండి',
    loadCatalog: 'ప్రారంభ కేటలాగ్ చేర్చండి',
    catalogAdded: 'కేటలాగ్ వస్తువులు చేర్చబడ్డాయి.',
    salesToday: 'ఈ రోజు అమ్మకాలు',
    monthSales: 'ఈ నెల',
    profit: 'అంచనా లాభం',
    stockValue: 'స్టాక్ విలువ',
    creditOutstanding: 'మొత్తం ఉధార్',
    productsInStock: 'స్టాక్‌లో వస్తువులు',
    trackedItems: 'వస్తువులు',
    lowStock: 'తక్కువ స్టాక్',
    salesTrend: 'అమ్మకాల ధోరణి',
    last7Days: 'గత 7 రోజులు',
    recentSales: 'ఇటీవలి అమ్మకాలు',
    seeAll: 'అన్నీ చూడండి',
    lowStockTitle: 'మళ్లీ తెప్పించాలి',
    restock: 'స్టాక్ నింపండి',
    noRecentSales: 'పూర్తి చేసిన బిల్లులు ఇక్కడ కనిపిస్తాయి.',
    billsToday: 'బిల్లులు',
    billingTitle: 'బిల్లు తయారు చేయండి',
    billingDescription: 'వస్తువులు జోడించి, చెల్లింపు విధానాన్ని ఎంచుకోండి.',
    searchProducts: 'వస్తువులను వెతకండి',
    allItems: 'అన్ని వస్తువులు',
    inventoryItems: 'ఇన్వెంటరీ వస్తువులు',
    add: 'జోడించు',
    outOfStock: 'స్టాక్ లేదు',
    inStock: 'స్టాక్ ఉంది',
    stockShortage: 'స్టాక్ కొరత',
    onlyAvailable: 'మాత్రమే అందుబాటులో ఉంది',
    allInCart: 'అన్నీ బిల్లులో ఉన్నాయి',
    cartHasShortage: 'బిల్లులో స్టాక్ లేని వస్తువులు లేదా అధిక పరిమాణాలు ఉన్నాయి.',
    maxStockReached: 'అందుబాటులో ఉన్న గరిష్ట స్టాక్ బిల్లుకు చేర్చబడింది',
    stockCannotBeNegative: 'స్టాక్ సున్నా కంటే తక్కువగా ఉండకూడదు.',
    stockNonNegative: 'స్టాక్ తప్పనిసరిగా 0 లేదా అంతకంటే ఎక్కువ ఉండాలి.',
    yourBill: 'ప్రస్తుత బిల్లు',
    billCustomerDetails: 'కస్టమర్ వివరాలు (ఐచ్ఛికం)',
    emailAddress: 'ఇమెయిల్ చిరునామా',
    billCustomerRequired: 'ఐచ్ఛికం. రసీదు కోసం కస్టమర్ పేరు, ఫోన్ లేదా ఇమెయిల్ నమోదు చేయవచ్చు.',
    billCustomerInvalid: 'దయచేసి సరైన 10 అంకెల ఫోన్ నంబర్ లేదా సరైన ఇమెయిల్ నమోదు చేయండి.',
    optional: 'ఐచ్ఛికం',
    emptyBill: 'బిల్లులో వస్తువు చేర్చడానికి దానిపై నొక్కండి.',
    subtotal: 'మొత్తం',
    paymentMethod: 'చెల్లింపు విధానం',
    cash: 'నగదు',
    upi: 'యూపీఐ',
    udhaarOption: 'ఉధార్',
    discount: 'తగ్గింపు (₹)',
    gstIncluded: 'GST కలిపి',
    gstBreakup: 'GST వివరాలు',
    printReceipt: 'రసీదు ముద్రించండి',
    receiptWidth: 'రసీదు వెడల్పు',
    unavailableCartItem: 'ఈ సేవ్ చేసిన బిల్లులో స్టాక్‌లో లేని వస్తువు ఉంది. చెల్లింపుకు ముందు ఆ వరుసను తొలగించండి లేదా వస్తువును తిరిగి చేర్చండి.',
    removeCartItem: 'వస్తువును తొలగించండి',
    invalidCartItem: 'చెల్లింపుకు ముందు సేవ్ చేసిన బిల్లు పరిమాణాలను తనిఖీ చేయండి.',
    exportSavedBill: 'సేవ్ చేసిన బిల్లును ఎగుమతి చేయండి',
    importSavedBill: 'సేవ్ చేసిన బిల్లును తిరిగి పొందండి',
    billRestored: 'సేవ్ చేసిన బిల్లు ఈ పరికరంలో తిరిగి పొందబడింది. ఆన్‌లైన్‌లో ఉన్నప్పుడు సింక్ అవుతుంది.',
    recoveryProductMissing: 'బిల్లును తిరిగి పొందడానికి ఈ వస్తువును స్టాక్‌లో చేర్చండి లేదా సరిపోల్చండి:',
    invalidRecoveryFile: 'సరైన బిల్లు రికవరీ JSON ఫైల్‌ను ఎంచుకోండి.',
    chooseCustomer: 'కస్టమర్‌ను ఎంచుకోండి',
    addNewCustomer: 'కొత్త కస్టమర్‌ను చేర్చండి',
    completeBill: 'బిల్లు పూర్తి చేయండి',
    billCompleted: 'బిల్లు పూర్తయింది',
    billSaved: 'బిల్లు ఈ పరికరంలో భద్రపరచబడింది.',
    billSynced: 'బిల్లు PostgreSQL డేటాబేస్‌కు సమకాలీకరించబడింది.',
    billSyncPending: 'బిల్లు ఆఫ్‌లైన్‌లో భద్రపరచబడింది; కనెక్షన్ వచ్చినప్పుడు సమకాలీకరించబడుతుంది.',
    inventoryTitle: 'మీ స్టాక్',
    inventoryDescription: 'ధరలు, స్టాక్ వివరాలను తాజాగా ఉంచండి.',
    product: 'వస్తువు',
    category: 'వర్గం',
    price: 'అమ్మకం ధర',
    stock: 'స్టాక్',
    stockUpdated: 'స్టాక్ నవీకరించిన తేదీ',
    notRecorded: 'నమోదు కాలేదు',
    status: 'స్థితి',
    actions: 'చర్యలు',
    healthy: 'స్టాక్ ఉంది',
    restockNeeded: 'త్వరలో నింపండి',
    newProduct: 'కొత్త వస్తువు',
    productName: 'వస్తువు పేరు',
    teluguName: 'తెలుగు పేరు (ఐచ్ఛికం)',
    categoryName: 'వర్గం',
    sku: 'SKU / బార్‌కోడ్',
    unit: 'యూనిట్',
    quantityUnit: 'స్టాక్ మరియు అమ్మకం యూనిట్',
    priceUnitSize: 'జాబితా ధరకు సంబంధించిన పరిమాణం',
    looseItem: 'విడిగా అమ్మే వస్తువు',
    dailyPrice: 'రోజువారీ ధర వస్తువు',
    priceNeedsUpdate: 'ఈరోజు ధరను నవీకరించండి',
    priceUpdatedToday: 'ఈరోజు ధర నవీకరించబడింది',
    markPriceChecked: 'ఈరోజు తనిఖీగా గుర్తించండి',
    expiryRequired: 'గడువు తేదీ అవసరం',
    agedProduce: '3 రోజుల కంటే పాత కూరగాయలు / పండ్లు',
    archive: 'ఆర్కైవ్ చేయండి',
    unarchive: 'మళ్లీ చేర్చండి',
    archived: 'ఆర్కైవ్ చేయబడింది',
    creditLimit: 'అప్పు పరిమితి (₹)',
    remainingCredit: 'మిగిలిన అప్పు పరిమితి',
    updated: 'నవీకరించబడింది',
    returnBill: 'బిల్లును తిరిగి / రద్దు చేయండి',
    returnReason: 'తిరిగి ఇచ్చే కారణం',
    billReturned: 'తిరిగి ఇవ్వబడింది; స్టాక్ మరియు అప్పు సరిచేయబడింది.',
    returned: 'తిరిగి ఇచ్చారు',
    completed: 'పూర్తయింది',
    rounding: 'రౌండింగ్ సర్దుబాటు',
    spillage: 'కింద పడటం',
    exportPurchases: 'కొనుగోళ్ల ఎగుమతి',
    exportStockAdjustments: 'స్టాక్ మార్పుల ఎగుమతి',
    exportPriceHistory: 'ధర చరిత్ర ఎగుమతి',
    exportCreditLedger: 'అప్పు లెడ్జర్ ఎగుమతి',
    phoneInvalid: '10 అంకెల సరైన కస్టమర్ ఫోన్ నంబర్ నమోదు చేయండి.',
    costPrice: 'కొనుగోలు ధర',
    mrp: 'గరిష్ఠ చిల్లర ధర',
    gstPercent: 'GST (%)',
    expiryDate: 'గడువు తేదీ',
    openingStock: 'ప్రారంభ స్టాక్',
    reorderAt: 'హెచ్చరిక పరిమితి',
    saveProduct: 'వస్తువును భద్రపరచండి',
    cancel: 'రద్దు',
    productAdded: 'వస్తువు స్టాక్‌లో చేర్చబడింది.',
    productUpdated: 'వస్తువు వివరాలు నవీకరించబడ్డాయి.',
    productDeleted: 'వస్తువు తొలగించబడింది.',
    edit: 'సవరించు',
    delete: 'తొలగించు',
    confirmDelete: 'ఈ వస్తువును తొలగించాలా? తిరిగి పొందలేరు.',
    sortBy: 'క్రమం',
    sortName: 'పేరు',
    sortPrice: 'ధర',
    sortStock: 'స్టాక్',
    sortExpiry: 'గడువు',
    filterCategory: 'వర్గం',
    allCategories: 'అన్ని వర్గాలు',
    lowStockFilter: 'తక్కువ స్టాక్',
    expiringFilter: '30 రోజుల్లో గడువు',
    exportProducts: 'వస్తువులను ఎగుమతి',
    importProducts: 'CSV దిగుమతి',
    exportReorder: 'మళ్లీ తెప్పించే జాబితా',
    exportCsv: 'CSV ఎగుమతి',
    quickRestock: 'వెండర్ స్టాక్ నమోదు',
    restockAllLow: '1-క్లిక్‌లో రీస్టాక్ చేయండి',
    restockScope: 'రీస్టాక్ పరిధి',
    allLowStock: 'తక్కువ స్టాక్ ఉన్న వస్తువులు',
    allActiveProducts: 'మొత్తం వస్తువులు',
    restockQtyPerItem: 'ఒక్కో వస్తువుకు సంఖ్య',
    restockToReorder: 'రీఆర్డర్ స్థాయికి రీస్టాక్ చేయండి',
    addFixedQty: 'స్థిర సంఖ్యను జోడించండి',
    vendorStockUpdated: 'వెండర్ నుండి {count} వస్తువుల స్టాక్ నవీకరించబడింది.',
    confirmRestock: 'వెండర్ నుండి {count} వస్తువులను రీస్టాక్ చేయాలా?',
    generalVendor: 'సాధారణ / ప్రస్తుత వెండర్',
    filteredProducts: 'ఫిల్టర్ చేసిన వస్తువులు',
    bulkPrices: 'ధరల మార్పు',
    percentChange: 'మార్పు (%)',
    apply: 'వర్తింపజేయండి',
    pricesUpdated: 'వర్గం ధరలు నవీకరించబడ్డాయి.',
    adjustmentReason: 'స్టాక్ మార్పు కారణం',
    damage: 'దెబ్బతిన్నది',
    expiredReason: 'గడువు ముగిసింది',
    correction: 'సవరణ',
    reorderTitle: 'మళ్లీ తెప్పించే జాబితా',
    expiryAlerts: 'గడువు హెచ్చరికలు',
    expiring: 'త్వరలో గడువు',
    expired: 'గడువు ముగిసింది',
    purchaseEntry: 'కొనుగోలు నమోదు',
    suppliers: 'సరఫరాదారులు',
    supplierName: 'సరఫరాదారు పేరు',
    supplierPhone: 'ఫోన్',
    supplierAddress: 'చిరునామా',
    chooseSupplier: 'సరఫరాదారుని ఎంచుకోండి',
    supplierRequired: 'కొనుగోలు నమోదు చేయడానికి సరఫరాదారుని చేర్చండి.',
    purchaseProduct: 'వస్తువు',
    purchaseQuantity: 'పరిమాణం',
    purchaseCost: 'యూనిట్ ధర (₹)',
    addLine: 'వస్తువు చేర్చు',
    removeLine: 'తొలగించు',
    purchaseTotal: 'కొనుగోలు మొత్తం',
    savePurchase: 'కొనుగోలు భద్రపరచండి',
    purchaseSaved: 'కొనుగోలు భద్రపరచి స్టాక్ నవీకరించబడింది.',
    supplierAdded: 'సరఫరాదారు చేర్చబడ్డారు.',
    purchaseHistory: 'ఇటీవలి కొనుగోళ్లు',
    noPurchases: 'కొనుగోళ్లు ఇక్కడ కనిపిస్తాయి.',
    creditTitle: 'కస్టమర్ ఉధార్',
    creditDescription: 'బాకీలను చూడండి, చెల్లింపులను నమోదు చేయండి.',
    outstandingBalance: 'చెల్లించాల్సిన బాకీ',
    customers: 'కస్టమర్లు',
    collectPayment: 'చెల్లింపు తీసుకోండి',
    amountReceived: 'వచ్చిన మొత్తం',
    recordPayment: 'చెల్లింపును నమోదు చేయండి',
    paymentSaved: 'చెల్లింపు నమోదు చేయబడింది.',
    addCustomer: 'కస్టమర్‌ను చేర్చండి',
    customerName: 'కస్టమర్ పేరు',
    customerNameTelugu: 'తెలుగు పేరు (ఐచ్ఛికం)',
    phoneNumber: 'ఫోన్ నంబర్',
    customerAdded: 'కస్టమర్ చేర్చబడ్డారు.',
    noCredit: 'బాకీ లేదు',
    reportsTitle: 'దుకాణ నివేదికలు',
    reportsDescription: 'అమ్మకాలు, ఎక్కువ అమ్ముడైన వస్తువులు, స్టాక్ కదలిక.',
    grossMargin: 'అంచనా స్థూల లాభం',
    topSellers: 'ఎక్కువ అమ్ముడైనవి',
    topTen: 'అత్యధికంగా అమ్ముడైన 10 వస్తువులు',
    categorySales: 'వర్గాల వారీ అమ్మకాలు',
    lastThirtyDays: 'గత 30 రోజులు',
    dailySales: 'రోజువారీ అమ్మకాలు',
    monthlySales: 'నెలవారీ అమ్మకాలు',
    salesReport: 'అమ్మకాల నివేదిక',
    slowMoving: 'తక్కువ కదలిక ఉన్న స్టాక్',
    unitsSold: 'యూనిట్లు అమ్ముడయ్యాయి',
    noSalesYet: 'ఇంకా అమ్మకాలు నమోదు కాలేదు.',
    healthyStock: 'మంచి స్టాక్',
    noSlowItems: 'తక్కువ కదలిక ఉన్న వస్తువులు లేవు.',
    localData: 'మీ డేటా ఈ పరికరంలోనే ఉంటుంది',
    localDataDescription: 'ఇంటర్నెట్ లేకున్నా బిల్లులు, స్టాక్ మార్పులు భద్రంగా ఉంటాయి.',
    dataError: 'స్థానిక దుకాణ డేటాను తెరవలేకపోయాం.',
    retry: 'మళ్లీ ప్రయత్నించండి',
    errorTitle: 'మార్పును భద్రపరచలేకపోయాం',
    dismiss: 'తీసివేయండి',
    sale: 'అమ్మకం',
    walkIn: 'నేరుగా వచ్చిన కస్టమర్',
    recentActivity: 'ఇటీవలి కార్యకలాపాలు',
    receipt: 'బిల్లు',
    quantity: 'పరిమాణం',
    customer: 'కస్టమర్',
    noProducts: 'శోధనకు సరిపోయే వస్తువులు లేవు.',
    noCustomers: 'ఉధార్ కోసం కస్టమర్‌ను చేర్చండి.',
    nameRequired: 'వస్తువు పేరును నమోదు చేయండి.',
    customerRequired: 'కస్టమర్ పేరు, ఫోన్ నంబర్ నమోదు చేయండి.',
    invalidPrice: 'సరైన అమ్మకం ధర, స్టాక్ పరిమాణం నమోదు చేయండి.',
    chooseCustomerError: 'ఉధార్ అమ్మకానికి కస్టమర్‌ను ఎంచుకోండి.',
    loading: 'దుకాణాన్ని సిద్ధం చేస్తున్నాం…',
    todayLabel: 'ఈ రోజు',
    language: 'English',
    weekday: ['ఆది', 'సోమ', 'మంగళ', 'బుధ', 'గురు', 'శుక్ర', 'శని'],
    payment: 'చెల్లింపు',
    openingBalance: 'ప్రారంభ బాకీ',
    deviceStorage: 'ఈ పరికరంలో భద్రపరచబడింది',
    localChanges: 'స్థానిక మార్పులు',
    signInSync: 'సింక్ చేయడానికి సైన్ ఇన్ చేయండి',
    syncNow: 'ఇప్పుడు సింక్ చేయండి',
    syncing: 'సింక్ అవుతోంది',
    synced: 'సింక్ అయింది',
    syncPending: 'సింక్ కోసం మార్పులు వేచి ఉన్నాయి',
    syncFailed: 'సింక్ విఫలమైంది',
    syncConflict: 'సింక్‌లో విభేదం',
    conflictChoice: 'మీ పరికరంలోని మార్పులు సర్వర్‌లోని డేటాతో భిన్నంగా ఉన్నాయి. ఏ కాపీని ఉంచాలో ఎంచుకోండి; మరొక కాపీ భర్తీ అవుతుంది.',
    useServerData: 'సర్వర్ డేటా ఉపయోగించండి',
    useLocalData: 'ఈ పరికర డేటా ఉంచండి',
    confirmUseServer: 'ఈ పరికరంలోని స్థానిక డేటా మరియు సింక్ కాని మార్పులను సర్వర్ కాపీతో భర్తీ చేయాలా?',
    confirmUseLocal: 'ఈ పరికరంలోని మొత్తం డేటాతో సర్వర్ కాపీని భర్తీ చేయాలా? ఇతర పరికరాల మార్పులు పోవచ్చు.',
    conflictOffline: 'ఈ సింక్ సమస్యను పరిష్కరించడానికి మళ్లీ ఆన్‌లైన్‌కు రండి.',
  },
}

const navigation = [
  { id: 'dashboard', icon: 'grid', translation: 'overview' },
  { id: 'billing', icon: 'receipt', translation: 'billing' },
  { id: 'inventory', icon: 'box', translation: 'inventory' },
  { id: 'purchases', icon: 'receipt', translation: 'purchases' },
  { id: 'udhaar', icon: 'users', translation: 'udhaar' },
  { id: 'reports', icon: 'chart', translation: 'reports' },
]

const iconContent = {
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  receipt: <><path d="M5 3.5h14v17l-3.5-2-3.5 2-3.5-2L5 20.5z" /><path d="M8.5 8h7M8.5 12h7M8.5 16h3" /></>,
  check: <path d="M20 6 9 17l-5-5" />,
  box: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z" /><path d="m4.2 7.6 7.8 4.5 7.8-4.5M12 12v9" /></>,
  users: <><circle cx="9" cy="8" r="3.2" /><path d="M3.5 20c.4-3 2.2-4.5 5.5-4.5s5.1 1.5 5.5 4.5M16 5.3a3 3 0 0 1 0 5.6M17 15.5c2.3.4 3.5 1.9 3.7 4.5" /></>,
  chart: <><path d="M4 20V11M10 20V5M16 20v-7M22 20H2" /><path d="m3 8 6-4 6 6 6-5" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
  arrow: <><path d="M5 12h14M13 5l7 7-7 7" /></>,
  close: <><path d="m6 6 12 12M18 6 6 18" /></>,
  receiptSmall: <><path d="M6 3.5h12v17l-3-1.6-3 1.6-3-1.6-3 1.6z" /><path d="M9 8h6M9 12h6" /></>,
  wallet: <><rect x="3" y="5" width="18" height="15" rx="2.5" /><path d="M3 9h18M16 14h2" /><path d="M6 5V3h12v2" /></>,
  warning: <><path d="m12 3 9 17H3z" /><path d="M12 9v4M12 17h.01" /></>,
  sparkle: <><path d="m12 3 1.5 6.5L20 12l-6.5 1.5L12 20l-1.5-6.5L4 12l6.5-2.5z" /><path d="m19 3 .6 2.4L22 6l-2.4.6L19 9l-.6-2.4L16 6l2.4-.6z" /></>,
  refresh: <><path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4" /><path d="M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42" /></>,
  moon: <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z" />,
  phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><polyline points="3 7 12 13 21 7" /></>,
  mapPin: <><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></>,
}

function Icon({ name, size = 20 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {iconContent[name]}
    </svg>
  )
}

function formatMoney(value, locale) {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

function formatDate(value, locale) {
  if (!Number.isSafeInteger(value)) {
    return null
  }

  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(value)
}

function displayProductName(product, language) {
  const name = language === 'te' ? product.nameTe || product.name : product.name
  return product.unit && product.unit !== 'pcs' ? `${name} · ${product.unit}` : name
}

function csvEscape(value) {
  const text = value === null || value === undefined ? '' : String(value)
  return `"${text.replaceAll('"', '""')}"`
}

function downloadCsv(filename, rows) {
  const contents = `\uFEFF${rows.map((row) => row.map(csvEscape).join(',')).join('\r\n')}`
  const url = URL.createObjectURL(new Blob([contents], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function downloadJson(filename, value) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function Pagination({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  labels = { prev: 'Previous', next: 'Next', of: 'of', page: 'Page', showing: 'Showing' },
}) {
  const totalPages = Math.ceil(totalItems / pageSize) || 1
  if (totalPages <= 1) return null

  const startItem = (currentPage - 1) * pageSize + 1
  const endItem = Math.min(currentPage * pageSize, totalItems)

  return (
    <div className="os-pagination">
      <span className="os-pagination__info">
        {labels.showing} {startItem}–{endItem} {labels.of} {totalItems}
      </span>
      <div className="os-pagination__controls">
        <button
          type="button"
          className="os-pagination__button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          aria-label={labels.prev}
        >
          ‹ {labels.prev}
        </button>
        <span className="os-pagination__current">
          {labels.page} {currentPage} {labels.of} {totalPages}
        </span>
        <button
          type="button"
          className="os-pagination__button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          aria-label={labels.next}
        >
          {labels.next} ›
        </button>
      </div>
    </div>
  )
}

function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  const source = text.replace(/^\uFEFF/, '')

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index]
    if (quoted) {
      if (character === '"' && source[index + 1] === '"') {
        field += '"'
        index += 1
      } else if (character === '"') {
        quoted = false
      } else {
        field += character
      }
    } else if (character === '"' && field === '') {
      quoted = true
    } else if (character === ',') {
      row.push(field)
      field = ''
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && source[index + 1] === '\n') index += 1
      row.push(field)
      if (row.some((cell) => cell.trim())) rows.push(row)
      row = []
      field = ''
    } else {
      field += character
    }
  }
  if (quoted) throw new Error('The CSV file contains an unfinished quoted field.')
  if (field || row.length) {
    row.push(field)
    if (row.some((cell) => cell.trim())) rows.push(row)
  }
  if (rows.length < 2) throw new Error('Choose a CSV file with a header and at least one product.')

  const headers = rows[0].map((header) => header.trim().toLowerCase())
  return rows.slice(1).map((values) => Object.fromEntries(
    headers.map((header, index) => [header, values[index]?.trim() || '']),
  ))
}

function normalizeDraftCartItems(items) {
  return (Array.isArray(items) ? items : []).map((item) => ({
    ...item,
    productId: Number.isSafeInteger(Number(item.productId)) ? Number(item.productId) : item.productId,
    quantity: Number.isFinite(Number(item.quantity)) ? Number(item.quantity) : item.quantity,
  }))
}

function printBillDocument(title) {
  const previousTitle = document.title
  document.title = title
  try {
    window.print()
  } finally {
    setTimeout(() => {
      document.title = previousTitle
    }, 1000)
  }
}

function BusinessOS() {
  const { user, isLoading: isAuthLoading } = useAuth()
  const [language, setLanguage] = useState(() => (
    i18n.language === 'te' ? 'te' : 'en'
  ))
  const [screen, setScreen] = useState('dashboard')
  const [data, setData] = useState({
    products: [],
    customers: [],
    sales: [],
    saleItems: [],
    ledger: [],
    suppliers: [],
    purchases: [],
    purchaseItems: [],
    stockAdjustments: [],
    pendingChanges: 0,
  })
  const [cart, setCart] = useState([])
  const [paymentMethod, setPaymentMethod] = useState('cash')
  const [selectedCustomerId, setSelectedCustomerId] = useState('')
  const [billCustomerDetails, setBillCustomerDetails] = useState({ name: '', phone: '', email: '' })
  const [discount, setDiscount] = useState('0')
  const [lastReceiptId, setLastReceiptId] = useState(null)
  const [receiptWidth, setReceiptWidth] = useState('80')
  const [search, setSearch] = useState('')
  const [billingCategory, setBillingCategory] = useState('')
  const [inventoryCategory, setInventoryCategory] = useState('')
  const [inventoryFilter, setInventoryFilter] = useState('all')
  const [inventorySort, setInventorySort] = useState('name')
  const [adjustmentReason, setAdjustmentReason] = useState('Correction')
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [syncError, setSyncError] = useState('')
  const [syncStatus, setSyncStatus] = useState('needs-auth')
  const syncPromise = useRef(null)
  const [isOnline, setIsOnline] = useState(() => navigator.onLine)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isProductFormOpen, setIsProductFormOpen] = useState(false)
  const [isBulkProductFormOpen, setIsBulkProductFormOpen] = useState(false)
  const [isRestockFormOpen, setIsRestockFormOpen] = useState(false)
  const [restockForm, setRestockForm] = useState({
    supplierId: '',
    scope: 'low',
    quantityMode: 'reorderLevel',
    fixedQuantity: '20',
  })
  const [bulkProductRows, setBulkProductRows] = useState(() => Array.from({ length: 10 }, createEmptyBulkProductRow))
  const [theme, setTheme] = useState(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('dukaan-theme') : null
    const initialTheme = saved === 'light' ? 'light' : 'dark'
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', initialTheme)
      document.body.setAttribute('data-theme', initialTheme)
      if (initialTheme === 'dark') {
        document.documentElement.classList.add('dark')
        document.body.classList.add('dark')
      } else {
        document.documentElement.classList.remove('dark')
        document.body.classList.remove('dark')
      }
    }
    return initialTheme
  })
  const [isCustomerFormOpen, setIsCustomerFormOpen] = useState(false)
  const [isBillingCustomerFormOpen, setIsBillingCustomerFormOpen] = useState(false)
  const [isSupplierFormOpen, setIsSupplierFormOpen] = useState(false)
  const [editingProductId, setEditingProductId] = useState(null)
  const [paymentInputs, setPaymentInputs] = useState({})
  const [stockDrafts, setStockDrafts] = useState({})
  const [stockStepInputs, setStockStepInputs] = useState({})
  const [supplierForm, setSupplierForm] = useState({ name: '', phone: '', address: '' })
  const [purchaseForm, setPurchaseForm] = useState({
    supplierId: '',
    productId: '',
    quantity: '1',
    unitCost: '',
  })
  const [purchaseCart, setPurchaseCart] = useState([])
  const [bulkPriceForm, setBulkPriceForm] = useState({ category: '', percent: '' })
  const [productForm, setProductForm] = useState(createEmptyProductForm)
  const [customerForm, setCustomerForm] = useState({
    name: '',
    nameTe: '',
    phone: '',
    creditLimit: '2000',
  })
  const [inventoryPage, setInventoryPage] = useState(1)
  const [purchasesPage, setPurchasesPage] = useState(1)
  const [customersPage, setCustomersPage] = useState(1)
  const [reportsPage, setReportsPage] = useState(1)

  useEffect(() => {
    setInventoryPage(1)
  }, [search, inventoryFilter])
  const t = translations[language]
  const locale = language === 'te' ? 'te-IN' : 'en-IN'
  const isSyncAccountAvailable = Boolean(user) && syncStatus !== 'needs-auth'
  const syncLabel = !user || syncStatus === 'needs-auth' ? t.signInSync : ({
    syncing: t.syncing,
    synced: t.synced,
    pending: t.syncPending,
    offline: t.syncPending,
    error: t.syncFailed,
    conflict: t.syncConflict,
  }[syncStatus] || t.syncPending)

  useEffect(() => {
    window.localStorage.setItem('dukaan-language', language)
    document.documentElement.lang = language === 'te' ? 'te' : 'en'
    void i18n.changeLanguage(language)
  }, [language])

  useEffect(() => {
    window.localStorage.setItem('dukaan-theme', theme)
    document.documentElement.setAttribute('data-theme', theme)
    document.body.setAttribute('data-theme', theme)
    if (theme === 'dark') {
      document.documentElement.classList.add('dark')
      document.body.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
      document.body.classList.remove('dark')
    }
  }, [theme])

  useEffect(() => {
    const updateConnection = () => setIsOnline(navigator.onLine)
    window.addEventListener('online', updateConnection)
    window.addEventListener('offline', updateConnection)
    return () => {
      window.removeEventListener('online', updateConnection)
      window.removeEventListener('offline', updateConnection)
    }
  }, [])

  const refreshData = async ({ triggerSync = true } = {}) => {
    const snapshot = await loadBusinessSnapshot()
    setData(snapshot)
    if (triggerSync && user && !isAuthLoading) {
      void syncNow()
    }
  }

  const syncNow = useCallback((conflictResolution) => {
    if (syncPromise.current) return syncPromise.current

    const operation = (async () => {
      if (!user || isAuthLoading) {
        setSyncStatus('needs-auth')
        return false
      }

      setSyncStatus('syncing')
      setSyncError('')
      try {
        await prepareBusinessAccount(user.id)
        if (!navigator.onLine) {
          setData(await loadBusinessSnapshot())
          setSyncStatus('offline')
          return false
        }

        const result = await syncBusinessData(user.id, conflictResolution)
        if (result.status === 'unauthenticated') {
          setSyncStatus('needs-auth')
          return false
        }

        const snapshot = await loadBusinessSnapshot()
        setData(snapshot)
        setSyncStatus(snapshot.pendingChanges === 0 ? 'synced' : 'pending')
        return snapshot.pendingChanges === 0
      } catch (error) {
        const message = error instanceof Error ? error.message : t.syncFailed
        setSyncError(message)
        setSyncStatus(message.includes('another device') ? 'conflict' : 'error')
        return false
      }
    })()
    syncPromise.current = operation
    void operation.finally(() => {
      if (syncPromise.current === operation) syncPromise.current = null
    })
    return operation
  }, [user, isAuthLoading, t.syncFailed])

  const resolveSyncConflict = (resolution) => {
    const confirmation = resolution === 'server' ? t.confirmUseServer : t.confirmUseLocal
    if (window.confirm(confirmation)) {
      void syncNow(resolution)
    }
  }

  const retryInitialize = async () => {
    setIsLoading(true)
    setLoadError('')
    try {
      const { snapshot, draft } = await getStartupData()
      setData(snapshot)
      setCart(normalizeDraftCartItems(draft?.items || []))
      setPaymentMethod(draft?.paymentMethod || 'cash')
      setSelectedCustomerId(draft?.customerId || '')
      setBillCustomerDetails({
        name: draft?.customerDetails?.name || '',
        phone: draft?.customerDetails?.phone || '',
        email: draft?.customerDetails?.email || '',
      })
      setDiscount(String(draft?.discount ?? 0))
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : t.dataError)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    let isActive = true

    getStartupData()
      .then(({ snapshot, draft }) => {
        if (isActive) {
          setData(snapshot)
          setCart(normalizeDraftCartItems(draft?.items || []))
          setPaymentMethod(draft?.paymentMethod || 'cash')
          setSelectedCustomerId(draft?.customerId || '')
          setBillCustomerDetails({
            name: draft?.customerDetails?.name || '',
            phone: draft?.customerDetails?.phone || '',
            email: draft?.customerDetails?.email || '',
          })
          setDiscount(String(draft?.discount ?? 0))
        }
      })
      .catch((error) => {
        if (isActive) {
          setLoadError(error instanceof Error ? error.message : translations.en.dataError)
        }
      })
      .finally(() => {
        if (isActive) {
          setIsLoading(false)
        }
      })

    return () => {
      isActive = false
    }
  }, [])

  useEffect(() => {
    if (isAuthLoading || isLoading || !user) {
      return undefined
    }

    const syncIfActive = () => {
      if (isActive) {
        void syncNow()
      }
    }
    let isActive = true
    syncIfActive()
    const intervalId = window.setInterval(syncIfActive, 5000)
    window.addEventListener('online', syncIfActive)
    return () => {
      isActive = false
      window.clearInterval(intervalId)
      window.removeEventListener('online', syncIfActive)
    }
  }, [user, isAuthLoading, isLoading, syncNow])

  useEffect(() => {
    if (isLoading || loadError) {
      return
    }

    const updatedAt = Date.now()
    const draft = cart.length
      ? {
          id: 'active',
          items: cart,
          paymentMethod,
          customerId: selectedCustomerId,
          discount: Number(discount) || 0,
          customerDetails: billCustomerDetails,
          updatedAt,
        }
      : null

    businessDb.transaction('rw', [businessDb.drafts, businessDb.syncQueue], async () => {
      const savedDraft = await businessDb.drafts.get('active')
      const hasChanged = draft
        ? !savedDraft ||
          savedDraft.paymentMethod !== draft.paymentMethod ||
          savedDraft.customerId !== draft.customerId ||
          Number(savedDraft.discount || 0) !== draft.discount ||
          JSON.stringify(savedDraft.customerDetails || {}) !== JSON.stringify(draft.customerDetails) ||
          JSON.stringify(savedDraft.items) !== JSON.stringify(draft.items)
        : Boolean(savedDraft?.items?.length)

      if (!hasChanged) {
        return false
      }

      if (draft) {
        await businessDb.drafts.put(draft)
      } else {
        await businessDb.drafts.delete('active')
      }
      await businessDb.syncQueue.add({
        type: 'draft',
        recordId: 'active',
        createdAt: updatedAt,
        status: 'pending',
      })
      return true
    }).then((hasChanged) => {
      if (hasChanged && user && !isAuthLoading) {
        void syncNow()
      }
    }).catch((error) => {
      setActionError(error instanceof Error ? error.message : translations.en.dataError)
    })
  }, [cart, paymentMethod, selectedCustomerId, billCustomerDetails, discount, isLoading, loadError, user, isAuthLoading, syncNow])

  const productsById = useMemo(
    () => new Map(data.products.map((product) => [product.id, product])),
    [data.products],
  )
  const customersById = useMemo(
    () => new Map(data.customers.map((customer) => [customer.id, customer])),
    [data.customers],
  )
  const suppliersById = useMemo(
    () => new Map(data.suppliers.map((supplier) => [supplier.id, supplier])),
    [data.suppliers],
  )
  const completedSales = data.sales.filter((sale) => !sale.returnedAt)
  const todaysSalesRows = completedSales.filter((sale) => sale.createdAt >= APP_DAY_START)
  const todaysSales = todaysSalesRows
    .reduce((sum, sale) => sum + sale.total, 0)
  const monthSalesRows = completedSales.filter((sale) => sale.createdAt >= APP_MONTH_START)
  const monthSales = monthSalesRows.reduce((sum, sale) => sum + sale.total, 0)
  const creditOutstanding = data.customers.reduce((sum, customer) => sum + customer.balance, 0)
  const lowStockProducts = data.products.filter((product) => product.active && product.stock <= product.reorderLevel)
  const productsInStock = data.products.filter((product) => product.active && product.stock > 0).length
  const stockValue = data.products.reduce((sum, product) => sum + getProductAmount(product, product.stock, product.costPrice), 0)
  const salesById = new Map(data.sales.map((sale) => [sale.id, sale]))
  const estimatedProfit = data.saleItems.reduce((sum, item) => {
    const sale = salesById.get(item.saleId)
    if (!sale || sale.returnedAt || sale.createdAt < APP_MONTH_START) return sum
    const lineTotal = item.lineTotal ?? item.unitPrice * item.quantity
    return sum + lineTotal - getProductAmount(item, item.quantity, item.unitCost)
  }, 0)
  const todayKey = getTodayDateKey(APP_DATE)
  const todayPriceCutoff = APP_DAY_START
  const expiryCutoffKey = (days) => getTodayDateKey(
    new Date(APP_DATE.getFullYear(), APP_DATE.getMonth(), APP_DATE.getDate() + days),
  )
  const expiryAlertProducts = data.products.filter(
    (product) => product.expiryDate && product.expiryDate <= expiryCutoffKey(product.expiryAlertDays || 30),
  )
  const expiringProducts = expiryAlertProducts.filter((product) => product.expiryDate >= todayKey)
  const expiredProducts = expiryAlertProducts.filter((product) => product.expiryDate < todayKey)
  const missingExpiryProducts = data.products.filter((product) => product.active && product.requiresExpiry && !product.expiryDate)
  const staleProduceDate = getTodayDateKey(
    new Date(APP_DATE.getFullYear(), APP_DATE.getMonth(), APP_DATE.getDate() - 3),
  )
  const agedProduceProducts = data.products.filter((product) => (
    ['Vegetables', 'Fruits'].includes(product.category) &&
    product.receivedDate &&
    product.receivedDate <= staleProduceDate
  ))
  const priceUpdateProducts = data.products.filter((product) => (
    product.dailyPrice && (!product.priceUpdatedAt || product.priceUpdatedAt < todayPriceCutoff)
  ))
  const categoryNames = [...new Set(data.products.map((product) => product.category))].sort()
  const matchingProducts = data.products.filter((product) => {
    const query = search.trim().toLowerCase()
    const productName = `${product.name} ${product.nameTe || ''} ${product.category} ${product.sku || ''}`.toLowerCase()
    return !query || productName.includes(query)
  })
  const filteredCatalogProducts = matchingProducts
    .filter((product) => product.active)
    .filter((product) => !billingCategory || product.category === billingCategory)
  const inventoryProducts = matchingProducts
    .filter((product) => !inventoryCategory || product.category === inventoryCategory)
    .filter((product) => inventoryFilter !== 'low' || product.stock <= product.reorderLevel)
    .filter((product) => inventoryFilter !== 'expiring' || expiryAlertProducts.some((row) => row.id === product.id) || missingExpiryProducts.some((row) => row.id === product.id))
    .filter((product) => inventoryFilter !== 'archived' || !product.active)
    .filter((product) => inventoryFilter !== 'daily-price' || priceUpdateProducts.some((row) => row.id === product.id))
    .sort((left, right) => {
      if (inventorySort === 'price') return left.price - right.price
      if (inventorySort === 'stock') return left.stock - right.stock
      if (inventorySort === 'expiry') return (left.expiryDate || '9999-12-31').localeCompare(right.expiryDate || '9999-12-31')
      return left.name.localeCompare(right.name)
    })
  const productSkus = new Set(data.products.map((product) => product.sku))
  const productNameUnits = new Set(data.products.map((product) => (
    `${product.name.trim().toLocaleLowerCase()}|${String(product.unit || 'pcs').trim().toLocaleLowerCase()}`
  )))
  const hasMissingCatalogItems = kiranaCatalog.some((product) => (
    !productSkus.has(product.sku) &&
    !productNameUnits.has(`${product.name.trim().toLocaleLowerCase()}|${product.unit.trim().toLocaleLowerCase()}`)
  ))
  const cartSubtotal = cart.reduce((sum, item) => {
    const product = productsById.get(Number(item.productId))
    const quantity = Number(item.quantity)
    return sum + (product && Number.isFinite(quantity) && quantity > 0 ? getProductAmount(product, quantity) : 0)
  }, 0)
  const unavailableCartItems = cart.filter((item) => !productsById.has(Number(item.productId)))
  const invalidCartQuantities = cart.filter((item) => (
    !Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0
  ))
  const shortageCartItems = cart.filter((item) => {
    const product = productsById.get(Number(item.productId))
    return product && (product.stock <= 0 || Number(item.quantity) > product.stock)
  })
  const cartDiscount = Number(discount) || 0
  const totalBeforeRounding = Math.max(0, cartSubtotal - cartDiscount)
  const cartRoundingAmount = Math.round(totalBeforeRounding) - totalBeforeRounding
  const cartTotal = Math.round(totalBeforeRounding)
  const discountNeedsApproval = cartDiscount > cartSubtotal * 0.1 + 0.005
  const cartGstBreakdown = cart.reduce((totals, item) => {
    const product = productsById.get(Number(item.productId))
    const quantity = Number(item.quantity)
    if (!product || !Number.isFinite(quantity) || quantity <= 0) return totals
    const discountRatio = cartSubtotal > 0 ? Math.max(0, cartSubtotal - cartDiscount) / cartSubtotal : 0
    const amount = getProductAmount(product, quantity) * discountRatio
    const tax = amount - amount / (1 + Number(product.gstPercent || 0) / 100)
    totals[product.gstPercent || 0] = (totals[product.gstPercent || 0] || 0) + tax
    return totals
  }, {})
  const purchaseTotal = purchaseCart.reduce((sum, item) => {
    const product = productsById.get(item.productId)
    return sum + (product ? getProductAmount(product, item.quantity, item.unitCost) : 0)
  }, 0)
  const screenTitle = {
    dashboard: t.goodMorning,
    billing: t.billingTitle,
    inventory: t.inventoryTitle,
    purchases: t.purchases,
    udhaar: t.creditTitle,
    reports: t.reportsTitle,
  }[screen]

  const showError = (error) => {
    setNotice('')
    setActionError(error instanceof Error ? error.message : t.errorTitle)
  }

  const runAction = async (action, successMessage) => {
    setActionError('')
    setNotice('')
    try {
      await action()
      await refreshData()
      if (successMessage) {
        setNotice(successMessage)
      }
      if (user) {
        void syncNow()
      }
      return true
    } catch (error) {
      showError(error)
      return false
    }
  }

  const handleAddToCart = (product) => {
    setActionError('')
    if (lastReceiptId) {
      setLastReceiptId(null)
    }
    if (!product.active) {
      setActionError(`${product.name} is archived.`)
      return
    }
    if (product.stock <= 0) {
      setActionError(`${displayProductName(product, language)}: ${t.outOfStock}`)
      return
    }
    const currentQuantity = cart.find((item) => Number(item.productId) === product.id)?.quantity || 0
    if (currentQuantity >= product.stock) {
      setActionError(`${displayProductName(product, language)}: ${t.outOfStock} (${t.maxStockReached}: ${product.stock} ${product.quantityUnit || t.inStock})`)
      return
    }
    const addQuantity = Math.min(1, Math.max(0, product.stock - currentQuantity))
    if (addQuantity <= 0) {
      setActionError(`${displayProductName(product, language)}: ${t.outOfStock}`)
      return
    }

    setCart((currentCart) => {
      const existing = currentCart.find((item) => Number(item.productId) === product.id)
      if (existing) {
        return currentCart.map((item) => (
          Number(item.productId) === product.id
            ? { ...item, quantity: Math.round(Math.min(product.stock, item.quantity + addQuantity) * 1000) / 1000 }
            : item
        ))
      }
      return [...currentCart, { productId: product.id, quantity: addQuantity }]
    })
  }
  const addToCart = handleAddToCart

  const handleUpdateCartQuantity = (productId, delta) => {
    const product = productsById.get(productId)
    const existing = cart.find((item) => Number(item.productId) === productId)
    if (!existing) return

    const targetQuantity = Math.round((existing.quantity + delta) * 1000) / 1000
    if (targetQuantity <= 0) {
      setCart((currentCart) => currentCart.filter((item) => Number(item.productId) !== productId))
      return
    }

    if (product && targetQuantity > product.stock) {
      setActionError(`${displayProductName(product, language)}: ${t.stockShortage} - ${t.onlyAvailable} ${product.stock} ${product.quantityUnit || ''} ${t.inStock}.`)
      return
    }

    setCart((currentCart) => currentCart.map((item) => (
      Number(item.productId) === productId
        ? { ...item, quantity: targetQuantity }
        : item
    )))
  }
  const updateCartQuantity = handleUpdateCartQuantity

  const handleSetCartQuantity = (productId, rawQuantity) => {
    const product = productsById.get(productId)
    const quantity = Number(rawQuantity)
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setCart((currentCart) => currentCart.filter((item) => Number(item.productId) !== productId))
      return
    }
    if (product && quantity > product.stock) {
      setActionError(`${displayProductName(product, language)}: ${t.stockShortage} - ${t.onlyAvailable} ${product.stock} ${product.quantityUnit || ''} ${t.inStock}.`)
      const clamped = Math.round(product.stock * 1000) / 1000
      setCart((currentCart) => currentCart.map((item) => (
        Number(item.productId) === productId ? { ...item, quantity: clamped } : item
      )))
      return
    }
    if (product && !isValidProductQuantity(product, quantity)) {
      setActionError(product.isLoose ? t.invalidCartItem : 'Packaged products require whole-number quantities.')
      return
    }
    const roundedQty = Math.round(quantity * 1000) / 1000
    setCart((currentCart) => currentCart.map((item) => (
      Number(item.productId) === productId
        ? { ...item, quantity: roundedQty }
        : item
    )))
  }
  const setCartQuantity = handleSetCartQuantity

  const handleCheckout = async () => {
    if (unavailableCartItems.length) {
      setActionError(t.unavailableCartItem)
      return
    }
    if (invalidCartQuantities.length) {
      setActionError(t.invalidCartItem)
      return
    }
    if (shortageCartItems.length) {
      const firstShortage = shortageCartItems[0]
      const product = productsById.get(Number(firstShortage.productId))
      setActionError(
        product && product.stock <= 0
          ? `${displayProductName(product, language)}: ${t.outOfStock}`
          : t.cartHasShortage
      )
      return
    }
    if (paymentMethod === 'credit' && !selectedCustomerId) {
      setActionError(t.chooseCustomerError)
      return
    }
    if (!isValidBillCustomerDetails(billCustomerDetails)) {
      setActionError(t.billCustomerInvalid || t.billCustomerRequired)
      return
    }
    const discountAuthorized = discountNeedsApproval
      ? window.confirm(`Admin confirmation: ${t.discount} is more than 10% of the bill. Continue?`)
      : false
    if (discountNeedsApproval && !discountAuthorized) return

    setActionError('')
    setNotice('')
    try {
      const result = await saveBill({
        items: cart,
        paymentMethod,
        customerId: selectedCustomerId,
        customerDetails: billCustomerDetails,
        discount: Number(discount) || 0,
        discountAuthorized,
      })
      setCart([])
      setSelectedCustomerId('')
      setBillCustomerDetails({ name: '', phone: '', email: '' })
      setPaymentMethod('cash')
      setDiscount('0')
      setLastReceiptId(result.saleId)
      await refreshData({ triggerSync: false })
      const synced = user ? await syncNow() : false
      setNotice(`${t.billSaved} ${result.billNumber} · ${formatMoney(result.total, locale)} · ${synced ? t.billSynced : t.billSyncPending}`)
    } catch (error) {
      showError(error)
    }
  }

  const handlePrintReceipt = () => {
    if (!lastReceiptId) return
    const sale = receiptSale || data.sales.find((s) => String(s.id) === String(lastReceiptId))
    const billNum = sale?.billNumber || formatBillNumber(lastReceiptId)
    const rawCustomerName = sale?.customerName?.trim()
    const isWalkIn = !rawCustomerName || rawCustomerName === t.walkIn || rawCustomerName === 'Walk-in customer' || rawCustomerName === 'వాక్-ఇన్ కస్టమర్'
    const safeCustomerName = isWalkIn
      ? ''
      : `_${rawCustomerName.replace(/[^a-zA-Z0-9_\-\s]/g, '').trim().replace(/\s+/g, '_')}`
    printBillDocument(`${billNum}${safeCustomerName}`)
  }

  const handleProductSubmit = async (event) => {
    event.preventDefault()
    const price = Number(productForm.price)
    const costPrice = productForm.costPrice === '' ? price * 0.9 : Number(productForm.costPrice)
    const stock = Number(productForm.stock)
    const reorderLevel = Number(productForm.reorderLevel)
    const mrp = productForm.mrp === '' ? price : Number(productForm.mrp)
    const priceUnitSize = Number(productForm.priceUnitSize)

    if (!productForm.name.trim()) {
      setActionError(t.nameRequired)
      return
    }
    if (
      !Number.isFinite(price) || price < 0 ||
      !Number.isFinite(costPrice) || costPrice < 0 ||
      !Number.isFinite(stock) || stock < 0 ||
      !Number.isFinite(reorderLevel) || reorderLevel < 0 ||
      !Number.isFinite(priceUnitSize) || priceUnitSize <= 0
    ) {
      setActionError(t.invalidPrice)
      return
    }

    const allowBelowCost = price < costPrice
      ? window.confirm(`${t.price} is below ${t.costPrice}. Confirm this loss-making price?`)
      : false
    if (price < costPrice && !allowBelowCost) return

    const cleanProduct = {
      ...productForm,
      price,
      costPrice,
      stock,
      reorderLevel,
      mrp,
      priceUnitSize,
    }
    const saved = await runAction(
      () => editingProductId
        ? updateProduct(editingProductId, cleanProduct, { allowBelowCost })
        : addProduct(cleanProduct, { allowBelowCost }),
      editingProductId ? t.productUpdated : t.productAdded,
    )
    if (saved) {
      setProductForm(createEmptyProductForm())
      setEditingProductId(null)
      setIsProductFormOpen(false)
    }
  }

  const updateBulkProductRow = (rowIndex, field, value) => {
    setBulkProductRows((rows) => rows.map((row, index) => (
      index === rowIndex ? { ...row, [field]: value } : row
    )))
  }

  const handleBulkProductSubmit = async (event) => {
    event.preventDefault()
    const enteredRows = bulkProductRows
      .map((row, index) => ({ row, rowNumber: index + 1 }))
      .filter(({ row }) => Object.values(row).some((value) => value.trim()))
    if (!enteredRows.length) {
      setActionError(t.noBulkProducts)
      return
    }

    const products = []
    for (const { row, rowNumber } of enteredRows) {
      if (!row.name.trim() || !row.category.trim() || !row.unit.trim() || !row.price.trim() || !row.stock.trim()) {
        setActionError(t.incompleteBulkProduct.replace('{row}', String(rowNumber)))
        return
      }

      const price = Number(row.price)
      const rules = getCatalogProductRules({
        name: row.name.trim(),
        category: row.category.trim(),
        unit: row.unit.trim(),
      })
      if (rules.requiresExpiry && !row.expiryDate) {
        setActionError(t.bulkExpiryRequired.replace('{row}', String(rowNumber)))
        return
      }

      products.push({
        sku: row.sku.trim(),
        name: row.name.trim(),
        category: row.category.trim(),
        unit: row.unit.trim(),
        quantityUnit: rules.quantityUnit,
        priceUnitSize: rules.priceUnitSize,
        isLoose: rules.isLoose,
        dailyPrice: rules.dailyPrice,
        requiresExpiry: rules.requiresExpiry,
        expiryAlertDays: rules.expiryAlertDays,
        reorderLevel: rules.reorderLevel,
        gstPercent: rules.gstPercent,
        price,
        costPrice: row.costPrice.trim() ? Number(row.costPrice) : price * 0.9,
        mrp: row.mrp.trim() ? Number(row.mrp) : price,
        stock: Number(row.stock),
        expiryDate: row.expiryDate,
      })
    }

    const needsApproval = products.some((product) => product.price < product.costPrice)
    const allowBelowCost = needsApproval
      ? window.confirm(`${t.price} is below ${t.costPrice}. Confirm this loss-making price?`)
      : false
    if (needsApproval && !allowBelowCost) return

    const saved = await runAction(
      () => addProducts(products, { allowBelowCost }),
      t.bulkProductsAdded.replace('{count}', String(products.length)),
    )
    if (saved) {
      setBulkProductRows(Array.from({ length: 10 }, createEmptyBulkProductRow))
      setIsBulkProductFormOpen(false)
    }
  }

  const handleEditProduct = (product) => {
    setEditingProductId(product.id)
    setProductForm({
      sku: product.sku || '',
      name: product.name,
      nameTe: product.nameTe || '',
      category: product.category,
      unit: product.unit || 'pc',
      quantityUnit: product.quantityUnit || 'pc',
      priceUnitSize: String(product.priceUnitSize || 1),
      isLoose: Boolean(product.isLoose),
      dailyPrice: Boolean(product.dailyPrice),
      requiresExpiry: Boolean(product.requiresExpiry),
      price: String(product.price),
      costPrice: String(product.costPrice),
      mrp: String(product.mrp ?? product.price),
      gstPercent: String(product.gstPercent || 0),
      stock: String(product.stock),
      reorderLevel: String(product.reorderLevel),
      expiryDate: product.expiryDate || '',
      supplierId: product.supplierId ? String(product.supplierId) : '',
    })
    setIsProductFormOpen(true)
    setIsBulkProductFormOpen(false)
    setIsRestockFormOpen(false)
    setActionError('')
  }

  const handleDeleteProduct = async (product) => {
    if (!window.confirm(`${t.confirmDelete}\n${product.name}`)) return
    await runAction(() => deleteProduct(product.id), t.productDeleted)
  }

  const handleArchiveProduct = async (product) => {
    const action = product.active ? t.archive : t.unarchive
    if (!window.confirm(`${action} ${product.name}?`)) return
    await runAction(() => setProductActive(product.id, !product.active), `${product.name}: ${action.toLowerCase()}.`)
  }

  const handleDailyPriceCheck = async (product) => {
    await runAction(() => markDailyPriceUpdated(product.id), t.priceUpdatedToday)
  }

  const handleSaveManualStock = async (product, inputValue) => {
    if (inputValue === undefined || inputValue === null || inputValue === '') {
      setStockDrafts((prev) => {
        const copy = { ...prev }
        delete copy[product.id]
        return copy
      })
      return
    }

    const str = String(inputValue).trim()
    let targetStock
    if (str.startsWith('+') || str.startsWith('-')) {
      const delta = parseFloat(str)
      if (Number.isNaN(delta)) return
      targetStock = product.stock + delta
    } else {
      targetStock = parseFloat(str)
    }

    if (Number.isNaN(targetStock) || targetStock < 0) {
      setActionError('Stock must be a non-negative number.')
      return
    }

    if (!product.isLoose && !Number.isInteger(targetStock)) {
      setActionError('Packaged products require whole-number stock.')
      return
    }

    const delta = Math.round((targetStock - product.stock + Number.EPSILON) * 1000) / 1000
    if (delta === 0) {
      setStockDrafts((prev) => {
        const copy = { ...prev }
        delete copy[product.id]
        return copy
      })
      return
    }

    const saved = await runAction(
      () => adjustProductStock(product.id, delta, adjustmentReason),
      `${product.name} ${t.stockUpdated.toLowerCase()}: ${targetStock}.`,
    )
    if (saved) {
      setStockDrafts((prev) => {
        const copy = { ...prev }
        delete copy[product.id]
        return copy
      })
    }
  }

  const handleReturnBill = async (sale) => {
    const reason = window.prompt(`${t.returnReason} · ${sale.billNumber || formatBillNumber(sale.id)}`)
    if (reason === null) return
    const saved = await runAction(
      () => returnBill(sale.id, reason),
      `${sale.billNumber || formatBillNumber(sale.id)} ${t.billReturned}`,
    )
    if (saved) setLastReceiptId(null)
  }

  const handleImportCatalog = async () => {
    setActionError('')
    setNotice('')
    try {
      const added = await importKiranaCatalog()
      await refreshData()
      setNotice(`${added} ${t.catalogAdded}`)
      if (user) {
        void syncNow()
      }
    } catch (error) {
      showError(error)
    }
  }

  const handleImportProducts = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const rows = parseCsv(await file.text())
      const imported = rows.map((row) => ({
        sku: row.sku,
        name: row.name,
        nameTe: row.namete,
        category: row.category,
        unit: row.unit,
        quantityUnit: row.quantityunit || undefined,
        priceUnitSize: row.priceunitsize === '' ? undefined : Number(row.priceunitsize),
        isLoose: row.isloose === '' ? undefined : row.isloose === 'true',
        dailyPrice: row.dailyprice === '' ? undefined : row.dailyprice === 'true',
        requiresExpiry: row.requiresexpiry === '' ? undefined : row.requiresexpiry === 'true',
        expiryAlertDays: row.expiryalertdays === '' ? undefined : Number(row.expiryalertdays),
        price: Number(row.price),
        costPrice: row.costprice === '' ? Number(row.price) * 0.9 : Number(row.costprice),
        mrp: row.mrp === '' ? Number(row.price) : Number(row.mrp),
        gstPercent: row.gstpercent === '' ? 0 : Number(row.gstpercent),
        stock: Number(row.stock),
        reorderLevel: row.reorderlevel === '' ? 5 : Number(row.reorderlevel),
        supplierId: row.supplierid ? Number(row.supplierid) : null,
        expiryDate: row.expirydate,
        active: row.active === '' ? undefined : row.active !== 'false',
      }))
      const saved = await runAction(() => importProducts(imported), t.productUpdated)
      if (saved) setNotice(`${imported.length} ${t.productUpdated}`)
    } catch (error) {
      showError(error)
    } finally {
      event.target.value = ''
    }
  }

  const handleImportDraft = async (event) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return

    try {
      const payload = JSON.parse(await file.text())
      const restored = mapRecoveredDraft(payload, data.products, t)
      setCart(restored.items)
      setPaymentMethod(restored.paymentMethod)
      setSelectedCustomerId('')
      setBillCustomerDetails(restored.customerDetails)
      setDiscount(String(restored.discount))
      setActionError('')
      setNotice(t.billRestored)
    } catch (error) {
      showError(error)
    } finally {
      input.value = ''
    }
  }

  const handleExportDraft = () => {
    const referencedProducts = [...new Set(cart.map((item) => Number(item.productId)))]
      .map((productId) => productsById.get(productId))
      .filter(Boolean)
      .map(({ id, sku, name, nameTe, category, unit, price, costPrice, mrp, gstPercent }) => ({
        id,
        sku,
        name,
        nameTe,
        category,
        unit,
        price,
        costPrice,
        mrp,
        gstPercent,
      }))
    downloadJson('dukaan-saved-bill.json', {
      draft: {
        items: cart,
        paymentMethod,
        discount: Number(discount) || 0,
        customerDetails: billCustomerDetails,
        updatedAt: Date.now(),
      },
      products: referencedProducts,
    })
  }

  const handleExportProducts = () => {
    const headers = [
      'sku', 'name', 'nameTe', 'category', 'unit', 'quantityUnit', 'priceUnitSize',
      'isLoose', 'dailyPrice', 'requiresExpiry', 'expiryAlertDays', 'costPrice',
      'price', 'mrp', 'gstPercent', 'stock', 'reorderLevel', 'expiryDate', 'active',
    ]
    downloadCsv('dukaan-products.csv', [
      headers,
      ...data.products.map((product) => headers.map((header) => product[header] ?? '')),
    ])
  }

  const handleExportReorder = () => {
    downloadCsv('dukaan-reorder-list.csv', [
      ['sku', 'name', 'category', 'unit', 'stock', 'reorderLevel', 'supplier'],
      ...lowStockProducts.map((product) => [
        product.sku,
        product.name,
        product.category,
        product.unit,
        product.stock,
        product.reorderLevel,
        suppliersById.get(product.supplierId)?.name || '',
      ]),
    ])
  }

  const handleExportSales = () => {
    downloadCsv('dukaan-sales-report.csv', [
      ['billNumber', 'date', 'customer', 'paymentMode', 'subtotal', 'discount', 'rounding', 'total', 'status', 'returnReason'],
      ...data.sales.map((sale) => [
        sale.billNumber || formatBillNumber(sale.id),
        new Date(sale.createdAt).toISOString(),
        recordSale(sale).customerName,
        sale.paymentMethod,
        sale.total - (sale.roundingAmount || 0) + (sale.discount || 0),
        sale.discount || 0,
        sale.roundingAmount || 0,
        sale.total,
        sale.returnedAt ? 'returned' : 'completed',
        sale.returnReason || '',
      ]),
    ])
  }

  const handleExportPurchases = () => {
    downloadCsv('dukaan-purchases.csv', [
      ['purchase', 'date', 'supplier', 'product', 'sku', 'quantity', 'unitCost', 'total'],
      ...data.purchases.flatMap((purchase) => (
        data.purchaseItems
          .filter((item) => item.purchaseId === purchase.id)
          .map((item) => {
            const product = productsById.get(item.productId)
            return [
              purchase.id,
              new Date(purchase.createdAt).toISOString(),
              suppliersById.get(purchase.supplierId)?.name || '',
              product?.name || '',
              product?.sku || '',
              item.quantity,
              item.unitCost,
              getProductAmount(product || { priceUnitSize: item.priceUnitSize || 1 }, item.quantity, item.unitCost),
            ]
          })
      )),
    ])
  }

  const handleExportStockAdjustments = () => {
    downloadCsv('dukaan-stock-adjustments.csv', [
      ['date', 'sku', 'product', 'quantityChange', 'reason'],
      ...data.stockAdjustments.map((entry) => {
        const product = productsById.get(entry.productId)
        return [
          new Date(entry.createdAt).toISOString(),
          product?.sku || '',
          product?.name || '',
          entry.quantityChange,
          entry.reason,
        ]
      }),
    ])
  }

  const handleExportPriceHistory = () => {
    downloadCsv('dukaan-price-history.csv', [
      ['sku', 'product', 'oldPrice', 'newPrice', 'changedAt'],
      ...data.products.flatMap((product) => (product.priceHistory || []).map((entry) => [
        product.sku,
        product.name,
        entry.oldPrice,
        entry.newPrice,
        new Date(entry.changedAt).toISOString(),
      ])),
    ])
  }

  const handleExportCreditLedger = () => {
    downloadCsv('dukaan-credit-ledger.csv', [
      ['date', 'customer', 'phone', 'type', 'amount', 'bill'],
      ...data.ledger.map((entry) => {
        const customer = customersById.get(entry.customerId)
        return [
          new Date(entry.createdAt).toISOString(),
          customer?.name || '',
          customer?.phone || '',
          entry.type,
          entry.amount,
          entry.saleId ? formatBillNumber(entry.saleId) : '',
        ]
      }),
    ])
  }

  const handleBulkPriceUpdate = async (event) => {
    event.preventDefault()
    const percent = Number(bulkPriceForm.percent)
    const couldLoseMoney = data.products.some((product) => (
      product.category === bulkPriceForm.category &&
      product.price * (1 + percent / 100) < product.costPrice
    ))
    const allowBelowCost = couldLoseMoney
      ? window.confirm('This update will put some items below cost. Confirm the loss-making update?')
      : false
    if (couldLoseMoney && !allowBelowCost) return
    const saved = await runAction(
      () => bulkUpdateCategoryPrices(bulkPriceForm.category, bulkPriceForm.percent, { allowBelowCost }),
      t.pricesUpdated,
    )
    if (saved) setBulkPriceForm((current) => ({ ...current, percent: '' }))
  }

  const handleBulkRestock = async (event) => {
    event.preventDefault()
    setActionError('')
    let productIds = null
    if (restockForm.scope === 'low') {
      productIds = lowStockProducts.map((p) => p.id)
    } else if (restockForm.scope === 'filtered') {
      productIds = inventoryProducts.map((p) => p.id)
    } else if (restockForm.scope === 'all') {
      productIds = data.products.filter((p) => p.active !== false).map((p) => p.id)
    }

    if (productIds && productIds.length === 0) {
      setActionError('No eligible products found for the selected restock scope.')
      return
    }

    const countToRestock = productIds ? productIds.length : lowStockProducts.length
    const promptMsg = t.confirmRestock.replace('{count}', String(countToRestock))
    if (!window.confirm(promptMsg)) return

    let updatedCount = 0
    const saved = await runAction(async () => {
      updatedCount = await bulkRestockProducts({
        productIds,
        supplierId: restockForm.supplierId ? Number(restockForm.supplierId) : null,
        quantityMode: restockForm.quantityMode,
        fixedQuantity: Number(restockForm.fixedQuantity) || 20,
        reason: 'Correction',
      })
    }, t.vendorStockUpdated.replace('{count}', String(updatedCount || countToRestock)))

    if (saved) {
      setIsRestockFormOpen(false)
    }
  }

  const handleSupplierSubmit = async (event) => {
    event.preventDefault()
    let supplierId
    const saved = await runAction(async () => {
      supplierId = await addSupplier(supplierForm)
    }, t.supplierAdded)
    if (saved) {
      setSupplierForm({ name: '', phone: '', address: '' })
      setPurchaseForm((current) => ({ ...current, supplierId: String(supplierId) }))
      setIsSupplierFormOpen(false)
    }
  }

  const handlePurchaseLineAdd = () => {
    const product = productsById.get(Number(purchaseForm.productId))
    const quantity = Number(purchaseForm.quantity)
    const unitCost = Number(purchaseForm.unitCost)
    if (!product || !isValidProductQuantity(product, quantity) || !Number.isFinite(unitCost) || unitCost < 0) {
      setActionError('Choose a product and enter a valid quantity and cost.')
      return
    }
    if (purchaseCart.some((item) => item.productId === product.id)) {
      setActionError('Add each product only once to a purchase.')
      return
    }
    setActionError('')
    setPurchaseCart((current) => [...current, {
      productId: product.id,
      name: product.name,
      unit: product.unit,
      quantity,
      unitCost,
    }])
    setPurchaseForm((current) => ({ ...current, productId: '', quantity: '1', unitCost: '' }))
  }

  const handlePurchaseSubmit = async (event) => {
    event.preventDefault()
    if (!purchaseForm.supplierId || !purchaseCart.length) {
      setActionError(t.supplierRequired)
      return
    }
    const costExceedsPrice = purchaseCart.some((item) => (
      item.unitCost > (productsById.get(item.productId)?.price ?? 0)
    ))
    const allowBelowCost = costExceedsPrice
      ? window.confirm('Purchase cost exceeds selling price for some items. Confirm to continue?')
      : false
    if (costExceedsPrice && !allowBelowCost) return
    const saved = await runAction(
      () => savePurchase({
        supplierId: purchaseForm.supplierId,
        items: purchaseCart,
        allowBelowCost,
      }),
      t.purchaseSaved,
    )
    if (saved) setPurchaseCart([])
  }

  const handleCustomerSubmit = async (event) => {
    event.preventDefault()
    if (!customerForm.name.trim() || !customerForm.phone.trim()) {
      setActionError(t.customerRequired)
      return
    }
    if (!/^\d{10}$/.test(customerForm.phone.replace(/\D/g, ''))) {
      setActionError(t.phoneInvalid)
      return
    }
    let addedCustomerId
    const saved = await runAction(async () => {
      addedCustomerId = await addCustomer(customerForm)
    }, t.customerAdded)
    if (saved) {
      if (screen === 'billing' && addedCustomerId !== undefined) {
        setSelectedCustomerId(String(addedCustomerId))
        setBillCustomerDetails((current) => ({
          ...current,
          name: customerForm.name.trim(),
          phone: customerForm.phone,
          email: '',
        }))
      }
      setCustomerForm({ name: '', nameTe: '', phone: '', creditLimit: '2000' })
      setIsCustomerFormOpen(false)
      setIsBillingCustomerFormOpen(false)
    }
  }

  const handlePayment = async (customerId) => {
    const amount = Number(paymentInputs[customerId])
    const saved = await runAction(() => recordCreditPayment(customerId, amount), t.paymentSaved)
    if (saved) {
      setPaymentInputs((current) => ({ ...current, [customerId]: '' }))
    }
  }

  const handleCreditLimitUpdate = async (customer) => {
    const value = window.prompt(`${t.creditLimit} · ${customer.name}`, String(customer.creditLimit ?? 2000))
    if (value === null) return
    await runAction(
      () => updateCustomerCreditLimit(customer.id, value),
      `${t.creditLimit} ${t.updated}.`,
    )
  }

  const recordSale = (sale) => {
    const customer = sale.customerId ? customersById.get(sale.customerId) : null
    return {
      ...sale,
      customerName: sale.customerName || (customer
        ? language === 'te' ? customer.nameTe || customer.name : customer.name
        : t.walkIn),
    }
  }

  const receiptSale = data.sales.find((sale) => String(sale.id) === String(lastReceiptId))
  const receiptItems = data.saleItems.filter((item) => String(item.saleId) === String(lastReceiptId))
  const receiptSubtotal = receiptSale
    ? receiptSale.total - (receiptSale.roundingAmount || 0) + (receiptSale.discount || 0)
    : 0
  const receiptGst = receiptItems.reduce((totals, item) => {
    totals[item.gstPercent] = (totals[item.gstPercent] || 0) + item.gstAmount
    return totals
  }, {})

  const lastSevenDays = LAST_SEVEN_DATES.map((date) => {
    const dayStart = date.getTime()
    const dayEnd = dayStart + 24 * 60 * 60 * 1000
    const total = completedSales
      .filter((sale) => sale.createdAt >= dayStart && sale.createdAt < dayEnd)
      .reduce((sum, sale) => sum + sale.total, 0)

    return {
      date,
      total,
      label: t.weekday[date.getDay()],
    }
  })
  const lastThirtyDays = LAST_THIRTY_DATES.map((date) => {
    const dayStart = date.getTime()
    const dayEnd = dayStart + 24 * 60 * 60 * 1000
    const total = completedSales
      .filter((sale) => sale.createdAt >= dayStart && sale.createdAt < dayEnd)
      .reduce((sum, sale) => sum + sale.total, 0)
    return { date, total }
  })
  const chartMax30 = Math.max(1, ...lastThirtyDays.map((day) => day.total))

  const completedSaleIds = new Set(completedSales.map((sale) => sale.id))
  const completedSaleItems = data.saleItems.filter((item) => completedSaleIds.has(item.saleId))
  const soldByProduct = completedSaleItems.reduce((totals, item) => {
    const current = totals.get(item.productId) || { quantity: 0, margin: 0 }
    current.quantity += item.quantity
    current.margin += (item.lineTotal ?? item.unitPrice * item.quantity) - getProductAmount(item, item.quantity, item.unitCost)
    totals.set(item.productId, current)
    return totals
  }, new Map())
  const topProducts = [...soldByProduct.entries()]
    .map(([productId, totals]) => ({
      product: productsById.get(productId),
      ...totals,
    }))
    .filter((entry) => entry.product)
    .sort((left, right) => right.quantity - left.quantity)
  const slowMovingProducts = data.products.filter(
    (product) => product.active && !soldByProduct.has(product.id) && product.stock > product.reorderLevel,
  )
  const categorySales = [...completedSaleItems.reduce((totals, item) => {
    const category = productsById.get(item.productId)?.category
    if (!category) return totals
    totals.set(category, (totals.get(category) || 0) + (item.lineTotal ?? item.unitPrice * item.quantity))
    return totals
  }, new Map())]
    .map(([category, total]) => ({ category, total }))
    .sort((left, right) => right.total - left.total)
  const categorySalesMax = Math.max(1, ...categorySales.map((item) => item.total))

  const goTo = (screenId) => {
    setScreen(screenId)
    setSearch('')
    setIsMenuOpen(false)
    setActionError('')
    setNotice('')
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const openNewProductForm = () => {
    setEditingProductId(null)
    setProductForm(createEmptyProductForm())
    setIsBulkProductFormOpen(false)
    setIsRestockFormOpen(false)
    setIsProductFormOpen(true)
  }

  const openBulkProductForm = () => {
    setIsProductFormOpen(false)
    setIsRestockFormOpen(false)
    setBulkProductRows(Array.from({ length: 10 }, createEmptyBulkProductRow))
    setIsBulkProductFormOpen(true)
    setActionError('')
  }

  const openRestockForm = () => {
    setIsProductFormOpen(false)
    setIsBulkProductFormOpen(false)
    setIsRestockFormOpen(true)
    setActionError('')
  }

  const renderPageHeading = (description) => (
    <div className="os-page-heading">
      <div>
        <p className="os-overline">{t.ownerWorkspace}</p>
        <h1>{screenTitle}</h1>
        <p className="os-page-description">{description}</p>
      </div>
      {screen === 'dashboard' && (
        <button className="os-button os-button--primary" type="button" onClick={() => goTo('billing')}>
          <Icon name="plus" size={18} />
          {t.newBill}
        </button>
      )}
      {screen === 'inventory' && (
        <button
          className="os-button os-button--primary"
          type="button"
          onClick={openNewProductForm}
        >
          <Icon name="plus" size={18} />
          {t.addProduct}
        </button>
      )}
    </div>
  )

  const renderDashboard = () => (
    <>
      {renderPageHeading(t.dashboardDescription)}

      <section className="os-metric-grid" aria-label={t.today}>
        <article className="os-metric-card os-metric-card--sales">
          <div className="os-metric-card__top">
            <span className="os-metric-icon"><Icon name="receiptSmall" /></span>
            <span className="os-metric-change">{t.todayLabel}</span>
          </div>
          <p>{t.salesToday}</p>
          <strong>{formatMoney(todaysSales, locale)}</strong>
          <small>{todaysSalesRows.length} {t.billsToday}</small>
        </article>
        <article className="os-metric-card">
          <div className="os-metric-card__top">
            <span className="os-metric-icon os-metric-icon--blue"><Icon name="chart" /></span>
            <span className="os-metric-note">{t.monthlySales}</span>
          </div>
          <p>{t.monthSales}</p>
          <strong>{formatMoney(monthSales, locale)}</strong>
          <small>{monthSalesRows.length} {t.sale.toLowerCase()}</small>
        </article>
        <article className="os-metric-card">
          <div className="os-metric-card__top">
            <span className="os-metric-icon os-metric-icon--gold"><Icon name="sparkle" /></span>
            <span className="os-metric-note">{t.monthSales}</span>
          </div>
          <p>{t.profit}</p>
          <strong>{formatMoney(estimatedProfit, locale)}</strong>
          <small>{t.grossMargin}</small>
        </article>
        <article className="os-metric-card">
          <div className="os-metric-card__top">
            <span className="os-metric-icon"><Icon name="box" /></span>
            <span className="os-metric-note">{t.costPrice}</span>
          </div>
          <p>{t.stockValue}</p>
          <strong>{formatMoney(stockValue, locale)}</strong>
          <small>{data.products.length} {t.trackedItems}</small>
        </article>
        <article className="os-metric-card">
          <div className="os-metric-card__top">
            <span className="os-metric-icon os-metric-icon--gold"><Icon name="wallet" /></span>
            <span className="os-metric-note">{t.customers}</span>
          </div>
          <p>{t.creditOutstanding}</p>
          <strong>{formatMoney(creditOutstanding, locale)}</strong>
          <small>{data.customers.length} {t.customers.toLowerCase()}</small>
        </article>
        <article className="os-metric-card">
          <div className="os-metric-card__top">
            <span className="os-metric-icon os-metric-icon--blue"><Icon name="box" /></span>
            <span className="os-metric-note">{t.healthy}</span>
          </div>
          <p>{t.productsInStock}</p>
          <strong>{productsInStock}</strong>
          <small>{t.trackedItems}</small>
        </article>
        <article className="os-metric-card">
          <div className="os-metric-card__top">
            <span className="os-metric-icon os-metric-icon--rose"><Icon name="warning" /></span>
            <button className="os-inline-link" type="button" onClick={() => { setInventoryFilter('low'); goTo('inventory') }}>
              {t.restock}
            </button>
          </div>
          <p>{t.lowStock}</p>
          <strong>{lowStockProducts.length}</strong>
          <small>{t.restockNeeded}</small>
        </article>
      </section>

      <section className="os-dashboard-grid">
        <article className="os-panel os-chart-panel">
          <div className="os-panel-heading">
            <div>
              <h2>{t.salesTrend}</h2>
              <p>{t.lastThirtyDays}</p>
            </div>
            <span className="os-period-badge">{t.monthSales}</span>
          </div>
          <div className="os-chart os-chart--month" role="img" aria-label={`${t.salesTrend}, ${t.lastThirtyDays}`}>
            {lastThirtyDays.map((day) => (
              <div className="os-chart__column" key={day.date.toISOString()} title={`${day.date.toLocaleDateString(locale)}: ${formatMoney(day.total, locale)}`}>
                <span className="os-chart__value">{day.total ? formatMoney(day.total, locale) : ''}</span>
                <div className="os-chart__track">
                  <span
                    className={`os-chart__bar ${day.total ? 'is-filled' : ''}`}
                    style={{ height: `${Math.max(4, (day.total / chartMax30) * 100)}%` }}
                  />
                </div>
                <span className="os-chart__label">{day.date.getDate() % 5 === 0 || day.date.getDate() === 1 ? day.date.getDate() : ''}</span>
              </div>
            ))}
          </div>
        </article>

        <article className="os-panel">
          <div className="os-panel-heading">
            <div><h2>{t.categorySales}</h2><p>{t.salesReport}</p></div>
          </div>
          {categorySales.length ? (
            <ul className="os-category-sales">
              {categorySales.slice(0, 7).map((item) => (
                <li key={item.category}>
                  <span>{item.category}</span>
                  <span className="os-category-sales__track">
                    <i style={{ width: `${(item.total / categorySalesMax) * 100}%` }} />
                  </span>
                  <strong>{formatMoney(item.total, locale)}</strong>
                </li>
              ))}
            </ul>
          ) : <div className="os-empty-state"><p>{t.noSalesYet}</p></div>}
        </article>

        <article className="os-panel os-low-stock-panel">
          <div className="os-panel-heading">
            <div>
              <h2>{t.lowStockTitle}</h2>
              <p>{lowStockProducts.length} {t.lowStock.toLowerCase()}</p>
            </div>
            <button className="os-icon-button" type="button" onClick={() => { setInventoryFilter('low'); goTo('inventory') }} aria-label={t.inventory}>
              <Icon name="arrow" size={18} />
            </button>
          </div>
          {lowStockProducts.length ? (
            <ul className="os-stock-list">
              {lowStockProducts.slice(0, 4).map((product) => (
                <li key={product.id}>
                  <span className="os-product-avatar">{product.name.slice(0, 1)}</span>
                  <span className="os-stock-list__name">
                    <strong>{displayProductName(product, language)}</strong>
                    <small>{product.category}</small>
                  </span>
                  <span className="os-stock-list__count">{product.stock} {t.inStock}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="os-empty-state"><Icon name="check" size={24} /><p>{t.healthyStock}</p></div>
          )}
        </article>

        <article className="os-panel os-recent-panel">
          <div className="os-panel-heading">
            <div>
              <h2>{t.recentSales}</h2>
              <p>{t.recentActivity}</p>
            </div>
            <button className="os-inline-link" type="button" onClick={() => goTo('reports')}>
              {t.seeAll}
            </button>
          </div>
          {data.sales.length ? (
            <div className="os-table-wrap">
              <table className="os-table">
                <thead>
                  <tr><th>{t.receipt}</th><th>{t.customer}</th><th>{t.payment}</th><th>{t.subtotal}</th></tr>
                </thead>
                <tbody>
                  {data.sales.slice(0, 5).map((sale) => {
                    const displaySale = recordSale(sale)
                    return (
                      <tr key={sale.id}>
                        <td>{sale.billNumber || formatBillNumber(sale.id)}{sale.returnedAt && <small className="os-warning-text"> · {t.returned}</small>}</td>
                        <td>{displaySale.customerName}</td>
                        <td>
                          <span className={`os-payment-pill ${sale.paymentMethod === 'credit' ? 'is-credit' : ''}`}>
                            {sale.paymentMethod === 'credit' ? t.udhaarOption : sale.paymentMethod === 'upi' ? t.upi : t.cash}
                          </span>
                        </td>
                        <td className="os-table__amount">{formatMoney(sale.total, locale)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="os-empty-state"><span>↗</span><p>{t.noRecentSales}</p></div>
          )}
        </article>
      </section>
    </>
  )

  const renderBilling = () => (
    <>
      {renderPageHeading(t.billingDescription)}
      <div className="os-billing-layout">
        <section className="os-panel os-catalog-panel">
          <div className="os-section-toolbar os-billing-toolbar">
            <div className="os-billing-search-row">
              <label className="os-search os-search--inline">
                <Icon name="search" size={18} />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter') return
                    event.preventDefault()
                    const query = search.trim().toLowerCase()
                    const match = filteredCatalogProducts.find((product) => (
                      product.sku?.toLowerCase() === query || product.name.toLowerCase() === query
                    ))
                    if (match) addToCart(match)
                    else setActionError(t.noProducts)
                  }}
                  placeholder={t.searchProducts}
                  aria-label={t.searchProducts}
                />
              </label>
              <label className="os-field os-compact-field os-billing-category-field">
                <span className="sr-only">{t.filterCategory}</span>
                <select
                  className="os-billing-category-select"
                  value={billingCategory}
                  onChange={(event) => setBillingCategory(event.target.value)}
                  aria-label={t.filterCategory}
                >
                  <option value="">{t.allCategories}</option>
                  {categoryNames.map((category) => (
                    <option value={category} key={category}>{category}</option>
                  ))}
                </select>
              </label>
            </div>
            <span className="os-count">{filteredCatalogProducts.length} {t.inventoryItems}</span>
          </div>

          {categoryNames.length > 0 && (
            <div className="os-category-chips" role="tablist" aria-label={t.filterCategory}>
              <button
                type="button"
                className={`os-category-chip ${!billingCategory ? 'is-active' : ''}`}
                onClick={() => setBillingCategory('')}
              >
                {t.allCategories}
              </button>
              {categoryNames.map((category) => (
                <button
                  type="button"
                  key={category}
                  className={`os-category-chip ${billingCategory === category ? 'is-active' : ''}`}
                  onClick={() => setBillingCategory(billingCategory === category ? '' : category)}
                >
                  {category}
                </button>
              ))}
            </div>
          )}
          <div className="os-product-grid">
            {filteredCatalogProducts.map((product) => {
              const quantityInCart = cart.find((item) => item.productId === product.id)?.quantity || 0
              const remainingStock = Math.max(0, product.stock - quantityInCart)
              const isOutOfStock = product.stock <= 0 || remainingStock <= 0
              const isLowStock = !isOutOfStock && remainingStock <= (product.reorderLevel || 5)
              const availabilityLabel = product.stock <= 0
                ? t.outOfStock
                : remainingStock <= 0
                ? `${t.outOfStock} (${t.allInCart})`
                : `${remainingStock} ${product.quantityUnit || t.inStock}`
              return (
                <button
                  className={`os-product-card ${isOutOfStock ? 'is-out-of-stock' : isLowStock ? 'is-low-stock' : ''}`}
                  type="button"
                  key={product.id}
                  onClick={() => addToCart(product)}
                  disabled={!product.active || isOutOfStock}
                  title={isOutOfStock ? `${product.name} - ${t.outOfStock}` : undefined}
                >
                  <span className="os-product-card__icon"><Icon name="box" size={22} /></span>
                  <span className="os-product-card__category">{product.category}</span>
                  <strong>{displayProductName(product, language)}</strong>
                  {isOutOfStock && (
                    <span className="os-product-card__stock-badge">{t.outOfStock}</span>
                  )}
                  <span className="os-product-card__bottom">
                    <b>{formatMoney(product.price, locale)} <small>/{product.unit}</small></b>
                    <small className={isOutOfStock ? 'os-stock-danger' : isLowStock ? 'os-stock-warning' : ''}>
                      {availabilityLabel}
                    </small>
                  </span>
                </button>
              )
            })}
          </div>
          {!filteredCatalogProducts.length && <div className="os-empty-state"><p>{t.noProducts}</p></div>}
        </section>

        <aside className="os-panel os-cart-panel">
          <div className="os-cart-heading">
            <span className="os-metric-icon"><Icon name="receipt" /></span>
            <div><h2>{t.yourBill}</h2><p>{cart.length} {t.product.toLowerCase()}</p></div>
            <label className="os-button os-button--secondary os-file-button os-draft-import">
              {t.importSavedBill}
              <input type="file" accept=".json,application/json" onChange={handleImportDraft} aria-label={t.importSavedBill} />
            </label>
            <button className="os-button os-button--secondary os-draft-import" type="button" onClick={handleExportDraft} disabled={!cart.length}>
              {t.exportSavedBill}
            </button>
          </div>
          {lastReceiptId && !cart.length ? (
            <div className="os-completed-bill-card">
              <div className="os-completed-bill-badge">
                <Icon name="check" size={16} />
                <span>{t.billCompleted}</span>
              </div>
              <h3>{receiptSale?.billNumber || formatBillNumber(lastReceiptId)}</h3>
              <div className="os-completed-bill-meta">
                <div><span>{t.customer}</span><strong>{recordSale(receiptSale || {}).customerName}</strong></div>
                {receiptSale?.customerPhone && <div><span>{t.phoneNumber}</span><strong>{receiptSale.customerPhone}</strong></div>}
                <div><span>{t.sale}</span><strong>{formatMoney(receiptSale?.total || 0, locale)}</strong></div>
                <div><span>{t.paymentMethod}</span><strong>{receiptSale?.paymentMethod === 'credit' ? t.udhaarOption : receiptSale?.paymentMethod === 'upi' ? t.upi : t.cash}</strong></div>
              </div>
              <div className="os-completed-bill-actions">
                <label className="os-field os-receipt-width">
                  <span>{t.receiptWidth}</span>
                  <select value={receiptWidth} onChange={(event) => setReceiptWidth(event.target.value)}>
                    <option value="58">58 mm</option>
                    <option value="80">80 mm</option>
                  </select>
                </label>
                <button
                  className="os-button os-button--primary os-button--full"
                  type="button"
                  onClick={handlePrintReceipt}
                >
                  <Icon name="receipt" size={18} />
                  {t.printReceipt} {formatBillNumber(lastReceiptId)}
                </button>
                <button
                  className="os-button os-button--secondary os-button--full"
                  type="button"
                  onClick={() => setLastReceiptId(null)}
                >
                  + {t.newBill}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="os-cart-items">
                {cart.length ? cart.map((item, index) => {
                  const product = productsById.get(Number(item.productId))
                  if (!product) {
                    return (
                      <div className="os-cart-item os-cart-item--unavailable" key={`${item.productId}-${index}`}>
                        <div className="os-cart-item__info">
                          <strong>{t.product} #{String(item.productId)}</strong>
                          <small>{t.unavailableCartItem}</small>
                        </div>
                        <span>{item.quantity} {t.quantity}</span>
                        <button
                          className="os-inline-link"
                          type="button"
                          onClick={() => setCart((current) => current.filter((entry) => entry !== item))}
                        >
                          {t.removeCartItem}
                        </button>
                      </div>
                    )
                  }
                  const isItemOutOfStock = product.stock <= 0
                  const isItemShortage = item.quantity > product.stock
                  return (
                      <div className={`os-cart-item ${isItemOutOfStock || isItemShortage ? 'os-cart-item--shortage' : ''}`} key={item.productId}>
                        <div className="os-cart-item__info">
                          <strong>{displayProductName(product, language)}</strong>
                          <small>{formatMoney(product.price, locale)} / {product.unit}</small>
                          {(isItemOutOfStock || isItemShortage) && (
                            <span className="os-cart-shortage-alert">
                              {isItemOutOfStock ? t.outOfStock : `${t.onlyAvailable} ${product.stock} ${t.inStock}`}
                            </span>
                          )}
                        </div>
                        <div className="os-quantity-control">
                          <button type="button" onClick={() => updateCartQuantity(product.id, -1)} aria-label={`Decrease ${product.name}`}>−</button>
                          <input
                            type="number"
                            min="0.001"
                            max={Math.max(0.001, product.stock)}
                            step={product.isLoose ? '0.001' : '1'}
                            value={item.quantity}
                            onChange={(event) => setCartQuantity(product.id, event.target.value)}
                            aria-label={`${t.quantity} ${product.name}`}
                          />
                          <small>{product.quantityUnit || product.unit}</small>
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(product.id, 1)}
                            aria-label={`Increase ${product.name}`}
                            disabled={item.quantity >= product.stock}
                          >+</button>
                        </div>
                        <strong className="os-cart-item__total">{formatMoney(getProductAmount(product, item.quantity), locale)}</strong>
                      </div>
                    )
                }) : (
                  <div className="os-cart-empty">
                    <span><Icon name="receipt" size={24} /></span>
                    <p>{t.emptyBill}</p>
                  </div>
                )}
              </div>
              {cart.length > 0 && (
                <section className="os-bill-customer" aria-label={t.billCustomerDetails}>
                  <h3>{t.billCustomerDetails}</h3>
                  <div className="os-bill-customer__fields">
                    <label className="os-field">
                      <span>{t.customerName}</span>
                      <input
                        type="text"
                        autoComplete="name"
                        value={billCustomerDetails.name}
                        onChange={(event) => setBillCustomerDetails((current) => ({ ...current, name: event.target.value }))}
                        maxLength={80}
                        placeholder={t.optional}
                      />
                    </label>
                    <label className="os-field">
                      <span>{t.phoneNumber}</span>
                      <input
                        type="tel"
                        autoComplete="tel"
                        value={billCustomerDetails.phone}
                        onChange={(event) => setBillCustomerDetails((current) => ({ ...current, phone: event.target.value }))}
                        maxLength={20}
                        placeholder={t.optional}
                      />
                    </label>
                    <label className="os-field">
                      <span>{t.emailAddress}</span>
                      <input
                        type="email"
                        autoComplete="email"
                        value={billCustomerDetails.email}
                        onChange={(event) => setBillCustomerDetails((current) => ({ ...current, email: event.target.value }))}
                        maxLength={254}
                        placeholder={t.optional}
                      />
                    </label>
                  </div>
                  <small>{t.billCustomerRequired}</small>
                </section>
              )}
              <div className="os-cart-summary">
                <div><span>{t.subtotal}</span><strong>{formatMoney(cartSubtotal, locale)}</strong></div>
                <label className="os-field os-discount-field">
                  <span>{t.discount}</span>
                  <input
                    type="number"
                    min="0"
                    max={cartSubtotal}
                    step="0.01"
                    value={discount}
                    onChange={(event) => setDiscount(event.target.value)}
                  />
                </label>
                {discountNeedsApproval && <p className="os-warning-note">{t.discount} above 10% requires admin confirmation.</p>}
                <div><span>{t.gstIncluded}</span><strong>{formatMoney(Object.values(cartGstBreakdown).reduce((sum, value) => sum + value, 0), locale)}</strong></div>
                {Object.entries(cartGstBreakdown).map(([rate, amount]) => (
                  <div className="os-gst-line" key={rate}><span>{t.gstBreakup} · {rate}%</span><strong>{formatMoney(amount, locale)}</strong></div>
                ))}
                <div className="os-cart-total"><span>{t.sale}</span><strong>{formatMoney(cartTotal, locale)}</strong></div>
                {!!cartRoundingAmount && (
                  <div><span>{t.rounding}</span><strong>{cartRoundingAmount > 0 ? '+' : ''}{formatMoney(cartRoundingAmount, locale)}</strong></div>
                )}
                <p>{t.paymentMethod}</p>
                <div className="os-payment-toggle">
                  <button
                    type="button"
                    className={paymentMethod === 'cash' ? 'is-active' : ''}
                    onClick={() => {
                      setPaymentMethod('cash')
                      setIsBillingCustomerFormOpen(false)
                    }}
                  >
                    {t.cash}
                  </button>
                  <button
                    type="button"
                    className={paymentMethod === 'upi' ? 'is-active' : ''}
                    onClick={() => {
                      setPaymentMethod('upi')
                      setIsBillingCustomerFormOpen(false)
                    }}
                  >
                    {t.upi}
                  </button>
                  <button
                    type="button"
                    className={paymentMethod === 'credit' ? 'is-active' : ''}
                    onClick={() => setPaymentMethod('credit')}
                  >
                    {t.udhaarOption}
                  </button>
                </div>
                {paymentMethod === 'credit' && (
                  <label className="os-field">
                    <span>{t.chooseCustomer}</span>
                    <select
                      value={selectedCustomerId}
                      onChange={(event) => {
                        if (event.target.value === ADD_CUSTOMER_OPTION) {
                          setSelectedCustomerId('')
                          setCustomerForm({
                            name: billCustomerDetails.name || '',
                            nameTe: '',
                            phone: billCustomerDetails.phone || '',
                            creditLimit: '2000',
                          })
                          setIsBillingCustomerFormOpen(true)
                        } else {
                          setSelectedCustomerId(event.target.value)
                          setIsBillingCustomerFormOpen(false)
                          const customer = data.customers.find((entry) => String(entry.id) === event.target.value)
                          if (customer) {
                            setBillCustomerDetails((current) => ({
                              ...current,
                              name: customer.name,
                              phone: customer.phone,
                              email: '',
                            }))
                          }
                        }
                      }}
                      required
                    >
                      <option value="">{t.chooseCustomer}</option>
                      {data.customers.map((customer) => (
                        <option value={customer.id} key={customer.id}>
                          {language === 'te' ? customer.nameTe || customer.name : customer.name} · {formatMoney(Math.max(0, (customer.creditLimit ?? 2000) - customer.balance), locale)} {t.remainingCredit.toLowerCase()}
                        </option>
                      ))}
                      <option value={ADD_CUSTOMER_OPTION}>{t.addNewCustomer}</option>
                    </select>
                  </label>
                )}
                <button
                  className="os-button os-button--primary os-button--full"
                  type="button"
                  onClick={handleCheckout}
                  disabled={!cart.length || unavailableCartItems.length > 0 || invalidCartQuantities.length > 0 || shortageCartItems.length > 0 || cartDiscount > cartSubtotal || !isValidBillCustomerDetails(billCustomerDetails) || (paymentMethod === 'credit' && !selectedCustomerId)}
                >
                  {t.completeBill}
                  <Icon name="arrow" size={18} />
                </button>
              </div>
            </>
          )}
        </aside>
      </div>
      {isBillingCustomerFormOpen && (
        <form className="os-panel os-form-panel" onSubmit={handleCustomerSubmit}>
          <div className="os-panel-heading">
            <div><h2>{t.addNewCustomer}</h2><p>{t.creditDescription}</p></div>
            <button
              className="os-icon-button"
              type="button"
              onClick={() => setIsBillingCustomerFormOpen(false)}
              aria-label={t.cancel}
            >
              <Icon name="close" />
            </button>
          </div>
          <div className="os-form-grid">
            <label className="os-field">
              <span>{t.customerName}</span>
              <input
                value={customerForm.name}
                onChange={(event) => setCustomerForm({ ...customerForm, name: event.target.value })}
                required
                maxLength={80}
              />
            </label>
            <label className="os-field">
              <span>{t.customerNameTelugu}</span>
              <input
                value={customerForm.nameTe}
                onChange={(event) => setCustomerForm({ ...customerForm, nameTe: event.target.value })}
                maxLength={80}
              />
            </label>
            <label className="os-field">
              <span>{t.phoneNumber}</span>
              <input
                type="tel"
                value={customerForm.phone}
                onChange={(event) => setCustomerForm({ ...customerForm, phone: event.target.value })}
                required
                maxLength={20}
              />
            </label>
            <label className="os-field">
              <span>{t.creditLimit}</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={customerForm.creditLimit}
                onChange={(event) => setCustomerForm({ ...customerForm, creditLimit: event.target.value })}
              />
            </label>
          </div>
          <div className="os-form-actions">
            <button
              className="os-button os-button--secondary"
              type="button"
              onClick={() => setIsBillingCustomerFormOpen(false)}
            >
              {t.cancel}
            </button>
            <button className="os-button os-button--primary" type="submit">{t.addCustomer}</button>
          </div>
        </form>
      )}
      {receiptSale && (
        <section className="os-receipt" data-paper={receiptWidth} aria-label={`${t.receipt} ${receiptSale.id}`}>
          <h1>{t.store}</h1>
          <p>{t.shopAddress}</p>
          <p>Ph: {t.contactPhone} · {t.contactEmail}</p>
          <p>{receiptSale.billNumber || formatBillNumber(receiptSale.id)}</p>
          <p>{new Date(receiptSale.createdAt).toLocaleString(locale)}</p>
          <p>{recordSale(receiptSale).customerName}</p>
          {receiptSale.customerPhone && <p>{receiptSale.customerPhone}</p>}
          {receiptSale.customerEmail && <p>{receiptSale.customerEmail}</p>}
          <div className="os-receipt__items">
            <div className="os-receipt__items-heading">
              <strong>{t.product}</strong>
              <strong>{t.subtotal}</strong>
            </div>
            {receiptItems.map((item) => (
              <div className="os-receipt__item" key={item.id}>
                <div className="os-receipt__item-info">
                  <strong>{item.productName || productsById.get(item.productId)?.name || t.product}</strong>
                  <small>
                    {item.quantity} {item.quantityUnit || item.unit} × {formatMoney(item.unitPrice || 0, locale)} / {item.unit}
                  </small>
                </div>
                <strong className="os-receipt__item-total">
                  {formatMoney(getProductAmount(item, item.quantity, item.unitPrice || 0), locale)}
                </strong>
              </div>
            ))}
          </div>
          <div className="os-receipt__summary">
            <p><span>{t.subtotal}</span><strong>{formatMoney(receiptSubtotal, locale)}</strong></p>
            <p><span>{t.discount}</span><strong>-{formatMoney(receiptSale.discount || 0, locale)}</strong></p>
            {!!receiptSale.roundingAmount && (
              <p><span>{t.rounding}</span><strong>{receiptSale.roundingAmount > 0 ? '+' : ''}{formatMoney(receiptSale.roundingAmount, locale)}</strong></p>
            )}
            {Object.entries(receiptGst).map(([rate, amount]) => (
              <p key={rate}><span>{t.gstBreakup} {rate}%</span><strong>{formatMoney(amount, locale)}</strong></p>
            ))}
            <p className="os-receipt__total"><span>{t.sale}</span><strong>{formatMoney(receiptSale.total, locale)}</strong></p>
          </div>
          <p className="os-receipt__payment">
            {t.paymentMethod}: {receiptSale.paymentMethod === 'credit' ? t.udhaarOption : receiptSale.paymentMethod === 'upi' ? t.upi : t.cash}
          </p>
        </section>
      )}
    </>
  )

  const renderInventory = () => (
    <>
      {renderPageHeading(t.inventoryDescription)}
      {isBulkProductFormOpen && (
        <form className="os-panel os-bulk-products-form" onSubmit={handleBulkProductSubmit}>
          <div className="os-panel-heading">
            <div><h2>{t.addMultipleProducts}</h2><p>{t.bulkProductsDescription}</p></div>
            <button className="os-icon-button" type="button" onClick={() => setIsBulkProductFormOpen(false)} aria-label={t.cancel}>
              <Icon name="close" />
            </button>
          </div>
          <div className="os-table-wrap os-bulk-products-table-wrap">
            <table className="os-table os-bulk-products-table">
              <thead>
                <tr>
                  <th>{t.sku}</th><th>{t.productName}</th><th>{t.categoryName}</th><th>{t.unit}</th>
                  <th>{t.price}</th><th>{t.costPrice}</th><th>{t.mrp}</th><th>{t.openingStock}</th>
                  <th>{t.expiryDate}</th><th>{t.actions}</th>
                </tr>
              </thead>
              <tbody>
                {bulkProductRows.map((row, index) => (
                  <tr key={index}>
                    <td><input aria-label={`${t.sku} ${index + 1}`} maxLength={80} value={row.sku} onChange={(event) => updateBulkProductRow(index, 'sku', event.target.value)} /></td>
                    <td><input aria-label={`${t.productName} ${index + 1}`} maxLength={120} value={row.name} onChange={(event) => updateBulkProductRow(index, 'name', event.target.value)} /></td>
                    <td><input aria-label={`${t.categoryName} ${index + 1}`} list="os-inventory-categories" maxLength={80} value={row.category} onChange={(event) => updateBulkProductRow(index, 'category', event.target.value)} /></td>
                    <td><input aria-label={`${t.unit} ${index + 1}`} placeholder="e.g. 1 kg, 1 pack" maxLength={24} value={row.unit} onChange={(event) => updateBulkProductRow(index, 'unit', event.target.value)} /></td>
                    <td><input aria-label={`${t.price} ${index + 1}`} type="number" min="0" step="0.01" value={row.price} onChange={(event) => updateBulkProductRow(index, 'price', event.target.value)} /></td>
                    <td><input aria-label={`${t.costPrice} ${index + 1}`} type="number" min="0" step="0.01" value={row.costPrice} onChange={(event) => updateBulkProductRow(index, 'costPrice', event.target.value)} /></td>
                    <td><input aria-label={`${t.mrp} ${index + 1}`} type="number" min="0" step="0.01" value={row.mrp} onChange={(event) => updateBulkProductRow(index, 'mrp', event.target.value)} /></td>
                    <td><input aria-label={`${t.openingStock} ${index + 1}`} type="number" min="0" step={getCatalogProductRules(row).isLoose ? '0.001' : '1'} value={row.stock} onChange={(event) => updateBulkProductRow(index, 'stock', event.target.value)} /></td>
                    <td><input aria-label={`${t.expiryDate} ${index + 1}`} type="date" value={row.expiryDate} onChange={(event) => updateBulkProductRow(index, 'expiryDate', event.target.value)} /></td>
                    <td>
                      <button className="os-icon-button" type="button" onClick={() => setBulkProductRows((rows) => rows.filter((_, rowIndex) => rowIndex !== index))} aria-label={`${t.removeRow} ${index + 1}`}>
                        <Icon name="close" size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <datalist id="os-inventory-categories">
            {categoryNames.map((category) => <option value={category} key={category} />)}
          </datalist>
          <div className="os-form-actions">
            <button className="os-button os-button--secondary" type="button" onClick={() => setBulkProductRows((rows) => [...rows, createEmptyBulkProductRow()])}>
              <Icon name="plus" size={16} />{t.addRow}
            </button>
            <button className="os-button os-button--secondary" type="button" onClick={() => setIsBulkProductFormOpen(false)}>{t.cancel}</button>
            <button className="os-button os-button--primary" type="submit">{t.saveProducts}</button>
          </div>
        </form>
      )}
      {isProductFormOpen && (
        <form className="os-panel os-form-panel" onSubmit={handleProductSubmit}>
          <div className="os-panel-heading">
            <div><h2>{editingProductId ? t.edit : t.newProduct}</h2><p>{t.localData}</p></div>
            <button className="os-icon-button" type="button" onClick={() => setIsProductFormOpen(false)} aria-label={t.cancel}>
              <Icon name="close" />
            </button>
          </div>
          <div className="os-form-grid">
            <label className="os-field">
              <span>{t.sku}</span>
              <input value={productForm.sku} onChange={(event) => setProductForm({ ...productForm, sku: event.target.value })} maxLength={80} />
            </label>
            <label className="os-field os-field--wide">
              <span>{t.productName}</span>
              <input value={productForm.name} onChange={(event) => setProductForm({ ...productForm, name: event.target.value })} required maxLength={120} />
            </label>
            <label className="os-field">
              <span>{t.teluguName}</span>
              <input value={productForm.nameTe} onChange={(event) => setProductForm({ ...productForm, nameTe: event.target.value })} maxLength={120} />
            </label>
            <label className="os-field">
              <span>{t.categoryName}</span>
              <input
                value={productForm.category}
                onChange={(event) => {
                  const category = event.target.value
                  const rules = getCatalogProductRules({ ...productForm, category })
                  setProductForm((current) => ({
                    ...current,
                    category,
                    quantityUnit: rules.quantityUnit,
                    priceUnitSize: String(rules.priceUnitSize),
                    isLoose: rules.isLoose,
                    dailyPrice: rules.dailyPrice,
                    requiresExpiry: rules.requiresExpiry,
                    reorderLevel: String(rules.reorderLevel),
                    gstPercent: String(rules.gstPercent),
                  }))
                }}
                maxLength={80}
              />
            </label>
            <label className="os-field">
              <span>{t.unit}</span>
              <input value={productForm.unit} onChange={(event) => setProductForm({ ...productForm, unit: event.target.value })} placeholder="e.g. 1 kg, 500 g, 1 pack" maxLength={24} required />
            </label>
            <label className="os-field">
              <span>{t.quantityUnit}</span>
              <select value={productForm.quantityUnit} onChange={(event) => setProductForm({ ...productForm, quantityUnit: event.target.value })}>
                {['kg', 'g', 'L', 'ml', 'pc', 'pack', 'dozen', 'bunch', 'strip', 'roll'].map((unit) => <option value={unit} key={unit}>{unit}</option>)}
              </select>
            </label>
            <label className="os-field">
              <span>{t.priceUnitSize}</span>
              <input type="number" min="0.001" step="0.001" value={productForm.priceUnitSize} onChange={(event) => setProductForm({ ...productForm, priceUnitSize: event.target.value })} required />
            </label>
            <label className="os-field os-checkbox-field">
              <input type="checkbox" checked={productForm.isLoose} onChange={(event) => setProductForm({ ...productForm, isLoose: event.target.checked })} />
              <span>{t.looseItem}</span>
            </label>
            <label className="os-field os-checkbox-field">
              <input type="checkbox" checked={productForm.dailyPrice} onChange={(event) => setProductForm({ ...productForm, dailyPrice: event.target.checked })} />
              <span>{t.dailyPrice}</span>
            </label>
            <label className="os-field os-checkbox-field">
              <input type="checkbox" checked={productForm.requiresExpiry} onChange={(event) => setProductForm({ ...productForm, requiresExpiry: event.target.checked })} />
              <span>{t.expiryRequired}</span>
            </label>
            <label className="os-field">
              <span>{t.price} (₹)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={productForm.price}
                onChange={(event) => setProductForm((current) => ({
                  ...current,
                  price: event.target.value,
                  costPrice: editingProductId ? current.costPrice : event.target.value === '' ? '' : (Number(event.target.value) * 0.9).toFixed(2),
                  mrp: current.mrp === '' || Number(current.mrp) === Number(current.price) ? event.target.value : current.mrp,
                }))}
                required
              />
            </label>
            <label className="os-field">
              <span>{t.costPrice} (₹)</span>
              <input type="number" min="0" step="0.01" value={productForm.costPrice} onChange={(event) => setProductForm({ ...productForm, costPrice: event.target.value })} required />
            </label>
            <label className="os-field">
              <span>{t.mrp} (₹)</span>
              <input type="number" min="0" step="0.01" value={productForm.mrp} onChange={(event) => setProductForm({ ...productForm, mrp: event.target.value })} required />
            </label>
            <label className="os-field">
              <span>{t.gstPercent}</span>
              <select value={productForm.gstPercent} onChange={(event) => setProductForm({ ...productForm, gstPercent: event.target.value })}>
                {[0, 5, 12, 18].map((rate) => <option value={rate} key={rate}>{rate}%</option>)}
              </select>
            </label>
            <label className="os-field">
              <span>{t.openingStock}</span>
              <input type="number" min="0" step={productForm.isLoose ? '0.001' : '1'} value={productForm.stock} onChange={(event) => setProductForm({ ...productForm, stock: event.target.value })} required />
            </label>
            <label className="os-field">
              <span>{t.reorderAt}</span>
              <input type="number" min="0" step={productForm.isLoose ? '0.001' : '1'} value={productForm.reorderLevel} onChange={(event) => setProductForm({ ...productForm, reorderLevel: event.target.value })} required />
            </label>
            <label className="os-field">
              <span>{t.expiryDate}</span>
              <input type="date" value={productForm.expiryDate} onChange={(event) => setProductForm({ ...productForm, expiryDate: event.target.value })} required={productForm.requiresExpiry} />
            </label>
            <label className="os-field">
              <span>{t.suppliers}</span>
              <select value={productForm.supplierId} onChange={(event) => setProductForm({ ...productForm, supplierId: event.target.value })}>
                <option value="">—</option>
                {data.suppliers.map((supplier) => <option value={supplier.id} key={supplier.id}>{supplier.name}</option>)}
              </select>
            </label>
          </div>
          <div className="os-form-actions">
            <button className="os-button os-button--secondary" type="button" onClick={() => setIsProductFormOpen(false)}>{t.cancel}</button>
            <button className="os-button os-button--primary" type="submit">{t.saveProduct}</button>
          </div>
        </form>
      )}
      {isRestockFormOpen && (
        <form className="os-panel os-form-panel os-restock-panel" onSubmit={handleBulkRestock}>
          <div className="os-panel-heading">
            <div>
              <h2>{t.quickRestock}</h2>
              <p>{t.vendorStockUpdated.replace('{count}', String(lowStockProducts.length))}</p>
            </div>
            <button className="os-icon-button" type="button" onClick={() => setIsRestockFormOpen(false)} aria-label={t.cancel}>
              <Icon name="close" />
            </button>
          </div>
          <div className="os-form-grid">
            <label className="os-field">
              <span>{t.restockScope}</span>
              <select
                value={restockForm.scope}
                onChange={(event) => setRestockForm((current) => ({ ...current, scope: event.target.value }))}
              >
                <option value="low">{t.allLowStock} ({lowStockProducts.length})</option>
                <option value="all">{t.allActiveProducts} ({data.products.filter((p) => p.active !== false).length})</option>
                {inventoryProducts.length !== data.products.length && (
                  <option value="filtered">{t.filteredProducts} ({inventoryProducts.length})</option>
                )}
              </select>
            </label>
            <label className="os-field">
              <span>{t.suppliers}</span>
              <select
                value={restockForm.supplierId}
                onChange={(event) => setRestockForm((current) => ({ ...current, supplierId: event.target.value }))}
              >
                <option value="">{t.generalVendor}</option>
                {data.suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name} {supplier.phone ? `(${supplier.phone})` : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="os-field">
              <span>{t.restockQtyPerItem}</span>
              <select
                value={restockForm.quantityMode}
                onChange={(event) => setRestockForm((current) => ({ ...current, quantityMode: event.target.value }))}
              >
                <option value="reorderLevel">{t.restockToReorder}</option>
                <option value="fixed">{t.addFixedQty}</option>
              </select>
            </label>
            {restockForm.quantityMode === 'fixed' && (
              <label className="os-field">
                <span>{t.addFixedQty}</span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={restockForm.fixedQuantity}
                  onChange={(event) => setRestockForm((current) => ({ ...current, fixedQuantity: event.target.value }))}
                  required
                />
              </label>
            )}
          </div>
          <div className="os-form-actions">
            <button className="os-button os-button--secondary" type="button" onClick={() => setIsRestockFormOpen(false)}>
              {t.cancel}
            </button>
            <button className="os-button os-button--primary" type="submit">
              {t.restockAllLow}
            </button>
          </div>
        </form>
      )}
      <section className="os-panel os-inventory-panel os-inventory-tools">
        <div className="os-section-toolbar os-inventory-toolbar">
          <label className="os-search os-search--inline">
            <Icon name="search" size={18} />
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t.searchProducts} aria-label={t.searchProducts} />
          </label>
          <label className="os-field os-compact-field"><span>{t.filterCategory}</span>
            <select value={inventoryCategory} onChange={(event) => setInventoryCategory(event.target.value)}>
              <option value="">{t.allCategories}</option>
              {categoryNames.map((category) => <option value={category} key={category}>{category}</option>)}
            </select>
          </label>
          <label className="os-field os-compact-field"><span>{t.status}</span>
            <select value={inventoryFilter} onChange={(event) => setInventoryFilter(event.target.value)}>
              <option value="all">{t.allItems}</option>
              <option value="low">{t.lowStockFilter}</option>
              <option value="expiring">{t.expiryAlerts}</option>
              <option value="daily-price">{t.priceNeedsUpdate}</option>
              <option value="archived">{t.archived}</option>
            </select>
          </label>
          <label className="os-field os-compact-field"><span>{t.sortBy}</span>
            <select value={inventorySort} onChange={(event) => setInventorySort(event.target.value)}>
              <option value="name">{t.sortName}</option>
              <option value="price">{t.sortPrice}</option>
              <option value="stock">{t.sortStock}</option>
              <option value="expiry">{t.sortExpiry}</option>
            </select>
          </label>
          <span className="os-count">{inventoryProducts.length} / {data.products.length}</span>
        </div>
        <div className="os-inventory-actions">
          <button className="os-button os-button--primary" type="button" onClick={openRestockForm}>
            {t.quickRestock} ({lowStockProducts.length})
          </button>
          <button className="os-button os-button--secondary" type="button" onClick={openBulkProductForm}>{t.addMultipleProducts}</button>
          {hasMissingCatalogItems && <button className="os-button os-button--secondary" type="button" onClick={handleImportCatalog}>{t.loadCatalog} ({kiranaCatalog.length})</button>}
          <label className="os-button os-button--secondary os-file-button">
            {t.importProducts}
            <input type="file" accept=".csv,text/csv" onChange={handleImportProducts} aria-label={t.importProducts} />
          </label>
          <button className="os-button os-button--secondary" type="button" onClick={handleExportProducts}>{t.exportProducts}</button>
          <button className="os-button os-button--secondary" type="button" onClick={handleExportReorder}>{t.exportReorder} ({lowStockProducts.length})</button>
          <label className="os-field os-compact-field"><span>{t.adjustmentReason}</span>
            <select value={adjustmentReason} onChange={(event) => setAdjustmentReason(event.target.value)}>
              <option value="Correction">{t.correction}</option>
              <option value="Damage">{t.damage}</option>
              <option value="Expired">{t.expiredReason}</option>
              <option value="Spillage">{t.spillage}</option>
            </select>
          </label>
        </div>
      </section>
      <form className="os-panel os-bulk-price-form" onSubmit={handleBulkPriceUpdate}>
        <div><h2>{t.bulkPrices}</h2><p>{t.categoryName} · {data.products.length} {t.trackedItems}</p></div>
        <label className="os-field"><span>{t.filterCategory}</span>
          <select value={bulkPriceForm.category} onChange={(event) => setBulkPriceForm({ ...bulkPriceForm, category: event.target.value })} required>
            <option value="">{t.allCategories}</option>
            {categoryNames.map((category) => <option value={category} key={category}>{category}</option>)}
          </select>
        </label>
        <label className="os-field"><span>{t.percentChange}</span>
          <input type="number" step="0.01" min="-99.99" max="1000" value={bulkPriceForm.percent} onChange={(event) => setBulkPriceForm({ ...bulkPriceForm, percent: event.target.value })} required placeholder="e.g. 5 or -10" />
        </label>
        <button className="os-button os-button--secondary" type="submit">{t.apply}</button>
      </form>
      {(expiringProducts.length > 0 || expiredProducts.length > 0 || missingExpiryProducts.length > 0 || agedProduceProducts.length > 0 || priceUpdateProducts.length > 0) && (
        <section className="os-expiry-alert" aria-label={t.expiryAlerts}>
          <strong>{t.expiryAlerts}</strong>
          <span>{expiredProducts.length} {t.expired}</span>
          <span>{expiringProducts.length} {t.expiring}</span>
          {!!missingExpiryProducts.length && <span>{missingExpiryProducts.length} {t.expiryRequired}</span>}
          {!!agedProduceProducts.length && <span>{agedProduceProducts.length} {t.agedProduce}</span>}
          {!!priceUpdateProducts.length && <span>{priceUpdateProducts.length} {t.priceNeedsUpdate}</span>}
          <button className="os-inline-link" type="button" onClick={() => setInventoryFilter('expiring')}>{t.expiryAlerts}</button>
        </section>
      )}
      <section className="os-panel os-inventory-panel">
        <div className="os-table-wrap">
          <table className="os-table os-inventory-table">
            <thead>
              <tr><th>{t.sku}</th><th>{t.product}</th><th>{t.category}</th><th>{t.price}</th><th>{t.costPrice}</th><th>{t.gstPercent}</th><th>{t.stock}</th><th>{t.expiryDate}</th><th>{t.stockUpdated}</th><th>{t.status}</th><th>{t.actions}</th></tr>
            </thead>
            <tbody>
              {inventoryProducts.slice((inventoryPage - 1) * 10, inventoryPage * 10).map((product) => {
                const isOutOfStock = product.stock <= 0
                const isLow = !isOutOfStock && product.stock <= product.reorderLevel
                const isExpired = product.expiryDate && product.expiryDate < todayKey
                const isExpiring = product.expiryDate && product.expiryDate <= expiryCutoffKey(product.expiryAlertDays || 30)
                const needsPriceUpdate = product.dailyPrice && (!product.priceUpdatedAt || product.priceUpdatedAt < todayPriceCutoff)
                const isAgedProduce = ['Vegetables', 'Fruits'].includes(product.category) && product.receivedDate && product.receivedDate <= staleProduceDate
                return (
                  <tr key={product.id} className={isOutOfStock ? 'os-row-out-of-stock' : ''}>
                    <td>{product.sku}</td>
                    <td><span className="os-table-product"><span className="os-product-avatar">{product.name.slice(0, 1)}</span><strong>{displayProductName(product, language)}</strong></span></td>
                    <td>{product.category}</td>
                    <td className="os-table__amount">
                      {formatMoney(product.price, locale)} <small>/{product.unit}</small>
                      {product.dailyPrice && (
                        <small className={needsPriceUpdate ? 'os-warning-text' : 'os-success-text'}>
                          {needsPriceUpdate ? t.priceNeedsUpdate : t.priceUpdatedToday}
                        </small>
                      )}
                    </td>
                    <td>{formatMoney(product.costPrice, locale)}</td>
                    <td>{product.gstPercent || 0}%</td>
                    <td className="os-stock-cell">
                      <div className="os-inline-stock-editor">
                        <input
                          type="number"
                          min="0"
                          step={product.isLoose ? "0.001" : "1"}
                          className="os-stock-quick-input"
                          value={stockDrafts[product.id] ?? product.stock}
                          onChange={(event) => setStockDrafts((prev) => ({ ...prev, [product.id]: event.target.value }))}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              event.preventDefault()
                              handleSaveManualStock(product, stockDrafts[product.id])
                            }
                          }}
                          onBlur={() => {
                            if (stockDrafts[product.id] !== undefined && stockDrafts[product.id] !== '' && Number(stockDrafts[product.id]) !== product.stock) {
                              handleSaveManualStock(product, stockDrafts[product.id])
                            }
                          }}
                          title="Type any stock number, then press Enter or click away"
                          aria-label={`Stock for ${product.name}`}
                        />
                        <span className="os-stock-unit">{product.quantityUnit || product.unit}</span>
                        {stockDrafts[product.id] !== undefined && stockDrafts[product.id] !== '' && Number(stockDrafts[product.id]) !== product.stock && (
                          <button
                            type="button"
                            className="os-stock-save-btn"
                            onClick={() => handleSaveManualStock(product, stockDrafts[product.id])}
                            title="Save stock"
                            aria-label={`Save stock for ${product.name}`}
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          </button>
                        )}
                      </div>
                    </td>
                    <td>{product.expiryDate || '—'}</td>
                    <td>{formatDate(product.stockUpdatedAt, locale) || t.notRecorded}</td>
                    <td>
                      <span className={`os-stock-pill ${isOutOfStock ? 'is-out-of-stock' : (isLow || isExpiring || needsPriceUpdate || isAgedProduce || !product.active || (product.requiresExpiry && !product.expiryDate)) ? 'is-low' : ''}`}>
                        {!product.active ? t.archived : isOutOfStock ? t.outOfStock : isLow ? t.restockNeeded : (product.requiresExpiry && !product.expiryDate) ? t.expiryRequired : isExpired ? t.expired : isExpiring ? t.expiring : isAgedProduce ? t.agedProduce : needsPriceUpdate ? t.priceNeedsUpdate : t.healthy}
                      </span>
                    </td>
                    <td>
                      <div className="os-stock-actions">
                        <button
                          type="button"
                          onClick={() => {
                            const step = Number(stockStepInputs[product.id] || 1)
                            if (step > 0) {
                              if (product.stock - step < 0) {
                                setActionError(`${product.name}: ${t.stockCannotBeNegative}`)
                                return
                              }
                              runAction(() => adjustProductStock(product.id, -step, adjustmentReason))
                            }
                          }}
                          aria-label={`Remove ${stockStepInputs[product.id] || 1} from ${product.name}`}
                          disabled={product.stock === 0}
                        >−</button>
                        <input
                          type="number"
                          min={product.isLoose ? "0.001" : "1"}
                          step={product.isLoose ? "0.001" : "1"}
                          className="os-stock-step-input"
                          placeholder="1"
                          value={stockStepInputs[product.id] ?? ''}
                          onChange={(event) => setStockStepInputs((prev) => ({ ...prev, [product.id]: event.target.value }))}
                          title="Amount to add or remove"
                          aria-label={`Step amount for ${product.name}`}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const step = Number(stockStepInputs[product.id] || 1)
                            if (step > 0) {
                              runAction(() => adjustProductStock(product.id, step, adjustmentReason))
                            }
                          }}
                          aria-label={`Add ${stockStepInputs[product.id] || 1} to ${product.name}`}
                        >+</button>
                        <button type="button" onClick={() => handleEditProduct(product)} aria-label={`${t.edit} ${product.name}`}>{t.edit}</button>
                        <button type="button" onClick={() => handleDeleteProduct(product)} aria-label={`${t.delete} ${product.name}`}>{t.delete}</button>
                        <button type="button" onClick={() => handleArchiveProduct(product)} aria-label={`${product.active ? t.archive : t.unarchive} ${product.name}`}>{product.active ? t.archive : t.unarchive}</button>
                        {product.dailyPrice && needsPriceUpdate && (
                          <button type="button" onClick={() => handleDailyPriceCheck(product)}>{t.markPriceChecked}</button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!inventoryProducts.length && <div className="os-empty-state"><p>{t.noProducts}</p></div>}
        </div>
        <Pagination
          currentPage={inventoryPage}
          totalItems={inventoryProducts.length}
          pageSize={10}
          onPageChange={setInventoryPage}
          labels={{
            prev: t.previous,
            next: t.next,
            of: t.of,
            page: t.page,
            showing: t.showing,
          }}
        />
      </section>
    </>
  )

  const renderPurchases = () => (
    <>
      {renderPageHeading(t.purchaseEntry)}
      <section className="os-panel os-purchase-panel">
        <div className="os-panel-heading">
          <div><h2>{t.purchaseEntry}</h2><p>{t.purchaseSaved}</p></div>
          <button className="os-button os-button--secondary" type="button" onClick={() => setIsSupplierFormOpen((open) => !open)}>
            <Icon name="plus" size={17} />{t.addSupplier}
          </button>
        </div>
        <form className="os-purchase-entry" onSubmit={handlePurchaseSubmit}>
          <label className="os-field">
            <span>{t.chooseSupplier}</span>
            <select value={purchaseForm.supplierId} onChange={(event) => setPurchaseForm({ ...purchaseForm, supplierId: event.target.value })} required>
              <option value="">{t.chooseSupplier}</option>
              {data.suppliers.map((supplier) => <option value={supplier.id} key={supplier.id}>{supplier.name}</option>)}
            </select>
          </label>
          <label className="os-field">
            <span>{t.purchaseProduct}</span>
            <select
              value={purchaseForm.productId}
              onChange={(event) => {
                const product = productsById.get(Number(event.target.value))
                setPurchaseForm({
                  ...purchaseForm,
                  productId: event.target.value,
                  unitCost: product ? String(product.costPrice) : '',
                })
              }}
              required
            >
              <option value="">{t.purchaseProduct}</option>
              {data.products.filter((product) => product.active).map((product) => <option value={product.id} key={product.id}>{product.name} · {product.sku}</option>)}
            </select>
          </label>
          <label className="os-field">
            <span>{t.purchaseQuantity}</span>
            <input
              type="number"
              min={productsById.get(Number(purchaseForm.productId))?.isLoose ? '0.001' : '1'}
              step={productsById.get(Number(purchaseForm.productId))?.isLoose ? '0.001' : '1'}
              value={purchaseForm.quantity}
              onChange={(event) => setPurchaseForm({ ...purchaseForm, quantity: event.target.value })}
              required
            />
          </label>
          <label className="os-field">
            <span>{t.purchaseCost}</span>
            <input type="number" min="0" step="0.01" value={purchaseForm.unitCost} onChange={(event) => setPurchaseForm({ ...purchaseForm, unitCost: event.target.value })} required />
          </label>
          <button className="os-button os-button--secondary" type="button" onClick={handlePurchaseLineAdd}>{t.addLine}</button>
          {purchaseCart.length > 0 && (
            <div className="os-purchase-cart">
              <div className="os-table-wrap">
                <table className="os-table">
                  <thead><tr><th>{t.product}</th><th>{t.quantity}</th><th>{t.purchaseCost}</th><th>{t.subtotal}</th><th>{t.actions}</th></tr></thead>
                  <tbody>
                    {purchaseCart.map((item) => (
                      <tr key={item.productId}>
                        <td>{item.name} · {item.quantityUnit || item.unit}</td>
                        <td>{item.quantity}</td>
                        <td>{formatMoney(item.unitCost, locale)}</td>
                        <td>{formatMoney(getProductAmount(productsById.get(item.productId) || { priceUnitSize: item.priceUnitSize || 1 }, item.quantity, item.unitCost), locale)}</td>
                        <td><button className="os-inline-link" type="button" onClick={() => setPurchaseCart((current) => current.filter((entry) => entry.productId !== item.productId))}>{t.removeLine}</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="os-purchase-total"><span>{t.purchaseTotal}</span><strong>{formatMoney(purchaseTotal, locale)}</strong></div>
              <button className="os-button os-button--primary" type="submit" disabled={!purchaseForm.supplierId}>{t.savePurchase}</button>
            </div>
          )}
        </form>
        {isSupplierFormOpen && (
          <form className="os-inline-form os-supplier-form" onSubmit={handleSupplierSubmit}>
            <label className="os-field"><span>{t.supplierName}</span><input value={supplierForm.name} onChange={(event) => setSupplierForm({ ...supplierForm, name: event.target.value })} required maxLength={120} /></label>
            <label className="os-field"><span>{t.supplierPhone}</span><input type="tel" value={supplierForm.phone} onChange={(event) => setSupplierForm({ ...supplierForm, phone: event.target.value })} maxLength={32} /></label>
            <label className="os-field"><span>{t.supplierAddress}</span><input value={supplierForm.address} onChange={(event) => setSupplierForm({ ...supplierForm, address: event.target.value })} maxLength={240} /></label>
            <button className="os-button os-button--primary" type="submit">{t.addSupplier}</button>
          </form>
        )}
      </section>

      <section className="os-panel os-purchase-history">
        <div className="os-panel-heading"><div><h2>{t.purchaseHistory}</h2><p>{data.purchases.length} {t.purchases.toLowerCase()}</p></div></div>
        {data.purchases.length ? (
          <>
            <div className="os-table-wrap">
              <table className="os-table">
                <thead><tr><th>{t.receipt}</th><th>{t.supplierName}</th><th>{t.purchaseProduct}</th><th>{t.purchaseTotal}</th><th>{t.stockUpdated}</th></tr></thead>
                <tbody>
                  {data.purchases.slice((purchasesPage - 1) * 10, purchasesPage * 10).map((purchase) => {
                    const lines = data.purchaseItems.filter((item) => item.purchaseId === purchase.id)
                    return (
                      <tr key={purchase.id}>
                        <td>#{purchase.id}</td>
                        <td>{suppliersById.get(purchase.supplierId)?.name || '—'}</td>
                        <td>{lines.length} {t.purchaseProduct.toLowerCase()}</td>
                        <td className="os-table__amount">{formatMoney(purchase.total, locale)}</td>
                        <td>{formatDate(purchase.createdAt, locale)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <Pagination
              currentPage={purchasesPage}
              totalItems={data.purchases.length}
              pageSize={10}
              onPageChange={setPurchasesPage}
              labels={{
                prev: t.previous,
                next: t.next,
                of: t.of,
                page: t.page,
                showing: t.showing,
              }}
            />
          </>
        ) : <div className="os-empty-state"><p>{t.noPurchases}</p></div>}
      </section>
    </>
  )

  const renderCredit = () => (
    <>
      {renderPageHeading(t.creditDescription)}
      <section className="os-credit-summary">
        <div className="os-credit-summary__icon"><Icon name="wallet" size={24} /></div>
        <div><p>{t.outstandingBalance}</p><strong>{formatMoney(creditOutstanding, locale)}</strong></div>
        <span>{data.customers.filter((customer) => customer.balance > 0).length} {t.customers.toLowerCase()}</span>
      </section>
      <div className="os-panel os-credit-panel">
        <div className="os-panel-heading">
          <div><h2>{t.customers}</h2><p>{t.creditDescription}</p></div>
          <button className="os-button os-button--secondary" type="button" onClick={() => setIsCustomerFormOpen((isOpen) => !isOpen)}>
            <Icon name="plus" size={17} />{t.addCustomer}
          </button>
        </div>
        {isCustomerFormOpen && (
          <form className="os-inline-form" onSubmit={handleCustomerSubmit}>
            <label className="os-field"><span>{t.customerName}</span><input value={customerForm.name} onChange={(event) => setCustomerForm({ ...customerForm, name: event.target.value })} required maxLength={80} /></label>
            <label className="os-field"><span>{t.customerNameTelugu}</span><input value={customerForm.nameTe} onChange={(event) => setCustomerForm({ ...customerForm, nameTe: event.target.value })} maxLength={80} /></label>
            <label className="os-field"><span>{t.phoneNumber}</span><input type="tel" value={customerForm.phone} onChange={(event) => setCustomerForm({ ...customerForm, phone: event.target.value })} required maxLength={20} /></label>
            <label className="os-field"><span>{t.creditLimit}</span><input type="number" min="0" step="0.01" value={customerForm.creditLimit} onChange={(event) => setCustomerForm({ ...customerForm, creditLimit: event.target.value })} /></label>
            <button className="os-button os-button--primary" type="submit">{t.addCustomer}</button>
          </form>
        )}
        <div className="os-customer-list">
          {data.customers.slice((customersPage - 1) * 10, customersPage * 10).map((customer) => (
            <article className="os-customer-row" key={customer.id}>
              <span className="os-customer-avatar">{customer.name.slice(0, 1)}</span>
              <div className="os-customer-row__person">
                <strong>{language === 'te' ? customer.nameTe || customer.name : customer.name}</strong>
                <small>{customer.phone}</small>
              </div>
              <div className="os-customer-row__balance">
                <strong className={customer.balance > 0 ? 'has-balance' : ''}>{formatMoney(customer.balance, locale)}</strong>
                <small>{customer.balance > 0 ? t.outstandingBalance : t.noCredit} · {t.creditLimit}: {formatMoney(customer.creditLimit ?? 2000, locale)}</small>
              </div>
              <button className="os-inline-link" type="button" onClick={() => handleCreditLimitUpdate(customer)}>{t.creditLimit}</button>
              {customer.balance > 0 && (
                <form
                  className="os-collect-form"
                  onSubmit={(event) => {
                    event.preventDefault()
                    handlePayment(customer.id)
                  }}
                >
                  <label className="sr-only" htmlFor={`payment-${customer.id}`}>{t.amountReceived}</label>
                  <input
                    id={`payment-${customer.id}`}
                    type="number"
                    min="1"
                    max={customer.balance}
                    step="0.01"
                    value={paymentInputs[customer.id] || ''}
                    onChange={(event) => setPaymentInputs({ ...paymentInputs, [customer.id]: event.target.value })}
                    placeholder="₹"
                    required
                  />
                  <button className="os-button os-button--secondary" type="submit">{t.collectPayment}</button>
                </form>
              )}
            </article>
          ))}
          {!data.customers.length && <div className="os-empty-state"><p>{t.noCustomers}</p></div>}
        </div>
        <Pagination
          currentPage={customersPage}
          totalItems={data.customers.length}
          pageSize={10}
          onPageChange={setCustomersPage}
          labels={{
            prev: t.previous,
            next: t.next,
            of: t.of,
            page: t.page,
            showing: t.showing,
          }}
        />
      </div>
    </>
  )

  const renderReports = () => (
    <>
      {renderPageHeading(t.reportsDescription)}
      <div className="os-report-actions">
        <button className="os-button os-button--secondary" type="button" onClick={handleExportSales}>{t.exportCsv}</button>
        <button className="os-button os-button--secondary" type="button" onClick={handleExportProducts}>{t.exportProducts}</button>
        <button className="os-button os-button--secondary" type="button" onClick={handleExportReorder}>{t.exportReorder}</button>
        <button className="os-button os-button--secondary" type="button" onClick={handleExportPurchases}>{t.exportPurchases}</button>
        <button className="os-button os-button--secondary" type="button" onClick={handleExportStockAdjustments}>{t.exportStockAdjustments}</button>
        <button className="os-button os-button--secondary" type="button" onClick={handleExportPriceHistory}>{t.exportPriceHistory}</button>
        <button className="os-button os-button--secondary" type="button" onClick={handleExportCreditLedger}>{t.exportCreditLedger}</button>
      </div>
      <section className="os-metric-grid os-report-metrics">
        <article className="os-metric-card">
          <div className="os-metric-card__top"><span className="os-metric-icon"><Icon name="receipt" /></span><span className="os-metric-note">{t.todayLabel}</span></div>
          <p>{t.dailySales}</p>
          <strong>{formatMoney(todaysSales, locale)}</strong>
          <small>{todaysSalesRows.length} {t.billsToday}</small>
        </article>
        <article className="os-metric-card">
          <div className="os-metric-card__top"><span className="os-metric-icon"><Icon name="chart" /></span><span className="os-metric-note">{t.monthlySales}</span></div>
          <p>{t.monthSales}</p>
          <strong>{formatMoney(monthSales, locale)}</strong>
          <small>{monthSalesRows.length} {t.sale.toLowerCase()}</small>
        </article>
        <article className="os-metric-card">
          <div className="os-metric-card__top"><span className="os-metric-icon os-metric-icon--gold"><Icon name="sparkle" /></span><span className="os-metric-note">{t.monthSales}</span></div>
          <p>{t.profit}</p>
          <strong>{formatMoney(estimatedProfit, locale)}</strong>
          <small>{t.grossMargin}</small>
        </article>
        <article className="os-metric-card">
          <div className="os-metric-card__top"><span className="os-metric-icon os-metric-icon--blue"><Icon name="box" /></span><span className="os-metric-note">{t.costPrice}</span></div>
          <p>{t.stockValue}</p>
          <strong>{formatMoney(stockValue, locale)}</strong>
          <small>{data.products.length} {t.trackedItems}</small>
        </article>
      </section>
      <section className="os-report-grid">
        <article className="os-panel">
          <div className="os-panel-heading"><div><h2>{t.topTen}</h2><p>{t.unitsSold}</p></div></div>
          {topProducts.length ? (
            <ol className="os-ranked-list">
              {topProducts.slice(0, 10).map(({ product, quantity }, index) => (
                <li key={product.id}>
                  <span className="os-ranked-list__rank">{String(index + 1).padStart(2, '0')}</span>
                  <span className="os-product-avatar">{product.name.slice(0, 1)}</span>
                  <strong>{displayProductName(product, language)}</strong>
                  <span className="os-ranked-list__value">{quantity} {t.unitsSold}</span>
                </li>
              ))}
            </ol>
          ) : <div className="os-empty-state"><p>{t.noSalesYet}</p></div>}
        </article>
        <article className="os-panel">
          <div className="os-panel-heading"><div><h2>{t.slowMoving}</h2><p>{t.healthyStock}</p></div></div>
          {slowMovingProducts.length ? (
            <ul className="os-stock-list os-stock-list--reports">
              {slowMovingProducts.slice(0, 5).map((product) => (
                <li key={product.id}>
                  <span className="os-product-avatar">{product.name.slice(0, 1)}</span>
                  <span className="os-stock-list__name"><strong>{displayProductName(product, language)}</strong><small>{product.category}</small></span>
                  <span className="os-stock-list__count">{product.stock} {t.inStock}</span>
                </li>
              ))}
            </ul>
          ) : <div className="os-empty-state"><p>{t.noSlowItems}</p></div>}
        </article>
      </section>
      <section className="os-report-grid">
        <article className="os-panel">
          <div className="os-panel-heading"><div><h2>{t.dailySales}</h2><p>{t.last7Days}</p></div></div>
          <div className="os-table-wrap">
            <table className="os-table">
              <thead><tr><th>{t.today}</th><th>{t.receipt}</th><th>{t.subtotal}</th></tr></thead>
              <tbody>
                {[...lastSevenDays].reverse().map((day) => {
                  const start = day.date.getTime()
                  const end = start + 24 * 60 * 60 * 1000
                  const count = completedSales.filter((sale) => sale.createdAt >= start && sale.createdAt < end).length
                  return <tr key={day.date.toISOString()}><td>{day.date.toLocaleDateString(locale)}</td><td>{count}</td><td>{formatMoney(day.total, locale)}</td></tr>
                })}
              </tbody>
            </table>
          </div>
        </article>
        <article className="os-panel">
          <div className="os-panel-heading"><div><h2>{t.categorySales}</h2><p>{t.salesReport}</p></div></div>
          {categorySales.length ? (
            <ul className="os-category-sales">
              {categorySales.slice(0, 10).map((item) => (
                <li key={item.category}>
                  <span>{item.category}</span>
                  <span className="os-category-sales__track"><i style={{ width: `${(item.total / categorySalesMax) * 100}%` }} /></span>
                  <strong>{formatMoney(item.total, locale)}</strong>
                </li>
              ))}
            </ul>
          ) : <div className="os-empty-state"><p>{t.noSalesYet}</p></div>}
        </article>
      </section>
      <section className="os-panel">
        <div className="os-panel-heading">
          <div><h2>{t.recentSales}</h2><p>{t.returnBill} · completed bills are retained</p></div>
        </div>
        <div className="os-table-wrap">
          <table className="os-table">
            <thead>
              <tr><th>{t.receipt}</th><th>{t.today}</th><th>{t.customer}</th><th>{t.subtotal}</th><th>{t.status}</th><th>{t.actions}</th></tr>
            </thead>
            <tbody>
              {data.sales.slice((reportsPage - 1) * 10, reportsPage * 10).map((sale) => (
                <tr key={sale.id}>
                  <td>{sale.billNumber || formatBillNumber(sale.id)}</td>
                  <td>{formatDate(sale.createdAt, locale)}</td>
                  <td>{recordSale(sale).customerName}</td>
                  <td className="os-table__amount">{formatMoney(sale.total, locale)}</td>
                  <td>{sale.returnedAt ? `${t.returned}: ${sale.returnReason}` : t.completed}</td>
                  <td>
                    {!sale.returnedAt && (
                      <button className="os-inline-link" type="button" onClick={() => handleReturnBill(sale)}>
                        {t.returnBill}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.sales.length && <div className="os-empty-state"><p>{t.noSalesYet}</p></div>}
        </div>
        <Pagination
          currentPage={reportsPage}
          totalItems={data.sales.length}
          pageSize={10}
          onPageChange={setReportsPage}
          labels={{
            prev: t.previous,
            next: t.next,
            of: t.of,
            page: t.page,
            showing: t.showing,
          }}
        />
      </section>
    </>
  )

  const activeScreen = {
    dashboard: renderDashboard,
    billing: renderBilling,
    inventory: renderInventory,
    purchases: renderPurchases,
    udhaar: renderCredit,
    reports: renderReports,
  }[screen]

  if (isLoading || loadError) {
    return (
      <main className="os-loading-screen">
        <div className="os-loading-card">
          <span className="os-brand-mark">D</span>
          <h1>{t.appName}</h1>
          {loadError ? (
            <>
              <p>{t.dataError}</p>
              <small>{loadError}</small>
              <button className="os-button os-button--primary" type="button" onClick={retryInitialize}>{t.retry}</button>
            </>
          ) : <p>{t.loading}</p>}
        </div>
      </main>
    )
  }

  return (
    <div className="os-shell" data-theme={theme}>
      <div className="os-shell__bg" aria-hidden="true">
        <video
          className="os-shell__bg-video"
          src="/hero-video.mp4"
          poster="/hero-bg.jpg"
          autoPlay
          loop
          muted
          playsInline
        />
        <img
          className="os-shell__bg-image os-shell__bg-image--light"
          src="/hero-bg-light.jpg"
          alt=""
          decoding="async"
        />
        <div className="os-shell__bg-caustics" />
        <div className="os-shell__bg-vignette" />
      </div>
      <a href="#main-content" className="skip-link">{language === 'te' ? 'ప్రధాన కంటెంట్‌కు వెళ్లండి' : 'Skip to main content'}</a>
      {isMenuOpen && <button className="os-sidebar-backdrop" type="button" aria-label={t.cancel} onClick={() => setIsMenuOpen(false)} />}
      <aside className={`os-sidebar ${isMenuOpen ? 'is-open' : ''}`}>
        <div className="os-brand-row">
          <button className="os-brand" type="button" onClick={() => goTo('dashboard')}>
            <span className="os-brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z" />
              </svg>
            </span>
            <span><strong>{t.appName}</strong><small>{t.appSub}</small></span>
          </button>
          <button
            className="os-theme-toggle"
            type="button"
            onClick={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
            aria-label={theme === 'dark' ? t.lightMode : t.darkMode}
            aria-pressed={theme === 'dark'}
            title={theme === 'dark' ? t.lightMode : t.darkMode}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
          </button>
        </div>
        <div className="os-store-switcher">
          <span className="os-store-avatar">C</span>
          <span><strong>{t.store}</strong><small>{t.location}</small></span>
          <span className="os-store-chevron" aria-hidden="true">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </span>
        </div>
        <p className="os-sidebar-label">{t.ownerWorkspace}</p>
        <nav className="os-navigation" aria-label={t.ownerWorkspace}>
          {navigation.map((item) => (
            <button
              className={`os-nav-link ${screen === item.id ? 'is-active' : ''}`}
              type="button"
              key={item.id}
              onClick={() => goTo(item.id)}
              aria-current={screen === item.id ? 'page' : undefined}
            >
              <Icon name={item.icon} />
              <span>{t[item.translation]}</span>
              {item.id === 'inventory' && lowStockProducts.length > 0 && (
                <span className="os-nav-badge">{lowStockProducts.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="os-sidebar-bottom">
          <div className="os-storage-note">
            <span className="os-storage-note__icon"><Icon name="box" size={17} /></span>
            <span><strong>{t.offlineReady}</strong><small>{t.deviceStorage}</small></span>
          </div>
          <div className="os-profile">
            <span className="os-profile__avatar">CV</span>
            <span><strong>{t.store}</strong><small>{t.ownerWorkspace}</small></span>
            <span className="os-profile__dots">•••</span>
          </div>
        </div>
      </aside>

      <div className="os-main-column">
        <header className="os-topbar">
          <button className="os-menu-button" type="button" onClick={() => setIsMenuOpen((open) => !open)} aria-label={t.openMenu}>
            <span />
            <span />
            <span />
          </button>
          <label className="os-search os-global-search">
            <Icon name="search" size={18} />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                if (event.target.value) {
                  setScreen('inventory')
                }
              }}
              onFocus={() => {
                if (search) setScreen('inventory')
              }}
              placeholder={t.searchProducts}
              aria-label={t.searchProducts}
            />
          </label>
          <div className="os-topbar__actions">
            <DatabaseStatus language={language} compact />
            <span className={`os-connection ${isOnline ? 'is-online' : 'is-offline'}`}>
              <i />
              {isOnline ? t.online : t.offline}
              <span className="os-connection__detail">· {t.deviceStorage}</span>
            </span>
            {isSyncAccountAvailable ? (
              <button
                className="os-button os-button--secondary"
                type="button"
                onClick={() => void syncNow()}
                disabled={!isOnline || syncStatus === 'syncing' || isAuthLoading}
                aria-label={syncStatus === 'syncing' ? t.syncing : t.syncNow}
              >
                <Icon name="refresh" size={15} />
                {syncStatus === 'syncing' ? t.syncing : t.syncNow}
              </button>
            ) : (
              <Link className="os-button os-button--secondary" to="/sign-in">
                <Icon name="refresh" size={15} />
                {t.signInSync}
              </Link>
            )}
            <button
              className="os-language-toggle"
              type="button"
              onClick={() => setLanguage((current) => current === 'en' ? 'te' : 'en')}
              aria-label={`Switch language to ${t.language}`}
            >
              <span>文</span>{t.language}
            </button>
            <button
              className="os-theme-toggle os-topbar-theme-toggle"
              type="button"
              onClick={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
              aria-label={theme === 'dark' ? t.lightMode : t.darkMode}
              aria-pressed={theme === 'dark'}
              title={theme === 'dark' ? t.lightMode : t.darkMode}
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={17} />
            </button>
            <button className="os-notification-button" type="button" onClick={() => { setInventoryFilter('low'); goTo('inventory') }} aria-label={t.lowStock}>
              <Icon name="warning" size={19} />
              {lowStockProducts.length > 0 && <i />}
            </button>
            <Link
              to="/"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', fontWeight: 700, padding: '0.35rem 0.65rem', borderRadius: '6px', background: 'var(--surface-subtle)', border: '1px solid var(--line)', textDecoration: 'none', color: 'var(--ink)' }}
              title="View Store Landing Page"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <line x1="2" y1="12" x2="22" y2="12" />
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
              </svg>
              <span>{language === 'te' ? 'స్టోర్ వెబ్‌సైట్' : 'Store Website'}</span>
            </Link>
            <Link
              className="os-topbar-avatar"
              to="/sign-in"
              aria-label={user?.email || t.ownerWorkspace}
              title={user?.email || t.ownerWorkspace}
            >
              {user?.email ? user.email.slice(0, 2).toUpperCase() : 'CV'}
            </Link>
          </div>
        </header>

        <main className="os-content" id="main-content">
          <div className="os-date-line">
            <span>{new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' }).format(APP_DATE)}</span>
            <span className={`os-sync-status ${isOnline && syncStatus !== 'error' && syncStatus !== 'conflict' ? '' : 'is-offline'}`}>
              <i />
              {syncLabel}
            </span>
          </div>

          {(actionError || notice || syncError) && (
            <div className={`os-feedback ${actionError || syncError ? 'is-error' : 'is-success'}`} role={actionError || syncError ? 'alert' : 'status'}>
              <span>{actionError || syncError || notice}</span>
              <button type="button" onClick={() => { setActionError(''); setNotice(''); setSyncError('') }} aria-label={t.dismiss}>
                <Icon name="close" size={16} />
              </button>
            </div>
          )}

          {syncStatus === 'conflict' && user && (
            <section className="os-sync-resolution" aria-label={t.syncConflict}>
              <p className="os-sync-resolution__copy">
                {isOnline ? t.conflictChoice : t.conflictOffline}
              </p>
              {isOnline && (
                <div className="os-sync-resolution__actions" role="group" aria-label={t.syncConflict}>
                  <button
                    className="os-button os-button--secondary"
                    type="button"
                    onClick={() => resolveSyncConflict('server')}
                    disabled={syncStatus === 'syncing'}
                  >
                    {t.useServerData}
                  </button>
                  <button
                    className="os-button os-button--primary"
                    type="button"
                    onClick={() => resolveSyncConflict('local')}
                    disabled={syncStatus === 'syncing'}
                  >
                    {t.useLocalData}
                  </button>
                </div>
              )}
            </section>
          )}

          <div key={screen} className="os-glass-page-view">
            {activeScreen()}
          </div>
        </main>
      </div>
    </div>
  )
}

export default BusinessOS
