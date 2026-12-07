import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    serverActions: {
      // Announcement graphics. The browser shrinks photos over 3.5 MB, and Vercel caps a request at 4.5 MB.
      bodySizeLimit: "4.4mb",
    },
  },
};

export default nextConfig;
