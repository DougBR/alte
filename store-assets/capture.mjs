// Makes the store images from the real app, in every language, into store-assets/images/<lang>/.
// Players and results are made up: only the online match talks to a server, the local one.
//
//   npm run server                        (in another terminal)
//   npm run images:store                  every language
//   npm run images:store -- en ar         only these

import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { preview } from "vite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const captions = JSON.parse(readFileSync(join(root, "store-assets/captions.json"), "utf8"));
const languages = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(captions);

const SIZES = {
  iphone: { width: 1320, height: 2868, screen: { width: 390, height: 780 } },
  ipad: { width: 2064, height: 2752, screen: { width: 700, height: 840 } },
  play: { width: 1080, height: 1920, screen: { width: 390, height: 640 } },
};
const LOOK = {
  online: { page: "#2b4bff", text: "#fff" },
  infinite: { page: "#ff6f61", text: "#10143a", dark: true },
  ranking: { page: "#10143a", text: "#fff" },
  win: { page: "#2b4bff", text: "#fff" },
  history: { page: "#e8ecff", text: "#10143a" },
};
const NICKNAMES = [["Lua", "🦜"], ["Kiko 7", "🐆"], ["Mia", "🦊"], ["Tomás", "🐊"], ["Yuki", "🐢"], ["Noor", "🎸"], ["Max", "🤖"], ["Bela", "🦩"], ["Omar", "⚽"], ["Zoe", "🥥"]];

const DAY = 24 * 60 * 60 * 1000;
const game = (id, daysAgo, result, delta, moves, more) => ({ id, at: Date.now() - daysAgo * DAY - 1e6, you: "O", first: "O", variant: "classic", result, delta, moves, ...more });
const HISTORY = [
  game("a", 0, "win", 14, [4, 0, 2, 6, 3, 5, 1, 8, 7], { kind: "online", opponent: { name: "Lua", avatar: "🦜" } }),
  game("b", 0, "win", 8, [0, 4, 1, 3, 2], { kind: "bot", level: "middle" }),
  game("c", 1, "draw", 5, [4, 0, 2, 6, 3, 5, 1, 7, 8], { kind: "bot", level: "super" }),
  game("d", 1, "loss", -9, [0, 4, 8, 2, 1, 6], { kind: "bot", level: "high" }),
  game("e", 2, "win", 11, [4, 1, 0, 8, 6, 2, 3], { kind: "online", opponent: { name: "Yuki", avatar: "🐢" } }),
];
const ME = { token: "demo", id: "me", name: "Leo", avatar: "🦥", rating: 1342 };

const ranking = () => {
  const players = NICKNAMES.map(([name, avatar], index) => ({
    id: name, name, avatar, rating: 1588 - index * 41, points: 1588 - index * 41, wins: 96 - index * 7, draws: 21 - index, losses: 12 + index * 2,
  }));
  players.splice(2, 0, { ...ME, rating: 1521, points: 1521, wins: 84, draws: 19, losses: 15 });
  return { total: players.length, players: players.map((player, index) => ({ ...player, rank: index + 1 })), me: null };
};

execFileSync("npx", ["vite", "build", "--mode", "development", "--outDir", "build/capture", "--logLevel", "error"], { cwd: root, stdio: "inherit" });
const server = await preview({ root, build: { outDir: "build/capture" }, preview: { port: 4174, strictPort: true } });
const URL = "http://localhost:4174/";
const browser = await chromium.launch();

async function open(language, { dark = false, stored = {}, mock = true } = {}) {
  const context = await browser.newContext({ viewport: SIZES.iphone.screen, deviceScaleFactor: 3, serviceWorkers: "block", reducedMotion: "reduce" });
  await context.addInitScript(([entries]) => {
    for (const [key, value] of Object.entries(entries)) localStorage[`velha:${key}`] ??= JSON.stringify(value);
  }, [{ settings: { language, theme: dark ? "dark" : "light", ...stored.settings }, ...(stored.account && { account: stored.account }), ...(stored.games && { games: stored.games }) }]);
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  if (mock) {
    await page.route("**/api/**", (route) => {
      const path = new globalThis.URL(route.request().url()).pathname;
      const body = path === "/api/ranking" ? { ...ranking(), me: ranking().players[2] } : { player: ME, results: [] };
      return route.fulfill({ json: body, headers: { "Access-Control-Allow-Origin": "*" } });
    });
  }
  return page;
}

const cells = (page) => page.locator(".cells button");
const over = (page) => page.locator(".status[data-result]").count();
const settle = (page) => page.waitForTimeout(400);

async function signUp(page, language, name, avatar) {
  await page.goto(`${URL}#/perfil`);
  await page.locator(".profile-form input[maxlength]").fill(name);
  await page.locator(".avatars label").nth(avatar).click();
  await page.locator(".profile-form .primary").click();
  await page.waitForFunction(() => JSON.parse(localStorage["velha:account"] ?? "null")?.token);
}
const deleteProfile = (page) =>
  page.evaluate(() => fetch("http://localhost:4100/api/me", { method: "DELETE", headers: { Authorization: `Bearer ${JSON.parse(localStorage["velha:account"]).token}` } }));

/** Each one leaves the screen ready and hands it to `take`. */
const SCREENS = {
  async online(language, take) {
    const pages = [await open(language, { mock: false }), await open(language, { mock: false })];
    // Nicknames are unique, and a run that was cut short leaves its own behind.
    const tag = Math.floor(Math.random() * 9000 + 1000);
    try {
      await signUp(pages[0], language, `Leo ${tag}`, 2);
      await signUp(pages[1], language, `Lua ${tag}`, 0);
      await pages[0].goto(`${URL}#/online`);
      await pages[0].locator(".lobby > .button").nth(1).click();
      const code = await pages[0].locator(".room-code").innerText();
      await pages[1].goto(`${URL}#/online/${code}`);
      for (const page of pages) await page.locator(".board").waitFor();
      for (const cell of [4, 0, 2, 6]) {
        const before = await pages[0].locator(".piece").count();
        // Only the click of whoever's turn it is counts.
        for (const page of pages) await cells(page).nth(cell).click({ force: true });
        for (const page of pages) await page.waitForFunction((count) => document.querySelectorAll(".piece").length > count, before);
      }
      await settle(pages[0]);
      await pages[1].getByRole("button", { name: "🔥" }).click();
      await pages[0].waitForTimeout(250);
      await pages[0].evaluate((tag) => {
        document.querySelector(".toaster")?.remove();
        const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (texts.nextNode()) texts.currentNode.data = texts.currentNode.data.replace(` ${tag}`, "");
      }, tag);
      await take(pages[0]);
    } finally {
      for (const page of pages) await deleteProfile(page).catch(() => {});
    }
  },
  async infinite(language, take) {
    const page = await open(language, { dark: true, stored: { settings: { variant: "infinite" }, account: ME } });
    await page.goto(`${URL}#/amigo`);
    await cells(page).first().waitFor();
    for (const key of "5139274") await page.keyboard.press(key);
    await settle(page);
    await take(page);
  },
  async ranking(language, take) {
    const page = await open(language, { stored: { account: ME } });
    await page.goto(`${URL}#/ranking`);
    await page.locator(".rank-row[data-me]").waitFor();
    await settle(page);
    await take(page);
  },
  async win(language, take) {
    const page = await open(language, { stored: { account: ME, games: HISTORY } });
    await page.goto(`${URL}#/bot`);
    for (let round = 0; round < 30; round++) {
      while (!(await over(page))) {
        const free = page.locator('.cells button[aria-disabled="false"]');
        if (await free.count()) await free.first().click({ force: true, timeout: 500 }).catch(() => {});
        await page.waitForTimeout(60);
      }
      if ((await page.locator(".status").getAttribute("data-result")) === "win") break;
      await page.locator(".button.primary").first().click();
      await page.waitForTimeout(100);
    }
    await page.locator(".toast").first().waitFor({ state: "detached" }).catch(() => {});
    await settle(page);
    await take(page);
  },
  async history(language, take) {
    const page = await open(language, { stored: { account: ME, games: HISTORY } });
    await page.goto(`${URL}#/historico`);
    await page.locator("summary").first().click();
    await settle(page);
    await take(page);
  },
};

async function compose(page, language, look, caption, size, screenshot, path) {
  await page.setViewportSize({ width: size.width / 2, height: size.height / 2 });
  await page.evaluate(([language, look, caption, image, ratio]) => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    document.body.innerHTML = `<main><h1></h1><img></main>`;
    document.querySelector("h1").textContent = caption;
    document.querySelector("img").src = image;
    const style = document.createElement("style");
    style.textContent = `
      body { background: ${look.page}; overflow: hidden; }
      main { height: 100vh; display: flex; flex-direction: column; align-items: center; }
      h1 { flex: none; height: 21vh; display: grid; place-items: center; text-align: center; width: 88vw; color: ${look.text};
        font-size: min(7.6vw, 4.9vh); line-height: 1.12; }
      h1:is(:lang(ar), :lang(hi)) { font-size: min(8.4vw, 5.4vh); line-height: 1.35; }
      h1:lang(zh) { font-size: min(9vw, 5.8vh); }
      img { height: 75vh; aspect-ratio: ${ratio}; border-radius: 3.2vh; border: .7vh solid #10143a; box-shadow: 0 0 0 .15vh #ffffff40; }`;
    document.head.append(style);
  }, [language, look, caption, `data:image/png;base64,${screenshot.toString("base64")}`, size.screen.width / size.screen.height]);
  await page.evaluate(() => Promise.all([document.fonts.ready, document.querySelector("img").decode()]));
  // Google Play refuses transparency; screenshots without it have none.
  await page.screenshot({ path });
  const fits = await page.evaluate(() => document.querySelector("h1").scrollHeight <= innerHeight * 0.21 + 1 && document.querySelector("img").getBoundingClientRect().right <= innerWidth);
  if (!fits) throw new Error(`${path}: does not fit`);
}

async function language(code) {
  const composer = await (await browser.newContext({ deviceScaleFactor: 2, serviceWorkers: "block" })).newPage();
  await composer.goto(URL);
  for (const [index, [name, prepare]] of Object.entries(SCREENS).entries()) {
    await prepare(code, async (page) => {
      for (const [device, size] of Object.entries(SIZES)) {
        await page.setViewportSize(size.screen);
        await page.waitForTimeout(120);
        const folder = join(root, "store-assets/images", code, device);
        mkdirSync(folder, { recursive: true });
        await compose(composer, code, LOOK[name], captions[code][name], size, await page.screenshot(), join(folder, `${index + 1}-${name}.png`));
      }
      await page.context().close();
    }).catch((error) => { throw new Error(`${code} ${name}: ${error.message}`); });
  }
  console.log("✓", code);
}

async function featureGraphic() {
  const page = await (await browser.newContext({ viewport: { width: 1024, height: 500 }, serviceWorkers: "block" })).newPage();
  await page.goto(URL);
  await page.evaluate((logo) => {
    document.body.innerHTML = `<main>${logo}<h1 lang="pt">Velha</h1></main>`;
    const style = document.createElement("style");
    style.textContent = `body { background: #2b4bff; } main { height: 500px; display: flex; align-items: center; justify-content: center; gap: 12px; }
      svg { width: 330px; } h1 { color: #fff; font-size: 150px; letter-spacing: -.06em; }`;
    document.head.append(style);
  }, readFileSync(join(root, "public/favicon.svg"), "utf8"));
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(root, "store-assets/images/feature-graphic.png") });
  await page.setViewportSize({ width: 512, height: 512 });
  // The store rounds the corners itself.
  await page.evaluate((logo) => { document.body.innerHTML = logo.replace('rx="116"', ""); document.querySelector("svg").style.cssText = "display:block;width:512px"; }, readFileSync(join(root, "public/favicon.svg"), "utf8"));
  await page.screenshot({ path: join(root, "store-assets/images/icon.png") });
}

const results = await Promise.allSettled([...languages.map(language), featureGraphic()]);
await browser.close();
server.httpServer.close();
const failures = results.filter(({ status }) => status === "rejected");
for (const { reason } of failures) console.error("✗", reason.message);
process.exit(failures.length ? 1 : 0);
