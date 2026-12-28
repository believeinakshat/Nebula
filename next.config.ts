import type { NextConfig } from "next";

// Set by `npm run export`, when Sila becomes a folder inside another website.
const path = process.env.SITE_PATH;
const site = path ? "" : "https://believeinakshat.vercel.app";

const nextConfig: NextConfig = {
  output: "export",
  ...(path && { basePath: path }),
  env: {
    NEXT_PUBLIC_HOME: path ? "/#project-sila" : site,
    NEXT_PUBLIC_MADE: `${site}/made/index.html#sila`,
    NEXT_PUBLIC_SELF: path ? `${path}/index.html` : "/",
  },
};

export default nextConfig;
