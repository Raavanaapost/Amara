// The Amara API as a Netlify Function, answering under the site's base path.
import { apiFunction } from '../../api/server.mjs';

export default apiFunction({ basePath: '__BASE_PATH__', appUrl: '__APP_URL__' });

export const config = { path: '__BASE_PATH__/api/*' };
