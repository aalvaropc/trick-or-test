import { describe, it, expect } from 'vitest';
import { priceCart } from '../src/price';

describe('7.4 every Breakdown field is a non-negative integer', () => {
  it('7.4 a fixed coupon with a negative amount gives a discount of 0', () => {
    const result = priceCart({
      lines: [{ quantity: 1, unitPriceCents: 1000 }],
      coupon: { kind: 'fixed', amountCents: -100, minSubtotalCents: 0 },
      shipping: 'standard',
      taxBps: 0,
    });
    expect(result).toEqual({
      subtotalCents: 1000,
      discountCents: 0,
      shippingCents: 799,
      taxCents: 0,
      totalCents: 1799,
    });
  });
});
