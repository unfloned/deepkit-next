import type { NextConfig } from 'next';
import { withDeepkit } from '@unfloned/deepkit-next';

const config: NextConfig = {
    reactStrictMode: true,
};

export default withDeepkit(config);
