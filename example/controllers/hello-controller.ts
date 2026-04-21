import { http } from '@deepkit/http';
import type { HttpBody, HttpQuery } from '@deepkit/http';
import { UserService } from '../services/user-service';

interface EchoInput {
    message: string;
    times?: number;
}

export class HelloController {
    constructor(private userService: UserService) {}

    @http.GET('/hello')
    hello(name: HttpQuery<string> = 'world') {
        return { message: `Hello, ${name}!`, ts: new Date().toISOString() };
    }

    @http.POST('/echo')
    echo(body: HttpBody<EchoInput>) {
        return {
            received: body.message,
            repeated: Array.from(
                { length: body.times ?? 1 },
                () => body.message,
            ),
        };
    }

    @http.GET('/users')
    async listUsers() {
        return await this.userService.list();
    }

    @http.POST('/users')
    async createUser(body: HttpBody<{ email: string; name: string }>) {
        return await this.userService.create(body);
    }
}
