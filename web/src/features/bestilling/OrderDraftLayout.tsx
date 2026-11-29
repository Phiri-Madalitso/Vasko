import { useState } from 'react';
import { Outlet } from 'react-router';
import { EMPTY_DRAFT } from '../../domain/order';
import type { OrderDraft } from '../../domain/order';
import { DraftContext } from './orderDraft';
import type { DraftState } from './orderDraft';

/** Layout route for /bestill/*: keeps the draft while the customer moves between steps. */
export function OrderDraftLayout() {
  const [draft, setDraft] = useState<OrderDraft>(EMPTY_DRAFT);
  const value: DraftState = {
    draft,
    update: (changes) => setDraft((current) => ({ ...current, ...changes })),
    reset: () => setDraft(EMPTY_DRAFT),
  };
  return (
    <DraftContext.Provider value={value}>
      <Outlet />
    </DraftContext.Provider>
  );
}
