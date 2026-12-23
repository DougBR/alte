import { useState } from "react";
import Choice from "../components/Choice.jsx";
import ProfileForm from "../components/ProfileForm.jsx";
import { SignUp } from "../components/ServerGate.jsx";
import { LANGUAGES, t } from "../i18n/index.js";
import { ApiError, PRIVACY_URL, errorMessage, hasServer } from "../lib/api.js";
import { copy } from "../lib/native.js";
import { account, deleteAccount, games, ratingOf, restore, updateProfile } from "../lib/player.js";
import { ACHIEVEMENTS, tierOf } from "../lib/progress.js";
import { change, settings } from "../lib/settings.js";
import { toast } from "../lib/toast.js";

const THEMES = ["auto", "light", "dark"];

async function attempt(work, success) {
  try {
    await work();
    toast({ ...success, tone: "good" });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    toast({ icon: "⚠️", title: errorMessage(error), tone: "bad" });
  }
}

function Switch({ label, checked, onChange }) {
  return (
    <label className="switch">
      {label}
      <input type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}

function RestoreForm() {
  const [code, setCode] = useState("");
  function submit(event) {
    event.preventDefault();
    attempt(() => restore(code), { icon: "👋", title: t("restored") });
  }
  return (
    <form className="join" onSubmit={submit}>
      <label className="field">
        {t("profileCode")}
        <input dir="ltr" value={code} onChange={(event) => setCode(event.target.value)} autoComplete="off" autoCapitalize="none" spellCheck="false" />
      </label>
      <button className="button" disabled={!code.trim()}>{t("restore")}</button>
    </form>
  );
}

function AccountCards({ me }) {
  const [deleting, setDeleting] = useState(false);
  const copyCode = async () => {
    const copied = (await copy(me.token)) === "copied";
    toast(copied ? { icon: "🔑", title: t("codeCopied"), tone: "good" } : { icon: "🔑", title: t("copyFailed"), tone: "bad" });
  };
  return (
    <>
      <section className="card">
        <h2>{t("editProfile")}</h2>
        <ProfileForm
          key={me.id}
          initial={me}
          action={t("save")}
          onSave={async (name, avatar) => {
            await updateProfile(name, avatar);
            toast({ icon: avatar, title: t("profileSaved"), tone: "good" });
          }}
        />
      </section>
      <section className="card">
        <h2>{t("profileCode")}</h2>
        <p>{t("profileCodeHint")}</p>
        <button type="button" className="button" onClick={copyCode}>{t("copyCode")}</button>
      </section>
      <section className="card">
        <h2>{t("deleteProfile")}</h2>
        <p>{t("deleteHint")}</p>
        {deleting ? (
          <div className="pair">
            <button type="button" className="button danger" onClick={() => attempt(deleteAccount, { icon: "🗑️", title: t("profileDeleted") })}>
              {t("deleteForever")}
            </button>
            <button type="button" className="button" onClick={() => setDeleting(false)}>{t("cancel")}</button>
          </div>
        ) : (
          <button type="button" className="button" onClick={() => setDeleting(true)}>{t("deleteProfile")}</button>
        )}
      </section>
    </>
  );
}

export default function Profile() {
  const me = account.use();
  const history = games.use();
  const { sound, haptics, theme, language } = settings.use();
  const rating = ratingOf(me, history);
  const tier = tierOf(rating);
  const earned = ACHIEVEMENTS.filter(({ done }) => done(history)).length;

  return (
    <div className="page">
      <header className="profile-head">
        <span aria-hidden="true">{me?.avatar ?? tier.icon}</span>
        <div>
          <h1>{me?.name ?? t("guest")}</h1>
          <p>{t("points", { n: rating })} · {t(`tier.${tier.id}`)}</p>
        </div>
      </header>

      <section className="card">
        <h2>{t("achievements")} <small>{t("earned", { n: earned, total: ACHIEVEMENTS.length })}</small></h2>
        <ul className="achievements">
          {ACHIEVEMENTS.map(({ id, icon, done }) => (
            <li key={id} data-done={done(history) || undefined}>
              <span aria-hidden="true">{icon}</span>
              <div>
                <strong>{t(`achievement.${id}`)}</strong>
                <small>{t(`goal.${id}`)}{done(history) && <span className="visually-hidden"> {t("done")}</span>}</small>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>{t("settings")}</h2>
        <label className="field">
          <span><span aria-hidden="true">🌐</span> {t("language")}</span>
          <select value={language} onChange={(event) => change({ language: event.target.value })}>
            <option value="auto">{t("languageAuto")}</option>
            {Object.entries(LANGUAGES).map(([code, { name }]) => <option key={code} value={code} lang={code}>{name}</option>)}
          </select>
        </label>
        <Switch label={t("sounds")} checked={sound} onChange={(value) => change({ sound: value })} />
        <Switch label={t("haptics")} checked={haptics} onChange={(value) => change({ haptics: value })} />
        <Choice
          label={t("theme")}
          options={THEMES.map((value) => ({ value, label: t(`theme.${value}`) }))}
          value={theme}
          onChange={(value) => change({ theme: value })}
        />
      </section>

      {me && <AccountCards me={me} />}
      {!me && hasServer && (
        <>
          <SignUp reason={t("profileReason")} />
          <section className="card">
            <h2>{t("haveProfile")}</h2>
            <RestoreForm />
          </section>
        </>
      )}
      <p className="hint"><a href={PRIVACY_URL} target="_blank" rel="noreferrer">{t("privacy")}</a></p>
    </div>
  );
}
