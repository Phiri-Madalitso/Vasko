import { useId, useState } from 'react';
import { assignDriver } from '../../data/admin';
import type { AdminDriver } from '../../domain/admin';

type Props = {
  orderId: string;
  driverId: string | null;
  driverName: string | null;
  drivers: AdminDriver[];
  onAssigned: (driverId: string | null) => void;
  /** Who the order is for, so every select in a table has its own name for screen readers. */
  customerName?: string;
  /** Hide the visible label in tables, where the column header already says "Sjåfør". */
  compact?: boolean;
};

/**
 * Picks the driver for one order. Saving takes an explicit "Lagre": on Windows the arrow keys fire
 * change on a closed select, which would otherwise assign a driver on every key press.
 */
export function AssignDriver({ orderId, driverId, driverName, drivers, onAssigned, customerName, compact = false }: Props) {
  const id = useId();
  const [choice, setChoice] = useState(driverId ?? '');
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<'saved' | 'error' | null>(null);

  // Keep the current driver selectable even if the list of drivers failed to load.
  const options =
    driverId !== null && !drivers.some((d) => d.id === driverId)
      ? [...drivers, { id: driverId, name: driverName ?? 'Nåværende sjåfør', role: 'sjafor' as const }]
      : drivers;
  const changed = choice !== (driverId ?? '');

  const save = async () => {
    const next = choice === '' ? null : choice;
    setSaving(true);
    setResult(null);
    try {
      await assignDriver(orderId, next);
      setResult('saved');
      onAssigned(next);
    } catch {
      setResult('error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="assign">
      <label htmlFor={id} className={compact ? 'visually-hidden' : 'assign__label'}>
        {customerName ? `Sjåfør for ${customerName}` : 'Sjåfør'}
      </label>
      <div className="admin-inline">
        <select
          id={id}
          className="admin-select"
          value={choice}
          disabled={saving}
          onChange={(e) => {
            setChoice(e.target.value);
            setResult(null);
          }}
        >
          <option value="">Ikke tildelt</option>
          {options.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
              {d.role === 'admin' ? ' (admin)' : ''}
            </option>
          ))}
        </select>
        {changed && (
          <button type="button" className="admin-button admin-button--primary" disabled={saving} onClick={() => void save()}>
            {saving ? 'Lagrer …' : 'Lagre'}
          </button>
        )}
      </div>
      <span role="status" className={result === 'saved' ? 'muted' : 'visually-hidden'}>
        {result === 'saved' ? 'Lagret' : ''}
      </span>
      {result === 'error' && (
        <span className="error" role="alert">
          Sjåføren ble ikke lagret. Prøv igjen.
        </span>
      )}
    </div>
  );
}
