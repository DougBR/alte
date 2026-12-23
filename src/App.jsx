import { useEffect, useLayoutEffect } from "react";
import Toaster from "./components/Toaster.jsx";
import { applyLanguage, t } from "./i18n/index.js";
import { onReturnToApp, paintStatusBar } from "./lib/native.js";
import { sync } from "./lib/player.js";
import { useRoute } from "./lib/route.js";
import { change, isDark, onSystemThemeChange, settings } from "./lib/settings.js";
import DeviceMatch from "./screens/DeviceMatch.jsx";
import History from "./screens/History.jsx";
import Home from "./screens/Home.jsx";
import Online from "./screens/Online.jsx";
import Profile from "./screens/Profile.jsx";
import Ranking from "./screens/Ranking.jsx";

const TABS = [
  { path: "", label: "nav.play", icon: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14l6 6M20 14l-6 6" },
  { path: "ranking", label: "nav.ranking", icon: "M4 20v-7h5v7M9.500 20V5h5v15M15 20v-10h5v10" },
  { path: "historico", label: "nav.history", icon: "M12 7v5l3.500 2M4 12a8 8 0 1 0 2.500-5.800M4 4v4h4" },
  { path: "perfil", label: "nav.profile", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.500 20.500c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500" },
];
const MATCH_ROUTES = ["bot", "amigo", "online"];
const PAGE_COLOR = { true: "#0d1030", false: "#e8ecff" };

function useTheme() {
  const { theme } = settings.use();
  useEffect(() => {
    const paint = () => {
      const dark = isDark();
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      document.querySelector('meta[name="theme-color"]').content = PAGE_COLOR[dark];
      paintStatusBar(dark);
    };
    paint();
    return onSystemThemeChange(paint);
  }, [theme]);
}

function Screen({ route: [name, detail] }) {
  switch (name) {
    case "bot":
    case "amigo":
      return <DeviceMatch key={name} kind={name === "bot" ? "bot" : "local"} />;
    case "online":
      return <Online code={detail} />;
    case "ranking":
      return <Ranking />;
    case "historico":
      return <History />;
    case "perfil":
      return <Profile />;
    default:
      return <Home />;
  }
}

export default function App() {
  const route = useRoute();
  const { sound, language } = settings.use();
  const inMatch = MATCH_ROUTES.includes(route[0]);
  useTheme();
  useLayoutEffect(applyLanguage, [language]);

  useEffect(() => {
    sync();
    return onReturnToApp(sync);
  }, []);
  useEffect(() => window.scrollTo(0, 0), [route[0]]);

  return (
    <div className="app">
      <header className="top">
        {inMatch ? <a className="back" href="#/">{t("back")}</a> : <img className="logo" src="./favicon.svg" alt="" />}
        <button type="button" className="sound" aria-pressed={sound} onClick={() => change({ sound: !sound })}>
          {t(sound ? "soundOn" : "soundOff")}
        </button>
      </header>
      <main><Screen route={route} /></main>
      {!inMatch && (
        <nav aria-label={t("nav.main")}>
          {TABS.map(({ path, label, icon }) => (
            <a key={path} href={`#/${path}`} aria-current={route[0] === path ? "page" : undefined}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>
              {t(label)}
            </a>
          ))}
        </nav>
      )}
      <Toaster />
    </div>
  );
}
