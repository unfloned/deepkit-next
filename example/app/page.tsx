import { typeOf, ReflectionClass, validate, cast } from '@deepkit/type';
import { User } from '../entities/user';

export default function Home() {
    const type = typeOf<User>();

    let reflection: { name: string; kind: string }[] = [];
    let validationResult: unknown = null;
    let castResult: unknown = null;

    try {
        const rc = ReflectionClass.from<User>();
        reflection = rc.getProperties().map((p) => ({
            name: String(p.name),
            kind: p.type.kind + '',
        }));
    } catch (err) {
        reflection = [{ name: '(ReflectionClass failed)', kind: String(err) }];
    }

    try {
        validationResult = validate<User>({
            id: 1,
            email: 'nope',
            name: 'ab',
            createdAt: new Date(),
        });
    } catch (err) {
        validationResult = { error: String(err) };
    }

    try {
        castResult = cast<User>({
            id: '42',
            email: 'f@chio.studio',
            name: 'Florian',
            createdAt: '2026-04-15T10:00:00Z',
        });
    } catch (err) {
        castResult = { error: String(err) };
    }

    return (
        <main>
            <h1>Deepkit Runtime-Types in Next.js</h1>
            <p>
                <a href="/users">→ ORM-Demo mit echter SQLite-DB</a>
            </p>
            <p>
                Entity ist jetzt eine <code>class User</code> in einer separaten
                Datei <code>entities/user.ts</code> — wird normal per
                Value-Import geladen, Webpack schickt sie durch unseren Loader,
                Cross-File-Type-Resolution funktioniert.
            </p>

            <h2>typeOf&lt;User&gt;()</h2>
            <pre>{JSON.stringify({ kind: type.kind }, null, 2)}</pre>

            <h2>ReflectionClass.from&lt;User&gt;().getProperties()</h2>
            <pre>{JSON.stringify(reflection, null, 2)}</pre>

            <h2>
                validate&lt;User&gt;(&#123; email: 'nope', name: 'ab' &#125;)
            </h2>
            <pre>{JSON.stringify(validationResult, null, 2)}</pre>

            <h2>cast&lt;User&gt;() — string → number, ISO → Date</h2>
            <pre>{JSON.stringify(castResult, null, 2)}</pre>
        </main>
    );
}
