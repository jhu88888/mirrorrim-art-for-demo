import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const root = fileURLToPath(new URL("../", import.meta.url));
export const seedFile = resolve(root, "data/seed.json");
export const defaultDbFile = resolve(root, "data/db.json");

export async function createStore(file = defaultDbFile) {
  await mkdir(dirname(file), { recursive: true });
  try {
    await readFile(file, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await writeFile(file, await readFile(seedFile));
  }
  // Fail visibly on invalid JSON; never silently overwrite someone's demo data.
  JSON.parse(await readFile(file, "utf8"));
  let queue = Promise.resolve();
  const read = async () => JSON.parse(await readFile(file, "utf8"));
  return {
    read: async () => {
      await queue;
      return read();
    },
    mutate(fn) {
      const task = queue.then(async () => {
        const db = await read();
        const result = await fn(db);
        await writeFile(`${file}.tmp`, JSON.stringify(db, null, 2) + "\n");
        await rename(`${file}.tmp`, file);
        return result;
      });
      queue = task.catch(() => {});
      return task;
    },
  };
}
