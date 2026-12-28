import type { NextConfig } from "next";

// Set by `npm run export`, when Nebula becomes a folder inside another website.
const path = process.env.NEBULA_PATH;
const site = path ? "" : "https://believeinakshat.vercel.app";

const nextConfig: NextConfig = {
  output: "export",
  ...(path && { basePath: path }),
  env: {
    NEXT_PUBLIC_HOME: path ? "/#project-nebula" : site,
    NEXT_PUBLIC_MADE: `${site}/made/index.html#nebula`,
    NEXT_PUBLIC_SELF: path ? `${path}/index.html` : "/",
  },
};

export default nextConfig;
