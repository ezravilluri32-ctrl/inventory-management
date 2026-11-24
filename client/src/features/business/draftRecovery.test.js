import { describe, expect, it } from 'vitest'
import { mapRecoveredDraft } from './draftRecovery.js'

const messages = {
  invalidRecoveryFile: 'Invalid recovery file.',
  recoveryProductMissing: 'Missing product:',
}

describe('mapRecoveredDraft', () => {
  const currentProducts = [
    { id: 20, sku: 'GRO-0001', name: 'Rice' },
    { id: 21, sku: 'GRO-0002', name: 'Milk' },
  ]

  it('maps saved lines to current product IDs and keeps payment details', () => {
    const result = mapRecoveredDraft(
      {
        draft: {
          items: [{ productId: 1, quantity: 1.5 }, { productId: 2, quantity: 2 }],
          paymentMethod: 'upi',
          discount: 5,
          customerDetails: { name: 'Asha', phone: '9876543210', email: 'asha@example.com' },
        },
        products: [
          { id: 1, sku: 'gro-0001', name: 'Rice' },
          { id: 2, sku: 'GRO-0002', name: 'Milk' },
        ],
      },
      currentProducts,
      messages,
    )

    expect(result).toEqual({
      items: [{ productId: 20, quantity: 1.5 }, { productId: 21, quantity: 2 }],
      paymentMethod: 'upi',
      discount: 5,
      customerDetails: { name: 'Asha', phone: '9876543210', email: 'asha@example.com' },
    })
  })

  it('uses only unambiguous product names when SKUs are unavailable', () => {
    const result = mapRecoveredDraft(
      {
        draft: {
          items: [{ productId: 3, quantity: 1 }],
          paymentMethod: 'cash',
        },
        products: [{ id: 3, name: 'Rice' }],
      },
      currentProducts,
      messages,
    )
    expect(result.items).toEqual([{ productId: 20, quantity: 1 }])

    expect(() => mapRecoveredDraft(
      {
        draft: { items: [{ productId: 3, quantity: 1 }], paymentMethod: 'cash' },
        products: [{ id: 3, name: 'Rice' }],
      },
      [...currentProducts, { id: 22, sku: 'OTHER', name: 'Rice' }],
      messages,
    )).toThrow(/Missing product: Rice/)
  })

  it('rejects missing products, invalid quantities, and invalid payment methods', () => {
    expect(() => mapRecoveredDraft(
      {
        draft: { items: [{ productId: 9, quantity: 1 }], paymentMethod: 'cash' },
        products: [],
      },
      currentProducts,
      messages,
    )).toThrow(/Missing product/)

    expect(() => mapRecoveredDraft(
      {
        draft: { items: [{ productId: 1, quantity: 0.0001 }], paymentMethod: 'cash' },
        products: [{ id: 1, sku: 'GRO-0001', name: 'Rice' }],
      },
      currentProducts,
      messages,
    )).toThrow(/Invalid recovery file/)

    expect(() => mapRecoveredDraft(
      {
        draft: { items: [{ productId: 1, quantity: 1 }], paymentMethod: 'invalid' },
        products: [{ id: 1, sku: 'GRO-0001', name: 'Rice' }],
      },
      currentProducts,
      messages,
    )).toThrow(/Invalid recovery file/)
  })
})
