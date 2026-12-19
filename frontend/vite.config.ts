import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const base = env.VITE_APP_BASE_PATH || (mode === "production" ? "/curovox/" : "/");
  const devPort = Number(env.VITE_DEV_PORT || 5173);
  const backendTarget = env.VITE_DEV_BACKEND_URL || "http://localhost:5000";

  if (!Number.isInteger(devPort) || devPort < 1 || devPort > 65535) {
    throw new Error("VITE_DEV_PORT must be an integer between 1 and 65535.");
  }

  return {
    base,
    plugins: [react(), tailwindcss()],
    server: {
      port: devPort,
      host: "0.0.0.0",
      proxy: {
        "/api": { target: backendTarget, changeOrigin: true },
        "/audio": { target: backendTarget, changeOrigin: true },
        "/socket.io": { target: backendTarget, ws: true, changeOrigin: true },
      },
    },
  };
});
