import * as path from 'path';
import type { NextConfig } from 'next';
import type { Configuration as WebpackConfig } from 'webpack';

export { defineDeepkitApp } from './app';
export type { DeepkitAppOptions, ResolvedDeepkitApp } from './app';
export {
    bridgeRequestToDeepkit,
    getGlobalDeepkitApp,
    setGlobalDeepkitApp,
} from './bridge';

export interface DeepkitNextOptions {
    include?: RegExp;
    exclude?: RegExp;
}

const DEFAULT_INCLUDE = /\.(ts|tsx)$/;
const DEFAULT_EXCLUDE = /node_modules/;

const DEFAULT_SERVER_EXTERNAL_PACKAGES = [
    '@unfloned/deepkit-next',
    '@deepkit/app',
    '@deepkit/broker',
    '@deepkit/bson',
    '@deepkit/core',
    '@deepkit/event',
    '@deepkit/filesystem',
    '@deepkit/http',
    '@deepkit/injector',
    '@deepkit/logger',
    '@deepkit/mongo',
    '@deepkit/mysql',
    '@deepkit/orm',
    '@deepkit/postgres',
    '@deepkit/rpc',
    '@deepkit/sql',
    '@deepkit/sqlite',
    '@deepkit/stopwatch',
    '@deepkit/template',
    '@deepkit/type',
    '@deepkit/type-compiler',
    '@deepkit/workflow',
    'formidable',
    'ws',
    'pirates',
    'abstract-syntax-tree',
    'reflect-metadata',
];

export function withDeepkit(
    nextConfig: NextConfig = {},
    options: DeepkitNextOptions = {},
): NextConfig {
    const userWebpack = nextConfig.webpack;
    const existingExternals = nextConfig.serverExternalPackages ?? [];
    const serverExternalPackages = Array.from(
        new Set([...existingExternals, ...DEFAULT_SERVER_EXTERNAL_PACKAGES]),
    );

    return {
        ...nextConfig,
        serverExternalPackages,
        webpack(config: WebpackConfig, ctx) {
            const loaderPath = path.resolve(__dirname, 'loader.js');

            config.module = config.module || {};
            config.module.rules = config.module.rules || [];

            config.module.rules.unshift({
                test: options.include ?? DEFAULT_INCLUDE,
                exclude: options.exclude ?? DEFAULT_EXCLUDE,
                enforce: 'pre',
                use: [{ loader: loaderPath }],
            });

            // Server-side: externalize all deepkit + ws packages so webpack
            // does not try to bundle them (avoids node: scheme + pirates
            // errors from @deepkit/template's optimize-tsx).
            if (ctx.isServer) {
                const externalizeFn = (
                    data: { request?: string },
                    callback: (err?: unknown, result?: string) => void,
                ) => {
                    const req = data.request ?? '';
                    if (DEFAULT_SERVER_EXTERNAL_PACKAGES.some((p) => req === p || req.startsWith(p + '/'))) {
                        return callback(undefined, 'commonjs ' + req);
                    }
                    callback();
                };
                const existing = config.externals;
                if (Array.isArray(existing)) {
                    existing.push(externalizeFn as any);
                } else {
                    config.externals = [existing, externalizeFn].filter(Boolean) as any;
                }
            }

            if (typeof userWebpack === 'function') {
                return userWebpack(config, ctx);
            }
            return config;
        },
    };
}

export default withDeepkit;
