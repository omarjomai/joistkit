import type { LogAction } from '@app/contracts';
import { useQuery } from '@tanstack/react-query';
import { client, unwrap } from '../api/client';
import { ErrorText, PageTitle } from '../components/ui';

const ACTION_LABELS: Record<LogAction, string> = { created: 'Created', updated: 'Updated', deleted: 'Deleted' };

const formatTime = (iso: string): string => new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

export function ActivityLogPage() {
  const log = useQuery({ queryKey: ['activity-log'], queryFn: async () => unwrap(await client.GET('/api/activity-log')).items });

  return (
    <>
      <PageTitle>Activity</PageTitle>
      <ErrorText error={log.error} />
      {log.data && log.data.length === 0 && <p className="text-slate-600">No activity yet.</p>}
      {log.data && log.data.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th>When</th>
              <th>By</th>
              <th>Action</th>
              <th>Volunteer</th>
              <th>Changes</th>
            </tr>
          </thead>
          <tbody>
            {log.data.map((entry) => (
              <tr key={entry.id}>
                <td className="whitespace-nowrap">{formatTime(entry.at)}</td>
                <td>{entry.actorName}</td>
                <td>{ACTION_LABELS[entry.action]}</td>
                <td>{entry.volunteerName}</td>
                <td>
                  {entry.action === 'updated' && (
                    <ul className="space-y-0.5">
                      {entry.changes.map((c) => (
                        <li key={c.field}>
                          {c.field}: {c.from ?? '—'} → {c.to ?? '—'}
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
