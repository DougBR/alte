import { useSyncExternalStore } from "react";

const subscribe = (listener) => {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
};
const current = () => window.location.hash.replace(/^#\/?/, "");

export const useRoute = () => useSyncExternalStore(subscribe, current).split("/");
export const go = (path) => (window.location.hash = `#/${path}`);
export const goHome = () => go("");
export const isHome = () => current() === "";
