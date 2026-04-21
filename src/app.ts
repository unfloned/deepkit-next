import { App, RootModuleDefinition } from '@deepkit/app';
import { HttpModule } from '@deepkit/http';
import { InjectorContext } from '@deepkit/injector';
import { RpcKernel } from '@deepkit/rpc';

export interface DeepkitAppOptions extends RootModuleDefinition {
    /** Classes to register as RPC controllers. Requires `@rpc.controller('path')` on the class. Reachable via WebSocket when createDeepkitServer is used. */
    rpcControllers?: Array<new (...args: any[]) => any>;
    /** Called once after the App has been instantiated, before the server accepts requests. Use this for DB migrations or seed data. */
    onBootstrap?: (app: App<any>) => void | Promise<void>;
}

export interface ResolvedDeepkitApp {
    readonly app: App<any>;
    readonly options: DeepkitAppOptions;
    bootstrap(): Promise<App<any>>;
    getRpcKernel(): RpcKernel;
}

export function defineDeepkitApp(options: DeepkitAppOptions): ResolvedDeepkitApp {
    const { rpcControllers, onBootstrap, imports, providers, ...rest } = options;
    const mergedImports = [new HttpModule(), ...(imports ?? [])];

    const hasRpc = rpcControllers && rpcControllers.length > 0;
    const mergedProviders = [
        ...(providers ?? []),
        ...(hasRpc
            ? [
                  ...rpcControllers.map((ctrl) => ({ provide: ctrl, scope: 'rpc' as const })),
                  {
                      provide: RpcKernel,
                      useFactory: (injector: InjectorContext) => {
                          const kernel = new RpcKernel(injector);
                          for (const ctrl of rpcControllers) {
                              kernel.registerController(ctrl);
                          }
                          return kernel;
                      },
                  },
              ]
            : []),
    ];

    const app = new App({ ...rest, imports: mergedImports, providers: mergedProviders });

    let bootstrapped = false;
    let bootstrapPromise: Promise<App<any>> | undefined;

    return {
        app,
        options,
        getRpcKernel: () => {
            if (!hasRpc) {
                throw new Error(
                    '[@deepkit/next] RpcKernel is only available when defineDeepkitApp({ rpcControllers: [...] }) is set.',
                );
            }
            return app.get(RpcKernel);
        },
        async bootstrap() {
            if (bootstrapped) return app;
            if (bootstrapPromise) return bootstrapPromise;
            bootstrapPromise = (async () => {
                if (onBootstrap) await onBootstrap(app);
                bootstrapped = true;
                return app;
            })();
            return bootstrapPromise;
        },
    };
}
