import { getGlobalDeepkitApp } from '@unfloned/deepkit-next';

/** Get a service from the singleton Deepkit App. */
export async function getService<T>(
    token: abstract new (...args: any[]) => T,
): Promise<T> {
    const resolved = getGlobalDeepkitApp();
    await resolved.bootstrap();
    return resolved.app.get(token);
}
