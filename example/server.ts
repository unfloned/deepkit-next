import { createDeepkitServer } from '@unfloned/deepkit-next/server';
import app from './app/deepkit';

createDeepkitServer({ app }).catch((err) => {
    // eslint-disable-next-line no-console
    console.error('[server] failed to start:', err);
    process.exit(1);
});
