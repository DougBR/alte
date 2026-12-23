// Builds the signed app to send to a store, into build/:
//
//   npm run build:store -- ios       build/App.ipa
//   npm run build:store -- android   build/velha.aab
//
// The keys stay outside the repo, in ~/.velha-signing (or VELHA_SIGNING).
// Raise the build number (CURRENT_PROJECT_VERSION / versionCode) before each upload.

import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const keys = process.env.VELHA_SIGNING ?? join(homedir(), ".velha-signing");
const out = join(root, "build");
const platform = process.argv[2];

const run = (command, args, options) => execFileSync(command, args, { cwd: root, stdio: "inherit", ...options });
const read = (command, args) => execFileSync(command, args, { encoding: "utf8" });

function android() {
  const password = readFileSync(join(keys, "android-password.txt"), "utf8");
  run("./gradlew", ["bundleRelease", "-q"], {
    cwd: join(root, "android"),
    env: { ...process.env, VELHA_KEYSTORE: join(keys, "velha-upload.jks"), VELHA_KEYSTORE_PASSWORD: password },
  });
  copyFileSync(join(root, "android/app/build/outputs/bundle/release/app-release.aab"), join(out, "velha.aab"));
}

function ios() {
  const profile = join(keys, "velha.mobileprovision");
  const details = read("security", ["cms", "-D", "-i", profile]);
  const uuid = details.match(/<key>UUID<\/key>\s*<string>([^<]+)/)[1];
  const team = details.match(/<key>TeamIdentifier<\/key>\s*<array>\s*<string>([^<]+)/)[1];
  const profiles = join(homedir(), "Library/Developer/Xcode/UserData/Provisioning Profiles");
  mkdirSync(profiles, { recursive: true });
  copyFileSync(profile, join(profiles, `${uuid}.mobileprovision`));

  // A keychain that exists only during the build, so the user's own is left alone.
  const keychain = join(out, "velha.keychain-db");
  const bundle = join(out, "certificate.p12");
  const password = "build-only";
  const before = read("security", ["list-keychains", "-d", "user"]).match(/"[^"]+"/g).map((path) => path.slice(1, -1));
  const security = (...args) => execFileSync("security", args, { stdio: ["ignore", "ignore", "inherit"] });
  rmSync(keychain, { force: true });
  try {
    const pem = join(out, "certificate.pem");
    run("openssl", ["x509", "-inform", "DER", "-in", join(keys, "ios-distribution.cer"), "-out", pem]);
    run("/usr/bin/openssl", ["pkcs12", "-export", "-inkey", join(keys, "ios-distribution.key"), "-in", pem, "-out", bundle, "-passout", `pass:${password}`]);
    security("create-keychain", "-p", password, keychain);
    security("set-keychain-settings", "-t", "3600", keychain);
    security("unlock-keychain", "-p", password, keychain);
    security("import", bundle, "-k", keychain, "-P", password, "-T", "/usr/bin/codesign");
    security("set-key-partition-list", "-S", "apple-tool:,apple:", "-s", "-k", password, keychain);
    security("list-keychains", "-d", "user", "-s", keychain, ...before);

    const archive = join(out, "App.xcarchive");
    const options = join(out, "ExportOptions.plist");
    run("xcodebuild", [
      "-workspace", "ios/App/App.xcworkspace", "-scheme", "App", "-configuration", "Release", "-quiet",
      "-destination", "generic/platform=iOS", "-archivePath", archive, "CODE_SIGNING_ALLOWED=NO", "archive",
    ]);
    writeFileSync(options, JSON.stringify({
      method: "app-store-connect", destination: "export", signingStyle: "manual", teamID: team,
      signingCertificate: "Apple Distribution", provisioningProfiles: { "io.github.dougbr.alte": uuid }, uploadSymbols: true,
    }));
    run("plutil", ["-convert", "xml1", options]);
    run("xcodebuild", ["-exportArchive", "-quiet", "-archivePath", archive, "-exportOptionsPlist", options, "-exportPath", out]);
  } finally {
    security("list-keychains", "-d", "user", "-s", ...before);
    try {
      security("delete-keychain", keychain);
    } catch {
      // it was never created
    }
    rmSync(bundle, { force: true });
  }
}

const build = { ios, android }[platform];
if (!build) throw new Error("Usage: npm run build:store -- ios|android");
mkdirSync(out, { recursive: true });
run("npx", ["vite", "build"]);
run("npx", ["cap", "sync", platform]);
build();
console.log(`\n✓ ${platform === "ios" ? "build/App.ipa" : "build/velha.aab"}`);
