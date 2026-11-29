import { createContext, useContext } from 'react';
import type { OrderDraft } from '../../domain/order';

export type DraftState = {
  draft: OrderDraft;
  update: (changes: Partial<OrderDraft>) => void;
  reset: () => void;
};

export const DraftContext = createContext<DraftState | null>(null);

export function useOrderDraft(): DraftState {
  const state = useContext(DraftContext);
  if (!state) throw new Error('useOrderDraft must be used inside OrderDraftLayout');
  return state;
}
