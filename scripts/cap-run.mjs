// Build + sync (+ run) a Capacitor native app against a selectable backend.
//
//   node scripts/cap-run.mjs <ios|android> [local|network|prod] [--no-run]
//
// Target selects the backend the bundled app talks to:
//   prod     (default) — the VITE_API_URL from .env.production.
//   local    — the backend on THIS machine. iOS simulator → http://localhost:4100,
//              Android emulator → http://10.0.2.2:4100 (its host alias).
//   network  — the backend at this Mac's LAN IP (http://<ip>:4100). Use for a
//              physical phone (USB or same Wi-Fi) on iOS or Android.
//
// npm shortcut:  npm run cap -- ios local   |   npm run cap -- android network
//
// The server must be running: npm run server

import { execFileSync } from "node:child_process";
import { networkInterfaces } from "node:os";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const API_PORT = 4100;

const args = process.argv.slice(2);
const platform = args.find((a) => a === "ios" || a === "android");
const target = args.find((a) => ["local", "network", "prod"].includes(a)) || "prod";
const noRun = args.includes("--no-run");

if (!platform) {
  console.error("Usage: node scripts/cap-run.mjs <ios|android> [local|network|prod] [--no-run]");
  process.exit(1);
}

function lanIp() {
  const ifaces = networkInterfaces();
  // Prefer en0 (typical Wi-Fi/Ethernet on macOS), else first non-internal IPv4.
  for (const name of ["en0", ...Object.keys(ifaces)]) {
    for (const a of ifaces[name] || []) {
      if (a.family === "IPv4" && !a.internal) return a.address;
    }
  }
  throw new Error("Could not detect a LAN IP address for the 'network' target.");
}

// Resolve the API base URL. `null` = leave VITE_API_URL to .env.production.
function apiUrl() {
  if (target === "prod") return null;
  if (target === "network") return `http://${lanIp()}:${API_PORT}`;
  // local:
  return platform === "android"
    ? `http://10.0.2.2:${API_PORT}` // Android emulator's alias for the host machine
    : `http://localhost:${API_PORT}`; // iOS simulator shares the host loopback
}

// For a physical Android device on the LAN, cleartext HTTP to the Mac's IP must be
// whitelisted in the network security config (localhost/10.0.2.2 are already allowed).
function ensureAndroidCleartext(ip) {
  const file = resolve(root, "android/app/src/main/res/xml/network_security_config.xml");
  let xml = readFileSync(file, "utf8");
  const line = `        <domain includeSubdomains="false">${ip}</domain> <!-- dev-lan-ip -->`;
  const stripped = xml.replace(/\n\s*<domain[^>]*>[^<]*<\/domain> <!-- dev-lan-ip -->/g, "");
  const next = stripped.replace(/(\n\s*<\/domain-config>)/, `\n${line}$1`);
  if (next !== xml) {
    writeFileSync(file, next);
    console.log(`• Allowed cleartext to ${ip} in network_security_config.xml`);
  }
}

const url = apiUrl();
console.log(`\n▸ platform=${platform}  target=${target}  API=${url ?? "(.env.production)"}\n`);

if (platform === "android" && target === "network") ensureAndroidCleartext(lanIp());

const run = (cmd, cmdArgs, env) =>
  execFileSync(cmd, cmdArgs, { cwd: root, stdio: "inherit", env: { ...process.env, ...env } });

// 1) Build web with the chosen API URL (VITE_API_URL in the env overrides .env.production).
run("npx", ["vite", "build"], url ? { VITE_API_URL: url } : {});
// 2) Copy web + regenerate native config.
run("npx", ["cap", "sync", platform], url ? { CAP_HTTP_SERVER: "true" } : {});
// 3) Launch on a chosen device/simulator (skip with --no-run).
if (!noRun) run("npx", ["cap", "run", platform, "--no-sync"]);
else console.log(`\n✓ Built & synced. Open in ${platform === "ios" ? "Xcode" : "Android Studio"} or run: npx cap run ${platform}\n`);
