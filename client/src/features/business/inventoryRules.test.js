import { describe, expect, it } from 'vitest'
import { calculateBillTotals } from './database.js'
import {
  getCatalogProductRules,
  isValidBillCustomerDetails,
  normalizeBillCustomerDetails,
} from './inventoryRules.js'

describe('inventory rules', () => {
  it('converts loose catalog prices to their selling quantity unit', () => {
    const rules = getCatalogProductRules({
      category: 'Spices',
      name: 'Red Chilli Powder',
      unit: '100 g',
    })
    const bill = calculateBillTotals(
      [{ productId: 1, quantity: 0.25 }],
      new Map([[
        1,
        {
          id: 1,
          name: 'Red Chilli Powder',
          price: 40,
          costPrice: 32,
          stock: 1,
          gstPercent: 5,
          expiryDate: '2099-12-31',
          ...rules,
        },
      ]]),
    )

    expect(rules.quantityUnit).toBe('kg')
    expect(rules.priceUnitSize).toBe(0.1)
    expect(rules.requiresExpiry).toBe(true)
    expect(bill.subtotal).toBe(100)
  })

  it('rounds completed bills to a rupee and records the rounding adjustment', () => {
    const bill = calculateBillTotals(
      [{ productId: 1, quantity: 0.25 }],
      new Map([[
        1,
        {
          id: 1,
          name: 'Toor Dal',
          price: 165,
          costPrice: 150,
          priceUnitSize: 1,
          isLoose: true,
          stock: 1,
          gstPercent: 0,
        },
      ]]),
    )

    expect(bill.subtotal).toBe(41.25)
    expect(bill.total).toBe(41)
    expect(bill.roundingAmount).toBe(-0.25)
  })

  it('requires whole quantities for packaged items and confirmation above the discount ceiling', () => {
    const products = new Map([[
      1,
      {
        id: 1,
        name: 'Soap',
        price: 100,
        costPrice: 80,
        priceUnitSize: 1,
        isLoose: false,
        stock: 10,
        gstPercent: 18,
      },
    ]])

    expect(() => calculateBillTotals([{ productId: 1, quantity: 1.5 }], products)).toThrow(/stock/)
    expect(() => calculateBillTotals([{ productId: 1, quantity: 1 }], products, 11)).toThrow(/10%/)
    expect(calculateBillTotals([{ productId: 1, quantity: 1 }], products, 11, true).total).toBe(89)
  })

  it('requires and normalizes bill-only customer contact details', () => {
    const details = { name: '  Asha Rao ', phone: '+91 98765-43210', email: ' ASHA@EXAMPLE.COM ' }

    expect(isValidBillCustomerDetails(details)).toBe(false)
    expect(normalizeBillCustomerDetails({
      name: '  Asha Rao ',
      phone: '98765-43210',
      email: ' ASHA@EXAMPLE.COM ',
    })).toEqual({
      customerName: 'Asha Rao',
      customerPhone: '9876543210',
      customerEmail: 'asha@example.com',
    })
    expect(() => normalizeBillCustomerDetails({ name: 'Asha', phone: '123', email: 'invalid' }))
      .toThrow(/customer name/)
  })

  it('allows empty or partial customer details for walk-in retail sales', () => {
    expect(isValidBillCustomerDetails({})).toBe(true)
    expect(isValidBillCustomerDetails({ name: '', phone: '', email: '' })).toBe(true)
    expect(isValidBillCustomerDetails({ name: 'Ramesh' })).toBe(true)
    expect(normalizeBillCustomerDetails({})).toEqual({
      customerName: '',
      customerPhone: '',
      customerEmail: '',
    })
  })
})
