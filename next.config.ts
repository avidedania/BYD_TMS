import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // Old employee dashboard URLs → contributor dashboard
      { source: "/employee_dashboard", destination: "/contributor_dashboard", permanent: true },
      { source: "/employee_dashboard/:path*", destination: "/contributor_dashboard/:path*", permanent: true },
    ];
  },
  // Ensure Node-builtin and CJS packages work in API routes
  serverExternalPackages: ["archiver"],
};

export default nextConfig;
