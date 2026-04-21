import { createServer, IncomingMessage, ServerResponse } from 'http';
import type { Duplex } from 'stream';
import { RpcKernel } from '@deepkit/rpc';
import { WebSocketServer } from 'ws';
import type { ResolvedDeepkitApp } from './app';
import { bridgeRequestToDeepkit, setGlobalDeepkitApp } from './bridge';

export interface CreateDeepkitServerOptions {
    app: ResolvedDeepkitApp;
    /** Next.js dev mode (enables hot reload). Default: process.env.NODE_ENV !== 'production' */
    dev?: boolean;
    /** Port to listen on. Default: process.env.PORT ?? 3000 */
    port?: number;
    /** Hostname to bind. Default: '0.0.0.0' */
    hostname?: string;
    /** Directory of the Next.js project. Default: process.cwd() */
    dir?: string;
    /** URL prefix Deepkit HTTP-controllers are mounted under. Default: '/api' */
    apiPrefix?: string;
    /** URL path WebSocket-RPC listens on. Default: '/_rpc' */
    rpcPath?: string;
    /** Enable WebSocket-based RPC. Default: true if rpcControllers were registered. */
    enableRpc?: boolean;
}

/**
 * Boot a Next.js app behind a Node HTTP server with optional Deepkit
 * WebSocket RPC attached to the same port. Call this from your `server.ts`.
 *
 *     import { createDeepkitServer } from '@deepkit/next/server';
 *     import app from './app/deepkit';
 *     createDeepkitServer({ app });
 */
export async function createDeepkitServer(
    options: CreateDeepkitServerOptions,
): Promise<{ close: () => Promise<void> }> {
    const {
        app,
        dev = process.env.NODE_ENV !== 'production',
        port = Number(process.env.PORT) || 3000,
        hostname = '0.0.0.0',
        dir = process.cwd(),
        apiPrefix = '/api',
        rpcPath = '/_rpc',
    } = options;

    const enableRpc =
        options.enableRpc ?? (app.options.rpcControllers?.length ?? 0) > 0;

    // Bootstrap the Deepkit App once.
    await app.bootstrap();
    setGlobalDeepkitApp(app);

    // Load Next.js lazily so this package works even if consumers don't use it.
    const next = (await import('next')).default;
    const nextApp = next({ dev, dir, hostname, port });
    await nextApp.prepare();
    const handle = nextApp.getRequestHandler();
    const upgradeHandler = nextApp.getUpgradeHandler?.();

    const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
        try {
            const url = req.url ?? '/';
            if (url.startsWith(apiPrefix + '/') || url === apiPrefix) {
                const resp = await bridgeRequestToDeepkit(
                    await incomingMessageToFetchRequest(req),
                    app,
                    apiPrefix,
                );
                await writeFetchResponse(resp, res);
                return;
            }
            return handle(req, res);
        } catch (err) {
            // eslint-disable-next-line no-console
            console.error('[@deepkit/next] request failed:', err);
            if (!res.headersSent) {
                res.statusCode = 500;
                res.setHeader('content-type', 'text/plain');
                res.end('Internal Server Error');
            }
        }
    });

    if (enableRpc) {
        const rpcKernel = app.getRpcKernel();
        const wss = new WebSocketServer({ noServer: true });

        server.on('upgrade', (req, socket: Duplex, head) => {
            const url = req.url ?? '';
            if (url === rpcPath || url.startsWith(rpcPath + '?')) {
                wss.handleUpgrade(req, socket, head, (ws) => {
                    const connection = rpcKernel.createConnection({
                        writeBinary(message) {
                            ws.send(message);
                        },
                        close() {
                            ws.close();
                        },
                        bufferedAmount(): number {
                            return ws.bufferedAmount;
                        },
                        clientAddress(): string {
                            return req.socket.remoteAddress ?? '';
                        },
                    });
                    ws.on('message', (message: Buffer | ArrayBuffer | Buffer[]) => {
                        connection.feed(toUint8Array(message));
                    });
                    ws.on('error', (err) => connection.close(err));
                    ws.on('close', () => connection.close());
                });
            } else if (upgradeHandler) {
                upgradeHandler(req, socket, head);
            } else {
                socket.destroy();
            }
        });
    }

    await new Promise<void>((resolve) => server.listen(port, hostname, resolve));
    // eslint-disable-next-line no-console
    console.log(
        `[@deepkit/next] ready on http://${hostname}:${port}${enableRpc ? ` (RPC on ws://${hostname}:${port}${rpcPath})` : ''}`,
    );

    return {
        close: async () => {
            await nextApp.close();
            await new Promise<void>((resolve, reject) =>
                server.close((err) => (err ? reject(err) : resolve())),
            );
        },
    };
}

function toUint8Array(data: Buffer | ArrayBuffer | Buffer[]): Uint8Array {
    if (Array.isArray(data)) return Buffer.concat(data);
    if (data instanceof ArrayBuffer) return new Uint8Array(data);
    return data;
}

async function incomingMessageToFetchRequest(req: IncomingMessage): Promise<Request> {
    const proto = (req.headers['x-forwarded-proto'] as string) ?? 'http';
    const host = req.headers.host ?? 'localhost';
    const url = new URL(req.url ?? '/', `${proto}://${host}`);

    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
        if (value === undefined) continue;
        if (Array.isArray(value)) {
            for (const v of value) headers.append(key, v);
        } else {
            headers.set(key, String(value));
        }
    }

    let body: ArrayBuffer | undefined;
    if (req.method !== 'GET' && req.method !== 'HEAD') {
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(chunk as Buffer);
        if (chunks.length) body = Buffer.concat(chunks).buffer as ArrayBuffer;
    }

    return new Request(url, {
        method: req.method,
        headers,
        body: body as any,
    });
}

async function writeFetchResponse(resp: Response, res: ServerResponse): Promise<void> {
    res.statusCode = resp.status;
    resp.headers.forEach((value, key) => res.setHeader(key, value));
    const buf = Buffer.from(await resp.arrayBuffer());
    res.end(buf);
}
