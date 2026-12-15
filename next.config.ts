import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  images: {
    unoptimized: true,
  },
  exportPathMap: async () => ({
    '/': { page: '/' },
    '/transactions': { page: '/transactions' },
    '/recurring': { page: '/recurring' },
    '/notifications': { page: '/notifications' },
    '/settings': { page: '/settings' },
    '/insights': { page: '/insights' },
  }),
};

export default nextConfig;
