import { Link } from 'react-router';
import { ADMIN_STATUS_LABEL } from '../../domain/admin';
import type { AdminDriver, AdminOrderRow } from '../../domain/admin';
import { slotParts } from '../../domain/format';
import { AssignDriver } from './AssignDriver';

type Props = {
  orders: AdminOrderRow[];
  drivers: AdminDriver[];
  caption: string;
  onAssigned: (orderId: string, driverId: string | null) => void;
};

function when(window: { startsAt: Date; endsAt: Date }): string {
  const parts = slotParts(window);
  return `${parts.weekday} ${parts.date}, ${parts.hours}`;
}

/** Orders as a table: who, when, status, and the driver chosen right in the row. */
export function OrderTable({ orders, drivers, caption, onAssigned }: Props) {
  return (
    <div className="admin-table-wrap">
    <table className="admin-table" role="table">
      <caption className="visually-hidden">{caption}</caption>
      <thead role="rowgroup">
        <tr role="row">
          <th scope="col" role="columnheader">Kunde</th>
          <th scope="col" role="columnheader">Henting</th>
          <th scope="col" role="columnheader">Levering</th>
          <th scope="col" role="columnheader">Status</th>
          <th scope="col" role="columnheader">Sjåfør</th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {orders.map((o) => {
          const closed = o.status === 'levert' || o.status === 'avbrutt';
          return (
            <tr role="row" key={o.id}>
              <th scope="row" role="rowheader">
                <Link to={`/admin/ordre/${o.id}`} className="admin-table__customer">
                  {o.customerName}
                </Link>
                <span className="muted">{o.postalCode ?? 'Mangler postnummer'}</span>
              </th>
              <td role="cell" data-label="Henting">{when({ startsAt: o.pickupStartsAt, endsAt: o.pickupEndsAt })}</td>
              <td role="cell" data-label="Levering">{when({ startsAt: o.deliveryStartsAt, endsAt: o.deliveryEndsAt })}</td>
              <td role="cell" data-label="Status">
                <span className="status-tag" data-status={o.status}>
                  {ADMIN_STATUS_LABEL[o.status]}
                </span>
              </td>
              <td role="cell" data-label="Sjåfør">
                {closed ? (
                  <span className="muted">{o.driverName ?? 'Ingen'}</span>
                ) : (
                  <AssignDriver
                    orderId={o.id}
                    driverId={o.driverId}
                    driverName={o.driverName}
                    customerName={o.customerName}
                    drivers={drivers}
                    onAssigned={(driverId) => onAssigned(o.id, driverId)}
                    compact
                  />
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
    </div>
  );
}
