import { createServer } from "vite";
import { root } from "./store.mjs";
const server = await createServer({ root });
await server.listen();
server.printUrls();
