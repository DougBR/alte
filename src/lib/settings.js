import { createStored } from "./storage.js";

export const settings = createStored("velha:settings", {
  sound: true,
  haptics: true,
  theme: "auto",
  language: "auto",
  variant: "classic",
  level: "low",
});

export const change = (patch) => settings.set((current) => ({ ...current, ...patch }));

const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
export const isDark = () => (settings.get().theme === "auto" ? systemDark.matches : settings.get().theme === "dark");
export const onSystemThemeChange = (listener) => {
  systemDark.addEventListener("change", listener);
  return () => systemDark.removeEventListener("change", listener);
};
