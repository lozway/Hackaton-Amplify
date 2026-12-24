import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Inyecta la URL y la publishable key del backend al bundle del navegador.
  // Ambas son seguras en el cliente: la key solo otorga el rol del usuario y
  // la seguridad de datos la impone el row-level security de cada tabla.
  env: {
    AMPLIFY_BACKEND_URL: process.env.AMPLIFY_BACKEND_URL,
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
  },
};

export default nextConfig;
