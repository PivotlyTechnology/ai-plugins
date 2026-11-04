// Write transactions (native-apps reference §10.5). Requires transaction.view.
import { get, seg, isPreview } from '../bridge';
import { pollUntil } from './poll';

/** GET /v3/transactions/{id} → data { id, status, result, response (JSON text or null), … }. */
export async function getTransaction(id) {
  if (isPreview()) return { id, status: 'complete', result: 'success', response: null };
  const body = await get(`/v3/transactions/${seg(id)}`);
  return body?.data ?? null;
}

/**
 * Follow an asynchronous core-data-write (meta.tx_id) until status is complete. A `staged` transaction is
 * parked and nothing in this API runs it (§10.5): following stops and it is returned as is (status 'staged').
 */
export function followTransaction(id, opts) {
  return pollUntil(() => getTransaction(id), (t) => t?.status === 'complete' || t?.status === 'staged', opts);
}
