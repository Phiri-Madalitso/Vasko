import { supabase } from '../lib/supabase';
import { isDraftComplete } from '../domain/order';
import type { Order, OrderDraft, TimeSlot } from '../domain/order';
import { parseOrder, parseTimeSlot } from '../domain/parse';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The order id comes from the URL; never pass anything else on to queries or realtime filters. */
export function isOrderId(id: string): boolean {
  return UUID.test(id);
}

const ORDER_COLUMNS = 'id, wash_mode, temperature, fragrance_free, pickup_slot_id, delivery_slot_id, placement, status, created_at';

/** Person A: called from the summary screen. Returns the new order id. */
export async function createOrder(draft: OrderDraft): Promise<string> {
  if (!isDraftComplete(draft)) throw new Error('Draft is not complete');
  const { preferences } = draft;
  const { data, error } = await supabase
    .from('orders')
    .insert({
      wash_mode: preferences.washMode,
      temperature: preferences.washMode === 'egendefinert' ? preferences.temperature : null,
      fragrance_free: preferences.washMode === 'egendefinert' ? preferences.fragranceFree : null,
      pickup_slot_id: draft.pickupSlot.id,
      delivery_slot_id: draft.deliverySlot.id,
      placement: draft.placement,
    })
    .select('id')
    .single();
  if (error) throw error;
  return String(data.id);
}

/** Person B: the home screen. RLS only returns the logged-in customer's orders. */
export async function listMyOrders(): Promise<Order[]> {
  const { data, error } = await supabase.from('orders').select(ORDER_COLUMNS).order('created_at', { ascending: false });
  if (error) throw error;
  return data.map(parseOrder);
}

export async function getOrder(id: string): Promise<Order> {
  if (!isOrderId(id)) throw new Error('Invalid order id');
  const { data, error } = await supabase.from('orders').select(ORDER_COLUMNS).eq('id', id).single();
  if (error) throw error;
  return parseOrder(data);
}

/** Person B: live updates on "Følg bestillingen". Returns an unsubscribe function. */
export function subscribeToOrder(id: string, onChange: (order: Order) => void): () => void {
  if (!isOrderId(id)) throw new Error('Invalid order id');
  const channel = supabase
    .channel(`order-${id}`)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${id}` }, (payload) =>
      onChange(parseOrder(payload.new)),
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

/** Person A: the time-slot boxes admin has set up. Only future, active slots. */
export async function listAvailableSlots(kind: TimeSlot['kind']): Promise<TimeSlot[]> {
  const { data, error } = await supabase
    .from('time_slots')
    .select('id, kind, starts_at, ends_at')
    .eq('kind', kind)
    .eq('is_active', true)
    .gt('starts_at', new Date().toISOString())
    .order('starts_at');
  if (error) throw error;
  return data.map(parseTimeSlot);
}

export async function getSlots(ids: string[]): Promise<TimeSlot[]> {
  const { data, error } = await supabase.from('time_slots').select('id, kind, starts_at, ends_at').in('id', ids);
  if (error) throw error;
  return data.map(parseTimeSlot);
}
