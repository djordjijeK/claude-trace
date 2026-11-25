import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
    plugins: [react()],
    server: {
        proxy: { "/graphql": `http://localhost:${process.env.SERVER_PORT ?? 8080}` },
    },
});
