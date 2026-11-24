import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
  const createTable = () => ({
    add: vi.fn(),
    bulkDelete: vi.fn(),
    bulkPut: vi.fn(),
    clear: vi.fn(),
    get: vi.fn(),
    put: vi.fn(),
    toArray: vi.fn(),
  })

  const tables = {
    products: createTable(),
    customers: createTable(),
    sales: createTable(),
    saleItems: createTable(),
    ledger: createTable(),
    suppliers: createTable(),
    purchases: createTable(),
    purchaseItems: createTable(),
    stockAdjustments: createTable(),
    syncQueue: createTable(),
    settings: createTable(),
    drafts: createTable(),
  }

  return {
    ...tables,
    businessDb: {
      ...tables,
      transaction: vi.fn((_mode, _tables, callback) => callback()),
    },
    initializeBusinessDb: vi.fn(),
    loadBusinessSnapshot: vi.fn(),
  }
})

vi.mock('./database.js', () => ({
  businessDb: mocks.businessDb,
  initializeBusinessDb: mocks.initializeBusinessDb,
  loadBusinessSnapshot: mocks.loadBusinessSnapshot,
}))

import { prepareBusinessAccount, syncBusinessData } from './sync.js'

const remoteSnapshot = {
  products: [{ id: 2, name: 'Server product' }],
  customers: [],
  sales: [],
  saleItems: [],
  ledger: [],
  suppliers: [],
  purchases: [],
  purchaseItems: [],
  stockAdjustments: [],
  draft: {
    items: [{ productId: 2, quantity: 1 }],
    paymentMethod: 'credit',
    customerId: 4,
    discount: 0,
    updatedAt: 2000,
  },
}

const localSnapshot = {
  products: [{ id: 1, name: 'Local product' }],
  customers: [],
  sales: [],
  saleItems: [],
  ledger: [],
  suppliers: [],
  purchases: [],
  purchaseItems: [],
  stockAdjustments: [],
  draft: {
    items: [{ productId: 1, quantity: 2 }],
    paymentMethod: 'cash',
    customerId: null,
    discount: 0,
    updatedAt: 1000,
  },
  pendingChanges: 1,
}

const response = (body, ok = true) => ({
  ok,
  json: async () => body,
})

describe('syncBusinessData conflict resolution', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.settings.get.mockImplementation(async (key) => (
      key === 'sync-user-id' ? { value: '12' } : { value: 1 }
    ))
    mocks.syncQueue.toArray.mockResolvedValue([{ id: 41, type: 'product', recordId: 1 }])
    mocks.loadBusinessSnapshot.mockResolvedValue(localSnapshot)
    vi.spyOn(globalThis, 'fetch')
  })

  it('replaces local pending data with the selected server snapshot', async () => {
    globalThis.fetch.mockResolvedValue(response({ version: 2, snapshot: remoteSnapshot }))

    await expect(syncBusinessData('12', 'server')).resolves.toEqual({ status: 'synced' })

    expect(mocks.products.bulkPut).toHaveBeenCalledWith(remoteSnapshot.products)
    expect(mocks.drafts.put).toHaveBeenCalledWith({
      id: 'active',
      ...remoteSnapshot.draft,
      customerId: String(remoteSnapshot.draft.customerId),
    })
    expect(mocks.syncQueue.clear).toHaveBeenCalled()
    expect(mocks.settings.bulkPut).toHaveBeenCalledWith(
      expect.arrayContaining([{ key: 'server-version:12', value: 2 }]),
    )
    expect(globalThis.fetch).toHaveBeenCalledTimes(1)
  })

  it('retries the local snapshot against the latest server version when selected', async () => {
    globalThis.fetch
      .mockResolvedValueOnce(response({ version: 2, snapshot: remoteSnapshot }))
      .mockResolvedValueOnce(response({ version: 3 }))

    await expect(syncBusinessData('12', 'local')).resolves.toEqual({ status: 'synced' })

    const [, options] = globalThis.fetch.mock.calls[1]
    expect(options.method).toBe('PUT')
    expect(JSON.parse(options.body)).toEqual({
      snapshot: {
        products: localSnapshot.products,
        customers: [],
        sales: [],
        saleItems: [],
        ledger: [],
        suppliers: [],
        purchases: [],
        purchaseItems: [],
        stockAdjustments: [],
        draft: localSnapshot.draft,
      },
      version: 2,
    })
    expect(mocks.syncQueue.bulkDelete).toHaveBeenCalledWith([41])
    expect(mocks.settings.bulkPut).toHaveBeenCalledWith(
      expect.arrayContaining([{ key: 'server-version:12', value: 3 }]),
    )
  })

  it('queues an existing local draft for its first database sync', async () => {
    const draft = {
      items: [{ productId: 1, quantity: 1 }],
      paymentMethod: 'cash',
      customerId: '',
      updatedAt: 123,
    }
    mocks.settings.get.mockImplementation(async (key) => {
      if (key === 'sync-user-id') return { value: '12' }
      if (key === 'draft-sync-version:12') return undefined
      return { value: 1 }
    })
    mocks.drafts.get.mockResolvedValue(draft)
    mocks.syncQueue.toArray.mockResolvedValue([])

    await prepareBusinessAccount('12')

    expect(mocks.syncQueue.add).toHaveBeenCalledWith({
      type: 'draft',
      recordId: 'active',
      createdAt: 123,
      status: 'pending',
    })
    expect(mocks.settings.put).toHaveBeenCalledWith({
      key: 'draft-sync-version:12',
      value: 1,
    })
  })
})
