import { copyFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { root, seedFile, defaultDbFile } from "./store.mjs";
if (!process.argv.includes("--yes")) {
  console.log(
    "Stop the server first. This clears profile changes, posts, creations and payments. To confirm, run npm run db:reset -- --yes",
  );
  process.exit(1);
}
await copyFile(seedFile, defaultDbFile);
await rm(resolve(root, "data/media"), { recursive: true, force: true });
console.log("Restored demo data from data/seed.json.");
