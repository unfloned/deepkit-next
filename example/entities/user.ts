import { Email, MinLength, PrimaryKey, AutoIncrement } from '@deepkit/type';

export class User {
    id: number & PrimaryKey & AutoIncrement = 0;
    email: string & Email = '';
    name: string & MinLength<3> = '';
    createdAt: Date = new Date();
}
