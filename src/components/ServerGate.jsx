import { t } from "../i18n/index.js";
import { hasServer } from "../lib/api.js";
import { account, signUp } from "../lib/player.js";
import { toast } from "../lib/toast.js";
import { go } from "../lib/route.js";
import ProfileForm from "./ProfileForm.jsx";

export function NoServer({ children }) {
  return (
    <div className="empty">
      <span aria-hidden="true">📡</span>
      <p>{children}</p>
      <button type="button" className="button primary" onClick={() => go("bot")}>{t("playBot")}</button>
    </div>
  );
}

export function SignUp({ reason }) {
  async function save(name, avatar) {
    await signUp(name, avatar);
    toast({ icon: avatar, title: t("welcome", { name }), tone: "good" });
  }
  return (
    <section className="card">
      <h2>{t("chooseNickname")}</h2>
      <p>{reason}</p>
      <ProfileForm action={t("signUp")} onSave={save} />
      <p className="hint">
        {t("otherDevice")} <a href="#/perfil">{t("useCode")}</a>
      </p>
    </section>
  );
}

/** Shows its children only to players the server knows. */
export default function ServerGate({ unavailable, reason, children }) {
  const signedIn = Boolean(account.use());
  if (!hasServer) return <NoServer>{unavailable}</NoServer>;
  return signedIn ? children : <SignUp reason={reason} />;
}
