import { defineDeepkitApp } from '@unfloned/deepkit-next';
import { Database } from '@deepkit/orm';
import { SQLiteDatabaseAdapter } from '@deepkit/sqlite';
import { User } from '../entities/user';
import { UserService } from '../services/user-service';
import { HelloController } from '../controllers/hello-controller';
import { UserRpcController } from '../controllers/user-rpc-controller';

export default defineDeepkitApp({
    providers: [
        {
            provide: Database,
            useFactory: () =>
                new Database(new SQLiteDatabaseAdapter('./dev.sqlite'), [User]),
        },
        UserService,
    ],
    controllers: [HelloController],
    rpcControllers: [UserRpcController],
    onBootstrap: async (app) => {
        // eslint-disable-next-line no-console
        console.log('[deepkit] User.__type exists?', '__type' in User, 'keys:', Object.keys(User));
        console.log('[deepkit] User.__type FULL:', JSON.stringify((User as any).__type));
        try {
            const { ReflectionClass } = require('@deepkit/type');
            const rc = ReflectionClass.from(User);
            console.log('[deepkit] Reflection ok, primaries:', rc.getPrimaries().map((p: any) => p.name));
        } catch (e) { console.log('[deepkit] Reflection FAIL:', String(e)); }
        const db = app.get(Database);
        await db.migrate();
        // eslint-disable-next-line no-console
        console.log('[deepkit] DB migrated');
    },
});
