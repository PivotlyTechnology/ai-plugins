// Signed-in user (native-apps reference §10.19). Called by the default layout (the user's name) and
// wherever the app's design shows or uses the signed-in user. Identity comes from /me, never from decoding the token (the token's sub/oid is not
// the platform user id). USER_NOT_IN_IAM means signed in but not provisioned: show a request-access
// state; do not ask for a new token.
import { get, isPreview, timeLimit } from '../bridge';
import { PREVIEW } from '../preview';

/** GET /v3/me → { id, email, displayName, username, status, notInIam }. */
export async function getMe() {
  if (isPreview()) return PREVIEW.me || { id: 'preview-user', email: null, displayName: 'Preview User', username: 'preview', status: 'active', notInIam: false };
  try {
    const body = await get('/v3/me', undefined, { signal: timeLimit() });
    return { ...body?.data, notInIam: false };
  } catch (error) {
    if (error.code === 'USER_NOT_IN_IAM') return { id: null, email: null, displayName: null, username: null, status: null, notInIam: true };
    throw error;
  }
}
