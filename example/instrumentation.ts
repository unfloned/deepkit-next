import { registerDeepkitApp } from '@unfloned/deepkit-next/instrumentation';
import app from './app/deepkit';

export async function register() {
    await registerDeepkitApp(app);
}
