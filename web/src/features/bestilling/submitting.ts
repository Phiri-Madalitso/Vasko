import type { OrderRejection } from '../../domain/order';

/** Human-readable explanation shown below the title when an order is rejected. */
export function rejectionMessage(reason: OrderRejection): string {
  switch (reason) {
    case 'slot_full':
      return 'Noen andre tok den siste plassen akkurat nå. Velg en annen tid, så ordner det seg.';
    case 'already_booked':
      return 'Du har allerede en aktiv bestilling på denne hentetiden.';
    case 'delivery_too_soon':
      return 'Leveringen er for nær hentingen i tid. Velg en leveringstid litt lenger frem.';
    case 'outside_area':
      return 'Vi er ikke i ditt område ennå. Ta kontakt hvis du vil bli varslet når vi utvider.';
    case 'unknown':
      return 'Noe gikk galt. Prøv igjen om et øyeblikk.';
  }
}

/**
 * Returns the route to redirect to after a rejection, or null if the error
 * should be shown on the submitting screen itself.
 */
export function redirectForRejection(reason: OrderRejection): string | null {
  switch (reason) {
    case 'slot_full':
    case 'already_booked':
    case 'delivery_too_soon':
      return '/bestill/tid';
    case 'outside_area':
    case 'unknown':
      return null;
  }
}
