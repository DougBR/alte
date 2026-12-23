import Choice from "../components/Choice.jsx";
import DemoBoard from "../components/DemoBoard.jsx";
import { t } from "../i18n/index.js";
import { hasServer } from "../lib/api.js";
import { playSound } from "../lib/feedback.js";
import { account, games, ratingOf } from "../lib/player.js";
import { statsOf, tierOf } from "../lib/progress.js";
import { go } from "../lib/route.js";
import { change, settings } from "../lib/settings.js";
import { BOT_AVATAR } from "../../shared/players.js";
import { LEVELS } from "../../shared/bot.js";
import { VARIANTS } from "../../shared/rules.js";

const start = (path) => () => {
  playSound("tap");
  go(path);
};

export default function Home() {
  const { variant, level } = settings.use();
  const me = account.use();
  const history = games.use();
  const rating = ratingOf(me, history);
  const tier = tierOf(rating);
  const { streak } = statsOf(history);

  return (
    <div className="home">
      <div className="hero">
        <div>
          <h1 lang="pt">Velha</h1>
          {t("tagline") && <p>{t("tagline")}</p>}
        </div>
        <DemoBoard />
      </div>

      <div className="menu">
        {(me || history.length > 0) && (
          <a className="player-strip" href="#/perfil">
            <span aria-hidden="true">{me?.avatar ?? tier.icon}</span>
            <strong>{me?.name ?? t("guest")}</strong>
            <span>{rating} · {t(`tier.${tier.id}`)}{streak > 1 && ` · ${t("streak", { n: streak })}`}</span>
          </a>
        )}

        <Choice
          label={t("mode")}
          options={VARIANTS.map((value) => ({ value, label: t(`variant.${value}`) }))}
          value={variant}
          onChange={(value) => change({ variant: value })}
        />
        <p className="rules">{t(`rules.${variant}`)}</p>

        <Choice
          label={t("botLevel")}
          options={LEVELS.map((value) => ({ value, label: t(`level.${value}`), icon: BOT_AVATAR[value] }))}
          value={level}
          onChange={(value) => change({ level: value })}
        />
        <button type="button" className="button primary big" onClick={start("bot")}>{t("playBot")}</button>
        <div className="pair">
          <button type="button" className="button big" onClick={start("amigo")}>
            {t("withFriend")} <small>{t("sameDevice")}</small>
          </button>
          <button type="button" className="button big" onClick={start("online")}>
            {t("online")} <small>{t(hasServer ? "forRanking" : "soon")}</small>
          </button>
        </div>
      </div>
    </div>
  );
}
