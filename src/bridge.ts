import { HttpKernel, RequestBuilder } from '@deepkit/http';
import type { ResolvedDeepkitApp } from './app';

/**
 * Internal: map a Next.js / WHATWG Fetch Request into Deepkit's HttpKernel
 * and convert the resulting MemoryHttpResponse back into a Fetch Response.
 *
 * The caller is responsible for looking up the ResolvedDeepkitApp (typically
 * via a globalThis singleton populated by the instrumentation hook or custom
 * server factory).
 */
export async function bridgeRequestToDeepkit(
    req: Request,
    resolved: ResolvedDeepkitApp,
    apiPrefix = '/api',
): Promise<Response> {
    await resolved.bootstrap();
    const kernel = resolved.app.get(HttpKernel);

    const url = new URL(req.url);
    let pathname = url.pathname;
    if (apiPrefix && pathname.startsWith(apiPrefix)) {
        pathname = pathname.slice(apiPrefix.length) || '/';
    }

    const builder = new RequestBuilder(pathname + (url.search || ''), req.method);

    const headers: Record<string, string> = {};
    req.headers.forEach((value, key) => {
        headers[key] = value;
    });

    let bodyBuffer: Buffer | undefined;
    if (req.method !== 'GET' && req.method !== 'HEAD') {
        bodyBuffer = Buffer.from(await req.arrayBuffer());
        if (bodyBuffer.byteLength > 0) {
            builder.body(bodyBuffer);
            delete headers['content-length'];
        } else {
            bodyBuffer = undefined;
        }
    }
    builder.headers({ ...headers, ...(builder as any)._headers });

    // Pre-populate request.body so the router's body-parser takes the cached
    // path. Without this the synthetic IncomingMessage hangs in formidable's
    // stream reader.
    const builderAny = builder as any;
    const originalBuild = builderAny.build.bind(builder);
    builderAny.build = () => {
        const r = originalBuild();
        if (bodyBuffer) (r as any).body = bodyBuffer;
        return r;
    };

    const memResp = await kernel.request(builder);

    const resHeaders = new Headers();
    for (const [name, value] of Object.entries(memResp.headers)) {
        if (value === undefined) continue;
        if (Array.isArray(value)) {
            for (const v of value) resHeaders.append(name, v);
        } else {
            resHeaders.set(name, String(value));
        }
    }

    return new Response(memResp.body, {
        status: memResp.statusCode ?? 200,
        headers: resHeaders,
    });
}

declare global {
    // eslint-disable-next-line no-var
    var __deepkitNextApp: ResolvedDeepkitApp | undefined;
}

export function getGlobalDeepkitApp(): ResolvedDeepkitApp {
    if (!globalThis.__deepkitNextApp) {
        throw new Error(
            '[@deepkit/next] No Deepkit App registered yet. ' +
                'Make sure your instrumentation.ts (or custom server) imports and bootstraps `app/deepkit`.',
        );
    }
    return globalThis.__deepkitNextApp;
}

export function setGlobalDeepkitApp(resolved: ResolvedDeepkitApp): void {
    globalThis.__deepkitNextApp = resolved;
}
