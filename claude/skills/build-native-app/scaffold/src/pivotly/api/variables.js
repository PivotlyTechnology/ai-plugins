// Pivotly environment variables (native-apps reference §10.6; variables-secrets reference §10.2;
// D-116). Claim: variable.view, checked in the X-App-Slug context (every request carries it). Only an active
// `env` variable is returned, in any scope; a secret, an inactive or an unknown slug answers 404. The value comes
// back in clear to every user whose role holds variable.view: never read a secret this way (a secret is used by
// a script the app calls, F7). Slugs are platform-wide, so the app's own start with its slug (<app_slug>-<name>).
import { get, seg, isPreview } from '../bridge';
import { PREVIEW } from '../preview';

/** GET /v3/variables/{slug} → the value, a string. Throws the PivotlyError on 403, 404 and any other failure. */
export async function getVariable(slug) {
  if (isPreview()) return PREVIEW.variables?.[slug] ?? '';
  const body = await get(`/v3/variables/${seg(slug)}`);
  return body?.data?.value ?? '';
}
