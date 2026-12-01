import withBundleAnalyzer from "@next/bundle-analyzer";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  output: "standalone",

  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048],
    minimumCacheTTL: 60 * 60 * 24 * 365,
    unoptimized: false,
  },

  // Vowel Lab lives in its own repo (github.com/gabe-husain/vowel-lab) and is built by GitHub Pages.
  // /vowel-lab/* is proxied there, so every push to that repo shows up here with nothing copied.
  async redirects() {
    return [
      { source: "/vowel-lab", destination: "/vowel-lab/index.html", permanent: false },
      // Onset Log (github.com/gabe-husain/onset-log) runs on its own origin so no other page on this
      // site can read its on-device storage. Redirect (never rewrite/proxy) to keep that isolation.
      { source: "/onset", destination: "https://onset-log.vercel.app", permanent: false },
      { source: "/onset/:path*", destination: "https://onset-log.vercel.app", permanent: false },
    ];
  },

  async rewrites() {
    return [{ source: "/vowel-lab/:path*", destination: "https://gabe-husain.github.io/vowel-lab/:path*" }];
  },

  async headers() {
    return [
      {
        source: "/:all*(svg|jpg|png|webp|avif)",
        locale: false,
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, stale-while-revalidate=31536000",
          },
          {
            key: "Vary",
            value: "Accept",
          },
        ],
      },
      {
        source: "/fonts/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/sounds/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/_next/static/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },

  webpack: (config, { dev, isServer }) => {
    if (!dev && !isServer) {
      // Inline small assets
      config.module.rules.push({
        test: /\.(png|jpg|gif|webp|avif|woff2)$/,
        type: "asset",
        parser: {
          dataUrlCondition: {
            maxSize: 8 * 1024, // 8kb
          },
        },
      });

      // Optimize SVGs
      config.module.rules.push({
        test: /\.svg$/,
        use: [
          {
            loader: "@svgr/webpack",
            options: {
              svgo: true,
              svgoConfig: {
                plugins: [
                  {
                    name: "preset-default",
                    params: {
                      overrides: {
                        removeViewBox: false,
                      },
                    },
                  },
                ],
              },
            },
          },
        ],
      });

      // Configure code splitting
      config.optimization.splitChunks = {
        chunks: "all",
        minSize: 20000,
        maxSize: 244000,
        minChunks: 1,
        maxAsyncRequests: 30,
        maxInitialRequests: 30,
        cacheGroups: {
          default: false,
          vendors: false,
          commons: {
            name: "commons",
            chunks: "initial",
            minChunks: 2,
            priority: 10,
          },
          lib: {
            test(module) {
              return module.size() > 160000;
            },
            name(module) {
              return `lib-${module.libIdent({ context: process.cwd() })}`;
            },
            chunks: "all",
            priority: 30,
            minChunks: 1,
            reuseExistingChunk: true,
          },
        },
      };
    }

    return config;
  },
};

export default withBundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
})(nextConfig);
