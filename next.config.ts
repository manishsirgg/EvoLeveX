import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [{ source: '/15-rules-every-grown-man-should-live-by', destination: '/daily/15-rules-every-grown-man-should-live-by', permanent: true }];
  },
  experimental: {
    // Includes multipart overhead while the editor enforces a 5 MB image limit.
    serverActions: { bodySizeLimit: '6mb' },
  },
};

export default nextConfig;
