import { defineConfig } from "vite";
declare const process: { env: Record<string, string | undefined> };
// The match server shares the page's address, so a join link is all a friend needs.
export default defineConfig({
  server: {
    proxy: {
      "/ws/match": {
        target: "ws://127.0.0.1:" + (process.env.BITE_BLITZ_MATCH_PORT ?? 8767),
        ws: true,
      },
    },
  },
});
