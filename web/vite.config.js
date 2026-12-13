import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// API calls are forwarded to the Python backend, so the browser never needs CORS
const api = process.env.ANISONG_API || "http://127.0.0.1:8000";

export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/search": api, "/songs": api, "/similar": api } },
});
