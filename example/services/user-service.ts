import { Database } from '@deepkit/orm';
import { User } from '../entities/user';

export class UserService {
    constructor(private db: Database) {}

    async list(): Promise<User[]> {
        console.log('[userService.list] User.__type exists?', '__type' in User, 'classRef stored from:', (User as any).__moduleId ?? '?');
        try {
            const { ReflectionClass } = require('@deepkit/type');
            const rc = ReflectionClass.from(User);
            console.log('[userService.list] reflection primaries:', rc.getPrimaries().map((p: any) => p.name));
        } catch (e) { console.log('[userService.list] reflection FAIL:', String(e)); }
        return this.db.query(User).orderBy('createdAt', 'desc').find();
    }

    async create(data: { email: string; name: string }): Promise<User> {
        const user = new User();
        user.email = data.email;
        user.name = data.name;
        user.createdAt = new Date();
        await this.db.persist(user);
        return user;
    }

    async countByEmailDomain(domain: string): Promise<number> {
        const all = await this.db.query(User).find();
        return all.filter((u) => u.email.endsWith('@' + domain)).length;
    }
}
