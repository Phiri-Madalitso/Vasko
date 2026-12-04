import { supabase } from '../lib/supabase';
import { parseDriverStop, parseStopEvent } from '../domain/driver';
import type { DriverStop, StopEvent } from '../domain/driver';
import type { OrderStatus } from '../domain/order';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Driver: all active orders assigned to me (not levert / avbrutt), ordered by pickup slot. */
export async function listMyStops(): Promise<DriverStop[]> {
  const { data, error } = await supabase.rpc('today_stops');
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error('Expected a list of stops');
  return data.map(parseDriverStop);
}

/** Driver: status history for one stop. Use to populate the stepper on the detail screen. */
export async function getStopEvents(orderId: string): Promise<StopEvent[]> {
  if (!UUID.test(orderId)) throw new Error('Invalid orderId');
  const { data, error } = await supabase.rpc('stop_events', { p_order_id: orderId });
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error('Expected a list of events');
  return data.map(parseStopEvent);
}

/** Driver: advance an order one step. Throws if the status move is invalid. */
export async function setOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  if (!UUID.test(orderId)) throw new Error('Invalid orderId');
  const { error } = await supabase.rpc('set_order_status', { p_order_id: orderId, p_status: status });
  if (error) throw error;
}

/**
 * Driver: live updates when any of my assigned orders change.
 * Pass the driver's uid (from auth session) so realtime filters server-side.
 * Returns an unsubscribe function — call it in the useEffect cleanup.
 */
export function subscribeToMyStops(driverUid: string, onChange: () => void): () => void {
  if (!UUID.test(driverUid)) throw new Error('Invalid driverUid');
  const channel = supabase
    .channel('my-stops')
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'orders', filter: `driver_id=eq.${driverUid}` },
      onChange,
    )
    .subscribe();
  return () => void supabase.removeChannel(channel);
}
