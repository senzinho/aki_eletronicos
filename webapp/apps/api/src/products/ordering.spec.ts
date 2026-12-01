import { isSameIdSet, orderingForNewItem } from './ordering.js';

describe('orderingForNewItem', () => {
  it('puts the new item above the current first one', () => {
    expect(orderingForNewItem(1)).toBe(0);
    expect(orderingForNewItem(0)).toBe(-1);
    expect(orderingForNewItem(-7)).toBe(-8);
  });

  it('works on an empty catalogue', () => {
    expect(orderingForNewItem(null)).toBe(0);
    expect(orderingForNewItem(undefined)).toBe(0);
  });
});

describe('isSameIdSet', () => {
  it('accepts the same ids in any order', () => {
    expect(isSameIdSet([3, 1, 2], [1, 2, 3])).toBe(true);
  });

  it('rejects missing, extra or repeated ids', () => {
    expect(isSameIdSet([1, 2], [1, 2, 3])).toBe(false);
    expect(isSameIdSet([1, 2, 3, 4], [1, 2, 3])).toBe(false);
    expect(isSameIdSet([1, 1, 3], [1, 2, 3])).toBe(false);
    expect(isSameIdSet([1, 2, 9], [1, 2, 3])).toBe(false);
  });
});
