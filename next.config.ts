import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // SITE_URL: this site's own address, for links in emails. Netlify sets these for each build.
  // The commit this build came from (COMMIT_REF is set by Netlify), shown in the sign-in page's source.
  // LIVE_SITE: "yes" only for the production deploy.
  env: {
    LIVE_SITE: process.env.CONTEXT === "production" ? "yes" : "no",
    BUILD_COMMIT: process.env.COMMIT_REF?.slice(0, 7) ?? "local",
    SITE_URL: (process.env.CONTEXT === "production" ? process.env.URL : process.env.DEPLOY_PRIME_URL) ?? "",
  },
};

export default nextConfig;
