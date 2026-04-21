import { Database } from '@deepkit/orm';
import { SQLiteDatabaseAdapter } from '@deepkit/sqlite';
import { User } from '../entities/user';

let dbSingleton: Database | undefined;
let migrated = false;

export async function getDb(): Promise<Database> {
    if (!dbSingleton) {
        dbSingleton = new Database(new SQLiteDatabaseAdapter('./dev.sqlite'), [User]);
    }
    if (!migrated) {
        await dbSingleton.migrate();
        migrated = true;
    }
    return dbSingleton;
}
