/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import {execSync} from "child_process";
import {defineConfig} from "vite";

const commitHash = execSync("git rev-parse --short HEAD").toString().trim();

export default defineConfig({
    plugins: [react(), tailwindcss()],
    define: {
        __COMMIT_HASH__: JSON.stringify(commitHash),
    },
    test: {
        environment: "jsdom",
        setupFiles: ["./src/test/setup.ts"],
    },
});
