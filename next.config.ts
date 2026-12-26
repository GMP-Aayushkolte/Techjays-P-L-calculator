import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The commit this build came from (COMMIT_REF is set by Netlify), shown in the sign-in page's source.
  env: { BUILD_COMMIT: process.env.COMMIT_REF?.slice(0, 7) ?? "local" },
};

export default nextConfig;
