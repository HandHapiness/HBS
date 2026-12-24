/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  reactStrictMode: false,
  devIndicators: false,
  compress: true,
  poweredByHeader: false,
  experimental: {
    optimizePackageImports: ["framer-motion", "@react-three/drei"],
  },
  turbopack: {
    rules: {
      "*.glsl": { loaders: ["raw-loader", "glslify-loader"], as: "*.js" },
      "*.vs": { loaders: ["raw-loader", "glslify-loader"], as: "*.js" },
      "*.fs": { loaders: ["raw-loader", "glslify-loader"], as: "*.js" },
      "*.vert": { loaders: ["raw-loader", "glslify-loader"], as: "*.js" },
      "*.frag": { loaders: ["raw-loader", "glslify-loader"], as: "*.js" },
    },
  },
  webpack: (config, { dev }) => {
    config.module.rules.push({
      test: /\.(glsl|vs|fs|vert|frag)$/,
      use: ['raw-loader', 'glslify-loader'],
    });
    if (dev) {
      config.watchOptions = {
        ...config.watchOptions,
        ignored: ['**/node_modules/**', '**/.next/**', '**/backend/**', '**/public/**'],
      };
    }
    return config;
  },
};

export default nextConfig;
