import { revalidatePath } from 'next/cache';
import { getService } from '../../lib/deepkit';
import { UserService } from '../../services/user-service';
import { User } from '../../entities/user';

console.log('[page] User.__type exists?', '__type' in User, 'keys:', Object.keys(User));
console.log('[page] User.__type JSON (first 200):', JSON.stringify((User as any).__type).slice(0, 200));

export const dynamic = 'force-dynamic';

async function createUser(formData: FormData) {
    'use server';
    const userService = await getService(UserService);
    await userService.create({
        email: String(formData.get('email') ?? ''),
        name: String(formData.get('name') ?? ''),
    });
    revalidatePath('/users');
}

export default async function UsersPage() {
    const userService = await getService(UserService);
    const users = await userService.list();
    const chioCount = await userService.countByEmailDomain('chio.studio');

    return (
        <main>
            <h1>Users — über Deepkit DI</h1>
            <p>
                Diese Seite holt einen <code>UserService</code> aus dem
                Deepkit-DI-Container (<code>app.get(UserService)</code>). Die
                Service-Klasse bekommt <code>Database</code> injected — beides
                wurde beim App-Start in <code>instrumentation.ts</code>{' '}
                registriert.
            </p>

            <h2>userService.list()</h2>
            <pre>{JSON.stringify(users, null, 2)}</pre>

            <h2>userService.countByEmailDomain("chio.studio")</h2>
            <pre>{JSON.stringify(chioCount)}</pre>

            <h2>Neuen User anlegen (via UserService.create)</h2>
            <form
                action={createUser}
                style={{ display: 'grid', gap: '.5rem', maxWidth: 300 }}
            >
                <label>
                    Email
                    <br />
                    <input
                        name="email"
                        type="email"
                        required
                        style={{ width: '100%' }}
                    />
                </label>
                <label>
                    Name
                    <br />
                    <input
                        name="name"
                        type="text"
                        required
                        minLength={3}
                        style={{ width: '100%' }}
                    />
                </label>
                <button type="submit">Anlegen</button>
            </form>

            <p style={{ marginTop: '2rem', fontSize: '.9em', color: '#666' }}>
                <a href="/">← zurück zur Type-Reflection-Demo</a>
            </p>
        </main>
    );
}
