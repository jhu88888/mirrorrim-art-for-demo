import { copyFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { root, seedFile, defaultDbFile } from "./store.mjs";
if (!process.argv.includes("--yes")) {
  console.log(
    "请先停止服务。此操作会清空本地资料改动、文章改动、创作及充值记录。确认重置：npm run db:reset -- --yes",
  );
  process.exit(1);
}
await copyFile(seedFile, defaultDbFile);
await rm(resolve(root, "data/media"), { recursive: true, force: true });
console.log("已恢复 data/seed.json 中的演示数据。");
