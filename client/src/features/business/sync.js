import { businessDb, initializeBusinessDb, loadBusinessSnapshot } from './database.js'

const syncVersionKey = (userId) => `server-version:${userId}`
const draftSyncVersionKey = (userId) => `draft-sync-version:${userId}`
const userKey = 'sync-user-id'

async function clearLocalBusinessData() {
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
      businessDb.drafts,
      businessDb.syncQueue,
      businessDb.settings,
    ],
    async () => {
      await Promise.all([
        businessDb.products.clear(),
        businessDb.customers.clear(),
        businessDb.sales.clear(),
        businessDb.saleItems.clear(),
        businessDb.ledger.clear(),
        businessDb.suppliers.clear(),
        businessDb.purchases.clear(),
        businessDb.purchaseItems.clear(),
        businessDb.stockAdjustments.clear(),
        businessDb.drafts.clear(),
        businessDb.syncQueue.clear(),
        businessDb.settings.clear(),
      ])
    },
  )
}

async function saveRemoteSnapshot(snapshot, userId, version) {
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
      businessDb.drafts,
      businessDb.syncQueue,
      businessDb.settings,
    ],
    async () => {
      await Promise.all([
        businessDb.products.clear(),
        businessDb.customers.clear(),
        businessDb.sales.clear(),
        businessDb.saleItems.clear(),
        businessDb.ledger.clear(),
        businessDb.suppliers.clear(),
        businessDb.purchases.clear(),
        businessDb.purchaseItems.clear(),
        businessDb.stockAdjustments.clear(),
        businessDb.drafts.clear(),
        businessDb.syncQueue.clear(),
      ])
      if (snapshot.products.length) await businessDb.products.bulkPut(snapshot.products)
      if (snapshot.customers.length) await businessDb.customers.bulkPut(snapshot.customers)
      if (snapshot.sales.length) await businessDb.sales.bulkPut(snapshot.sales)
      if (snapshot.saleItems.length) await businessDb.saleItems.bulkPut(snapshot.saleItems)
      if (snapshot.ledger.length) await businessDb.ledger.bulkPut(snapshot.ledger)
      if (snapshot.suppliers.length) await businessDb.suppliers.bulkPut(snapshot.suppliers)
      if (snapshot.purchases.length) await businessDb.purchases.bulkPut(snapshot.purchases)
      if (snapshot.purchaseItems.length) await businessDb.purchaseItems.bulkPut(snapshot.purchaseItems)
      if (snapshot.stockAdjustments.length) await businessDb.stockAdjustments.bulkPut(snapshot.stockAdjustments)
      if (snapshot.draft?.items?.length) {
        await businessDb.drafts.put({
          id: 'active',
          ...snapshot.draft,
          customerId: snapshot.draft.customerId ? String(snapshot.draft.customerId) : '',
        })
      }
      await businessDb.settings.bulkPut([
        { key: 'demo-seeded', value: true },
        { key: userKey, value: String(userId) },
        { key: syncVersionKey(userId), value: version },
        { key: draftSyncVersionKey(userId), value: 1 },
      ])
    },
  )
}

export async function syncBusinessData(userId, conflictResolution) {
  await prepareBusinessAccount(userId)

  const response = await fetch('/api/business/snapshot')
  if (response.status === 401) {
    return { status: 'unauthenticated' }
  }

  const remote = await response.json()
  if (!response.ok) {
    throw new Error(remote.error || 'Could not load business data from the server.')
  }
  if (!Number.isSafeInteger(remote.version) || remote.version < 0) {
    throw new Error('The server returned an invalid business data version.')
  }

  const accountId = String(userId)
  const savedVersion = await businessDb.settings.get(syncVersionKey(accountId))
  const localVersion = Number(savedVersion?.value || 0)
  const queuedChanges = await businessDb.syncQueue.toArray()

  const hasVersionConflict = queuedChanges.length > 0 && remote.version !== localVersion
  if (hasVersionConflict && conflictResolution === 'server') {
    await saveRemoteSnapshot(remote.snapshot, accountId, remote.version)
    return { status: 'synced' }
  }
  if (hasVersionConflict && conflictResolution !== 'local') {
    throw new Error('Business data changed on another device. Local edits were kept; resolve the conflict before retrying.')
  }

  if (queuedChanges.length === 0 && remote.version > 0 && remote.version !== localVersion) {
    await saveRemoteSnapshot(remote.snapshot, accountId, remote.version)
    return { status: 'synced' }
  }

  if (queuedChanges.length === 0 && remote.version > 0 && remote.version === localVersion) {
    await businessDb.settings.put({ key: userKey, value: accountId })
    return { status: 'synced' }
  }

  const { pendingChanges: _pendingChanges, ...snapshot } = await loadBusinessSnapshot()
  const pushResponse = await fetch('/api/business/snapshot', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ snapshot, version: remote.version }),
  })
  const pushResult = await pushResponse.json()
  if (!pushResponse.ok) {
    throw new Error(pushResult.error || 'Could not save business data to the server.')
  }
  if (!Number.isSafeInteger(pushResult.version) || pushResult.version < 1) {
    throw new Error('The server returned an invalid business data version.')
  }

  await businessDb.transaction('rw', [businessDb.syncQueue, businessDb.settings], async () => {
    if (queuedChanges.length) {
      await businessDb.syncQueue.bulkDelete(queuedChanges.map((change) => change.id))
    }
    await businessDb.settings.bulkPut([
      { key: userKey, value: accountId },
      { key: syncVersionKey(accountId), value: pushResult.version },
    ])
  })

  return { status: 'synced' }
}

export async function prepareBusinessAccount(userId) {
  const accountId = String(userId)
  const savedUser = await businessDb.settings.get(userKey)
  if (savedUser && savedUser.value !== accountId) {
    await clearLocalBusinessData()
    await initializeBusinessDb()
  }
  await businessDb.settings.put({ key: userKey, value: accountId })
  await businessDb.transaction(
    'rw',
    [businessDb.drafts, businessDb.syncQueue, businessDb.settings],
    async () => {
      if (await businessDb.settings.get(draftSyncVersionKey(accountId))) {
        return
      }

      const draft = await businessDb.drafts.get('active')
      if (draft?.items?.length) {
        const queuedChanges = await businessDb.syncQueue.toArray()
        if (!queuedChanges.some((change) => change.type === 'draft' && change.recordId === 'active')) {
          await businessDb.syncQueue.add({
            type: 'draft',
            recordId: 'active',
            createdAt: draft.updatedAt || Date.now(),
            status: 'pending',
          })
        }
      }
      await businessDb.settings.put({ key: draftSyncVersionKey(accountId), value: 1 })
    },
  )
}
