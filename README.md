# @unfloned/deepkit-next

> **Status: Prototype / WIP.** Runtime reflection, ORM, DI and HTTP controllers work today. Class-identity across Next.js server-entry bundles is still a known rough edge — see [Status](#status).

Run [Deepkit](https://deepkit.io) inside a Next.js app without giving up the Next.js router, RSC or server actions. Webpack mode only. Turbopack is not supported yet (see [below](#turbopack)).

This is the missing counterpart to [`@deepkit/vite`](https://github.com/deepkit/deepkit-framework/tree/master/packages/vite) and [`@deepkit/bun`](https://github.com/deepkit/deepkit-framework/tree/master/packages/bun). Issues [deepkit/deepkit-framework#203](https://github.com/deepkit/deepkit-framework/issues/203) and [#583](https://github.com/deepkit/deepkit-framework/issues/583) have been open for years; this package shows that a small (~50 LOC) pre-loader is enough to bridge the two worlds.

## How it works

```
.ts / .tsx source  →  DeepkitLoader (pre-loader)  →  Next.js SWC  →  JS bundle
```

1. Webpack rule with `enforce: 'pre'` runs our loader before Next.js' built-in SWC loader.
2. The loader calls `DeepkitLoader.transform()` from `@deepkit/type-compiler`, which runs the `ReflectionTransformer` over the TypeScript AST.
3. The transformer serializes every `interface` / `type` / `class` shape as data, and rewrites calls like `typeOf<User>()`, `validate<User>()`, `cast<User>()` to embed the type tree inline.
4. The result is still TypeScript with injected `__type` metadata. SWC handles the rest (TSX → JS, RSC directives, etc.).
5. At runtime `@deepkit/type` reads the `__type` metadata and powers validation, casting, reflection, ORM, RPC.

Same concept as `@deepkit/vite`, but wired into Webpack's loader pipeline instead of Vite's `transform` hook.

## Install

```bash
npm install @unfloned/deepkit-next \
  @deepkit/app @deepkit/http @deepkit/injector @deepkit/rpc \
  @deepkit/type-compiler ws
```

## Quick start

**`next.config.ts`**
```ts
import type { NextConfig } from 'next';
import { withDeepkit } from '@unfloned/deepkit-next';

const config: NextConfig = {
    reactStrictMode: true,
};

export default withDeepkit(config);
```

Run with:
```bash
next dev --webpack
```

That enables runtime reflection. For ORM, DI and HTTP controllers, add an `instrumentation.ts`, an app definition, and a catch-all route. See [`example/`](./example/) for a working minimal app.

## What works

| Feature | Status |
|---|---|
| Runtime reflection (`typeOf<T>()`, `ReflectionClass`, `validate<T>()`, `cast<T>()`) | ✅ |
| Deepkit ORM (SQLite, auto-migrate from `class User { id: number & PrimaryKey; ... }`) | ✅ |
| Dependency Injection (`app.get(UserService)`) | ✅ |
| HTTP controllers with `@http.GET` / `@http.POST` via catch-all Route Handler | ✅ |
| Server Actions calling Deepkit services | ✅ |
| Cross-file `class` entity imports | ⚠️ works with caveat (see [Entity gotcha](#entity-gotcha)) |
| WebSocket RPC via custom server | 🚧 code exists, not yet tested end-to-end |
| Turbopack | ❌ not possible today (see [below](#turbopack)) |

Live-verified in the example app:

```
GET  /api/hello?name=World     → {"message":"Hello, World!","ts":"..."}
POST /api/echo                 → {"received":"hey","repeated":["hey","hey","hey"]}
POST /api/users                → {"id":1,"email":"you@example.com","name":"You","createdAt":"..."}
```

## Entity gotcha

Deepkit resolves type references through Webpack's module graph. A plain `interface` imported with `import type` is stripped before bundling, so the referenced type file never reaches the loader and `typeOf<User>()` resolves to `never`.

Workaround: export entities as `class` with default values, not `interface`. Classes are value imports, Webpack runs them through our loader, and cross-file type resolution works.

```ts
// entities/user.ts
import { Email, MinLength, PrimaryKey, AutoIncrement } from '@deepkit/type';

export class User {
    id: number & PrimaryKey & AutoIncrement = 0;
    email: string & Email = '';
    name: string & MinLength<3> = '';
    createdAt: Date = new Date();
}
```

The default values matter for two reasons: they keep TypeScript happy in strict mode, and they prevent ORM cast errors when an `AutoIncrement` field is omitted in an insert payload.

## Subpath exports

| Export | Purpose |
|---|---|
| `@unfloned/deepkit-next` | `withDeepkit`, `defineDeepkitApp`, bridge helpers |
| `@unfloned/deepkit-next/instrumentation` | `registerDeepkitApp` — call from `instrumentation.ts` |
| `@unfloned/deepkit-next/api-route` | `GET`, `POST`, ... — re-export in `app/api/[[...path]]/route.ts` |
| `@unfloned/deepkit-next/server` | `createDeepkitServer` — custom Node server for WebSocket RPC |
| `@unfloned/deepkit-next/bridge` | `bridgeRequestToDeepkit`, `getGlobalDeepkitApp` |

## Example

`example/` is a Next.js 16 App Router app that uses every feature end-to-end: runtime reflection on the root page, ORM + DI on `/users`, and HTTP controllers at `/api/*`.

```bash
cd example
npm install
npm run dev
open http://localhost:3000
```

## Turbopack

Webpack mode only for now. Turbopack is written in Rust and does not expose a TypeScript transformer hook compatible with Deepkit's compiler API. Supporting it requires one of:

- A Rust port of the Deepkit transformer (months of work, requires re-implementing type resolution).
- A Turbopack custom-transform plugin that shells out to a Node side-car running `ts.transform` (slower, but functional).
- Upstream Turbopack changes exposing a proper TypeScript transformer API.

Phase 2 work. Not blocking.

## Status

- [x] Study `@deepkit/vite` source
- [x] Locate `DeepkitLoader` in `@deepkit/type-compiler` — don't reinvent the wheel
- [x] Build loader + `withDeepkit()` wrapper
- [x] Runtime reflection: `typeOf`, `ReflectionClass`, `validate`, `cast`
- [x] Inline `interface` entity proven
- [x] Cross-file `class` entity import
- [x] Deepkit ORM integration (SQLite)
- [x] Server Action calling a Deepkit DI-managed service
- [ ] Fix Webpack class-identity across server-entry bundles (see [Known issues](#known-issues))
- [ ] Smoke tests à la `@deepkit/vite` `tests/case1`
- [ ] Turbopack support (phase 2)
- [ ] PR upstream to the Deepkit repo

## Known issues

**Class identity across server-entry bundles.** Next.js bundles `instrumentation.ts` and every server-component entry separately. Each bundle gets its own copy of `UserService` and `User` classes. The DI container registered in instrumentation sees `UserService_A`; a page that asks `app.get(UserService)` references `UserService_B` and fails with `ServiceNotFoundError`.

Two candidate fixes:
- Switch the example to the custom server (`server.ts`, `@unfloned/deepkit-next/server`) which runs as a single Node process without per-entry webpack splits. This should sidestep the problem entirely and unlocks WebSocket RPC along the way.
- Tune Webpack `splitChunks` / module IDs to share Deepkit-touched user modules across entries.

**Validation error → 400 instead of 500.** The HTTP bridge currently returns 500 when Deepkit's validation rejects a payload. The validation message is correct in the log, only the status code is wrong. Cosmetic.

## License

MIT.
