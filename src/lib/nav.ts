import { resolve } from '$app/paths';

/** Link to a page of the app (works when the site is served from a sub-folder). */
export const link = (path: string): string => resolve(path as '/');
