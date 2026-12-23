import { createApp } from "./app.js";
import { openStore } from "./store.js";

const port = Number(process.env.PORT ?? 4100);
const store = openStore(process.env.DATABASE_PATH ?? "velha.db");
const app = createApp(store, { trustProxy: process.env.TRUST_PROXY === "true" });

console.log(`Velha server on port ${await app.listen(port, "0.0.0.0")}`);

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, async () => {
    await app.close();
    store.close();
    process.exit(0);
  });
}
