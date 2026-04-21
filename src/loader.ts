import {
    DeepkitLoader,
    declarationTransformer,
    ReflectionTransformer,
    Cache,
} from '@deepkit/type-compiler';
import * as ts from 'typescript';
import type { LoaderContext } from 'webpack';

let sharedLoader: DeepkitLoader | undefined;
function getLoader(): DeepkitLoader {
    if (!sharedLoader) sharedLoader = new DeepkitLoader();
    return sharedLoader;
}

const sharedCache = new Cache();
const reflectionTransformer: ts.CustomTransformerFactory = (context) =>
    new ReflectionTransformer(context, sharedCache).withReflection({
        reflection: 'default',
    });

function fullTranspile(source: string, fileName: string): string {
    const out = ts.transpileModule(source, {
        compilerOptions: {
            target: ts.ScriptTarget.ES2022,
            module: ts.ModuleKind.ESNext,
            moduleResolution: ts.ModuleResolutionKind.Bundler,
            experimentalDecorators: true,
            emitDecoratorMetadata: true,
            esModuleInterop: true,
            allowSyntheticDefaultImports: true,
            jsx: ts.JsxEmit.Preserve,
        },
        fileName,
        transformers: {
            before: [reflectionTransformer],
            after: [declarationTransformer],
        } as any,
    });
    return out.outputText;
}

export default function deepkitWebpackLoader(
    this: LoaderContext<unknown>,
    source: string,
): string {
    const callback = this.async();
    try {
        // Use full transpile only for files containing decorator syntax that SWC
        // in Next.js cannot handle (controllers/services with @rpc.action, @http.GET).
        // Everything else (entities with pure type annotations, .tsx with JSX+RSC)
        // goes through the light AST transform, so SWC sees normal TS/TSX.
        const hasDecorator = /^\s*@[A-Za-z_]/m.test(source) || /\n\s*@[A-Za-z_]/m.test(source);
        const useFull = hasDecorator && !this.resourcePath.endsWith('.tsx');
        const result = useFull
            ? fullTranspile(source, this.resourcePath)
            : getLoader().transform(source, this.resourcePath);
        // eslint-disable-next-line no-console
        console.log(
            `[deepkit-next] ${useFull ? 'full' : 'ast '} ${this.resourcePath} in=${source.length} out=${result.length}`,
        );
        callback(null, result);
    } catch (err) {
        // eslint-disable-next-line no-console
        console.error(`[deepkit-next] FAIL ${this.resourcePath}:`, err);
        callback(err as Error);
    }
    return '';
}

module.exports = deepkitWebpackLoader;
module.exports.default = deepkitWebpackLoader;
