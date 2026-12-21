import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { createApi } from "./server/api.mjs";
const localApi = {
  name: "local-json-api",
  async configureServer(server) {
    server.middlewares.use(await createApi());
  },
};
export default defineConfig({
  plugins: [localApi, react()],
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
});
