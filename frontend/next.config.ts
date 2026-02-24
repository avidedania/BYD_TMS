import type { NextConfig } from "next";
import path from "path";
import { fileURLToPath } from "url";

// Config lives in frontend/ — use its directory so Turbopack resolves next/package.json (fixes Netlify)
const getConfigDir = () => {
  if (typeof __dirname !== "undefined") return __dirname;
  try {
    return path.dirname(fileURLToPath(import.meta.url));
  } catch {
    return process.cwd();
  }
};

const nextConfig: NextConfig = {
  turbopack: {
    root: path.resolve(getConfigDir()),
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
