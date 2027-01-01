import type { NextConfig } from "next";

const nextConfig: NextConfig = {
   serverExternalPackages: ["pg"],
   // Nothing here is for search engines or for other websites to show in a frame.
   headers: async () => [{
      source: "/:path*",
      headers: [
         { key: "X-Robots-Tag", value: "noindex" },
         { key: "X-Frame-Options", value: "DENY" },
         { key: "Referrer-Policy", value: "same-origin" },
      ],
   }],
};

export default nextConfig;
