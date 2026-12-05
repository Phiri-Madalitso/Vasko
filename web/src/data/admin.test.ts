import { beforeEach, describe, expect, it, vi } from 'vitest';

const ORDER_ID = '0b6f3c1e-7d2a-4c59-9e8b-3f1a2d4c5e6f';
const DRIVER_ID = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';

const calls: { rpc?: [string, unknown]; update?: unknown; eq?: [string, unknown] }[] = [];
// Rows the update "changed"; RLS makes a forbidden update return none.
let updatedRows: unknown[] = [{ id: ORDER_ID }];

vi.mock('../lib/supabase', () => ({
  supabase: {
    rpc: (name: string, args: unknown) => {
      calls.push({ rpc: [name, args] });
      return Promise.resolve({ data: [], error: null });
    },
    from: () => ({
      update: (values: unknown) => ({
        eq: (column: string, value: unknown) => {
          calls.push({ update: values, eq: [column, value] });
          return { select: () => Promise.resolve({ data: updatedRows, error: null }) };
        },
      }),
    }),
  },
}));

const { assignDriver, listAdminOrders } = await import('./admin');

describe('listAdminOrders', () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it('sends filter, trimmed search and the cursor of the previous page', async () => {
    const after = new Date('2026-12-08T16:00:00Z');
    await listAdminOrders({ filter: 'uten_sjafor', search: '  Kunde ', cursor: { afterStarts: after, afterId: ORDER_ID } });
    expect(calls[0]?.rpc).toEqual([
      'admin_orders',
      expect.objectContaining({ p_filter: 'uten_sjafor', p_search: 'Kunde', p_after_starts: after.toISOString(), p_after_id: ORDER_ID }),
    ]);
  });

  it('rejects a cursor id that is not a uuid', async () => {
    await expect(listAdminOrders({ filter: 'alle', cursor: { afterStarts: new Date(), afterId: 'x' } })).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});

describe('assignDriver', () => {
  beforeEach(() => {
    calls.length = 0;
    updatedRows = [{ id: ORDER_ID }];
  });

  it('fails when the database changed no row', async () => {
    updatedRows = [];
    await expect(assignDriver(ORDER_ID, DRIVER_ID)).rejects.toThrow();
  });

  it('sets the driver on one order', async () => {
    await assignDriver(ORDER_ID, DRIVER_ID);
    expect(calls[0]).toEqual({ update: { driver_id: DRIVER_ID }, eq: ['id', ORDER_ID] });
  });

  it('can remove the driver', async () => {
    await assignDriver(ORDER_ID, null);
    expect(calls[0]?.update).toEqual({ driver_id: null });
  });

  it('rejects ids that are not uuids before calling the database', async () => {
    await expect(assignDriver('1 or 1=1', DRIVER_ID)).rejects.toThrow();
    await expect(assignDriver(ORDER_ID, 'x')).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});
