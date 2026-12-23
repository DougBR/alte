import Choice from "../components/Choice.jsx";
import DemoBoard from "../components/DemoBoard.jsx";
import { hasServer } from "../lib/api.js";
import { playSound } from "../lib/feedback.js";
import { LEVEL_NAMES } from "../lib/messages.js";
import { account, games, ratingOf } from "../lib/player.js";
import { statsOf, tierOf } from "../lib/progress.js";
import { go } from "../lib/route.js";
import { change, settings } from "../lib/settings.js";
import { BOT_AVATAR } from "../../shared/players.js";
import { LEVELS } from "../../shared/bot.js";

const VARIANTS = [
  { value: "classic", label: "Clássico", icon: "#️⃣" },
  { value: "infinite", label: "Infinito", icon: "♾️" },
];
const RULES = {
  classic: "Três em linha ganha. Tabuleiro cheio, deu velha.",
  infinite: "Só três peças por lado: a quarta apaga a mais antiga. Quase nunca dá velha.",
};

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
        <h1>Velha</h1>
        <DemoBoard />
      </div>

      <div className="menu">
        {(me || history.length > 0) && (
          <a className="player-strip" href="#/perfil">
            <span aria-hidden="true">{me?.avatar ?? tier.icon}</span>
            <strong>{me?.name ?? "Convidado"}</strong>
            <span>{rating} · {tier.name}{streak > 1 && ` · ${streak} seguidas ⚡`}</span>
          </a>
        )}

        <Choice label="Modo" options={VARIANTS} value={variant} onChange={(value) => change({ variant: value })} />
        <p className="rules">{RULES[variant]}</p>

        <Choice
          label="Nível do bot"
          options={LEVELS.map((value) => ({ value, label: LEVEL_NAMES[value], icon: BOT_AVATAR[value] }))}
          value={level}
          onChange={(value) => change({ level: value })}
        />
        <button type="button" className="button primary big" onClick={start("bot")}>Jogar contra o bot</button>
        <div className="pair">
          <button type="button" className="button big" onClick={start("amigo")}>
            Com amigo <small>no mesmo aparelho</small>
          </button>
          <button type="button" className="button big" onClick={start("online")}>
            Online <small>{hasServer ? "valendo ranking" : "em breve"}</small>
          </button>
        </div>
      </div>
    </div>
  );
}
