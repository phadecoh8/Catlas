import type {
  NextConfig,
} from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  outputFileTracingIncludes: {
    '/api/assistant/chat': [
      '../api/src/modules/assistant/knowledge/**/*.md',
    ],
  },
};

export default nextConfig;
