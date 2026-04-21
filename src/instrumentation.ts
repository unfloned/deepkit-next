import type { ResolvedDeepkitApp } from './app';
import { setGlobalDeepkitApp } from './bridge';

/**
 * Register a Deepkit App with Next.js' instrumentation hook. The user's
 * `instrumentation.ts` looks like:
 *
 *     import { registerDeepkitApp } from '@deepkit/next/instrumentation';
 *     import app from './app/deepkit';
 *
 *     export async function register() {
 *         await registerDeepkitApp(app);
 *     }
 *
 * This pattern keeps the dependency wiring in user code so Next.js' own
 * TypeScript pipeline handles the import — avoiding fragile fs-based
 * resolution of a TS file from within our package.
 */
export async function registerDeepkitApp(app: ResolvedDeepkitApp): Promise<void> {
    if (process.env.NEXT_RUNTIME !== 'nodejs') return;
    await app.bootstrap();
    setGlobalDeepkitApp(app);
    // eslint-disable-next-line no-console
    console.log('[@deepkit/next] Deepkit App bootstrapped');
}
