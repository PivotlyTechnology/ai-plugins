// Pivotly environment variables (native-apps reference §10.8; variables-secrets reference §10.2;
// D-116). Claim: variable.view, on the app's services role (F40, D-303). Only an active
// `env` variable is returned, in any scope; a secret, an inactive or an unknown slug answers 404. The value comes
// back in clear to every user whose role holds variable.view: never read a secret this way (a secret is used by
// a script the app calls, F7). Slugs are platform-wide, so the app's own start with its slug (<app_slug>-<name>).
import { get, seg, isPreview } from '../bridge';
import { PREVIEW } from '../preview';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** GET /v3/variables/{slug} → the value, a string. Throws the PivotlyError on 403, 404 and any other failure. */
export async function getVariable(slug) {
  if (isPreview()) return PREVIEW.variables?.[slug] ?? '';
  const body = await get(`/v3/variables/${seg(slug)}`);
  return body?.data?.value ?? '';
}

/**
 * The id of the service account a run is made as, from its Pivotly variable <app_slug>-run-as-<name> (F7, F30, D-248,
 * D-348), read at each run. Unreadable, or not an id: throws, so the run is never made as the user instead.
 */
export async function getRunAsId(slug, what = 'This action') {
  const id = String(await getVariable(slug).catch((e) => { if (e?.status === 403 || e?.status === 404) return ''; throw e; })).trim();
  if (!UUID.test(id)) throw new Error(`${what} runs as a service account, but its id could not be read from the Pivotly variable ${slug} (missing, inactive or not an id, or you lack variable.view). Ask a Pivotly administrator to check it.`);
  return id;
}
