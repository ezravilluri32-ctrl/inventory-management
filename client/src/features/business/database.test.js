import { describe, expect, it } from 'vitest'
import { calculateBillTotals } from './database.js'

describe('calculateBillTotals', () => {
  it('allocates bill discounts across decimal-quantity items before calculating GST', () => {
    const products = new Map([
      [1, { id: 1, name: 'Milk', price: 105, costPrice: 80, stock: 1.5, gstPercent: 5 }],
      [2, { id: 2, name: 'Rice', price: 100, costPrice: 70, stock: 2, gstPercent: 0 }],
    ])

    const bill = calculateBillTotals(
      [
        { productId: 1, quantity: 1.5 },
        { productId: 2, quantity: 1 },
      ],
      products,
      7.5,
    )

    expect(bill.subtotal).toBe(257.5)
    expect(bill.discount).toBe(7.5)
    expect(bill.total).toBe(250)
    expect(bill.items.map((item) => item.lineTotal)).toEqual([152.91, 97.09])
    expect(bill.gstBreakdown).toEqual({ 0: 0, 5: 7.28 })
  })

  it('rejects quantities exceeding current stock or precision beyond three decimals', () => {
    const products = new Map([
      [1, { id: 1, name: 'Rice', price: 10, costPrice: 8, stock: 1.25, gstPercent: 0 }],
    ])

    expect(() => calculateBillTotals([{ productId: 1, quantity: 1.251 }], products)).toThrow(/Not enough stock/)
    expect(() => calculateBillTotals([{ productId: 1, quantity: 0.0001 }], products)).toThrow(/Not enough stock/)
  })

  it('rejects discounts larger than the bill subtotal', () => {
    const products = new Map([
      [1, { id: 1, name: 'Rice', price: 10, costPrice: 8, stock: 1, gstPercent: 0 }],
    ])

    expect(() => calculateBillTotals([{ productId: 1, quantity: 1 }], products, 10.01)).toThrow(/Discount/)
  })
})
