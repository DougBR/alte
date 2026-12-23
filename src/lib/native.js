import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { StatusBar, Style } from "@capacitor/status-bar";
import { t } from "../i18n/index.js";
import { goHome, isHome } from "./route.js";

const WEB_URL = "https://dougbr.github.io/alte/";
const isNative = Capacitor.isNativePlatform();

export function startNative() {
  if (isNative) {
    App.addListener("backButton", () => (isHome() ? App.exitApp() : goHome()));
  } else if ("serviceWorker" in navigator && import.meta.env.PROD) {
    navigator.serviceWorker.register("./sw.js");
  }
}

export function paintStatusBar(dark) {
  if (isNative) StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {});
}

export const onReturnToApp = (listener) => {
  const check = () => document.visibilityState === "visible" && listener();
  document.addEventListener("visibilitychange", check);
  window.addEventListener("online", listener);
  return () => {
    document.removeEventListener("visibilitychange", check);
    window.removeEventListener("online", listener);
  };
};

/** Resolves to "shared", "copied", "cancelled" or "failed". */
export async function shareRoom(code) {
  const base = isNative ? WEB_URL : window.location.href.split("#")[0];
  const invite = { title: t("inviteTitle"), text: t("inviteText", { code }), url: `${base}#/online/${code}` };
  if (isNative || navigator.share) {
    try {
      await (isNative ? Share.share(invite) : navigator.share(invite));
      return "shared";
    } catch (error) {
      if (isNative || error.name === "AbortError") return "cancelled";
    }
  }
  return copy(`${invite.text} ${invite.url}`);
}

export const copy = (text) => navigator.clipboard.writeText(text).then(() => "copied", () => "failed");
