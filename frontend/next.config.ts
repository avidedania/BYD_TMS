import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Fix Turbopack inferring root as frontend/app on Netlify; root must be where next/package.json lives (frontend/)
  turbopack: {
    root: path.resolve(process.cwd()),
  },
  async redirects() {
    return [
      // Root → login (so / never 404s)
      { source: "/", destination: "/login", permanent: false },
      // Old employee dashboard URLs → contributor dashboard
      { source: "/employee_dashboard", destination: "/contributor_dashboard", permanent: true },
      { source: "/employee_dashboard/:path*", destination: "/contributor_dashboard/:path*", permanent: true },
    ];
  },
  // Ensure Node-builtin and CJS packages work in API routes
  serverExternalPackages: ["archiver"],
};

export default nextConfig;
