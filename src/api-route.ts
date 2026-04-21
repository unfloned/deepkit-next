import { bridgeRequestToDeepkit, getGlobalDeepkitApp } from './bridge';

/**
 * Drop-in Next.js route handlers for a catch-all API route.
 *
 * Usage:
 *   // app/api/[[...path]]/route.ts
 *   export { GET, POST, PUT, DELETE, PATCH, OPTIONS } from '@deepkit/next/api-route';
 */

export const dynamic = 'force-dynamic';

const handle = (req: Request) => bridgeRequestToDeepkit(req, getGlobalDeepkitApp());

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const DELETE = handle;
export const PATCH = handle;
export const OPTIONS = handle;
