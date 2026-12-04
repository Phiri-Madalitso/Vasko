import { supabase } from '../lib/supabase';
import { formatAddress, parseProfile } from '../domain/profile';
import type { Profile } from '../domain/profile';

/** The logged-in customer's own profile. Filters on the caller, because RLS also lets admins and drivers read others. */
export async function getMyProfile(): Promise<Profile> {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  const { data, error } = await supabase
    .from('profiles')
    .select('display_name, address_line, postal_code, phone')
    .eq('id', auth.user.id)
    .single();
  if (error) throw error;
  return parseProfile(data, auth.user.email ?? null);
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

/** Only the address, for the summary reminder (data minimisation, docs/sikkerhet.md §8). Null when not set. */
export async function getMyAddress(): Promise<string | null> {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  const { data, error } = await supabase
    .from('profiles')
    .select('address_line, postal_code')
    .eq('id', auth.user.id)
    .single();
  if (error) throw error;
  return formatAddress(data);
}
