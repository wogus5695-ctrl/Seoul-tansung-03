import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    // Strictly block search indexing on Vercel Preview deployments only.
    // Never applied when VERCEL_ENV === 'production'.
    if (process.env.VERCEL_ENV === "preview") {
      return [
        {
          source: "/:path*",
          headers: [
            {
              key: "X-Robots-Tag",
              value: "noindex, nofollow, noarchive",
            },
          ],
        },
      ];
    }
    return [];
  },
};

export default nextConfig;
