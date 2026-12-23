import { DurableObject } from "cloudflare:workers";
import { createApp } from "./app.js";
import { openStore } from "./store.js";

/** The whole server: one object that holds the database and the matches being played. */
export class Velha extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.app = createApp(openStore(ctx.storage), { turnMs: env.TURN_MS });
  }

  fetch(request) {
    return this.app(request);
  }
}

export default {
  fetch: (request, env) => env.VELHA.get(env.VELHA.idFromName("velha")).fetch(request),
};
