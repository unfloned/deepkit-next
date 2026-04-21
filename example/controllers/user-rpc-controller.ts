import { rpc } from '@deepkit/rpc';
import { UserService } from '../services/user-service';
import { User } from '../entities/user';

@rpc.controller('users')
export class UserRpcController {
    constructor(private userService: UserService) {}

    @rpc.action()
    async list(): Promise<User[]> {
        return this.userService.list();
    }

    @rpc.action()
    async create(email: string, name: string): Promise<User> {
        return this.userService.create({ email, name });
    }

    @rpc.action()
    async countByDomain(domain: string): Promise<number> {
        return this.userService.countByEmailDomain(domain);
    }
}
