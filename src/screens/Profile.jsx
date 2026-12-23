import { useState } from "react";
import Choice from "../components/Choice.jsx";
import ProfileForm from "../components/ProfileForm.jsx";
import { SignUp } from "../components/ServerGate.jsx";
import { ApiError, errorMessage, hasServer } from "../lib/api.js";
import { copy } from "../lib/native.js";
import { account, deleteAccount, games, ratingOf, restore, updateProfile } from "../lib/player.js";
import { ACHIEVEMENTS, tierOf } from "../lib/progress.js";
import { change, settings } from "../lib/settings.js";
import { toast } from "../lib/toast.js";

const THEMES = [
  { value: "auto", label: "Automático" },
  { value: "light", label: "Dia" },
  { value: "dark", label: "Noite" },
];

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
    attempt(() => restore(code), { icon: "👋", title: "Perfil recuperado" });
  }
  return (
    <form className="join" onSubmit={submit}>
      <label className="field">
        Código do perfil
        <input value={code} onChange={(event) => setCode(event.target.value)} autoComplete="off" autoCapitalize="none" spellCheck="false" />
      </label>
      <button className="button" disabled={!code.trim()}>Recuperar</button>
    </form>
  );
}

function AccountCards({ me }) {
  const [deleting, setDeleting] = useState(false);
  const copyCode = async () => {
    const copied = (await copy(me.token)) === "copied";
    toast(copied ? { icon: "🔑", title: "Código copiado", tone: "good" } : { icon: "🔑", title: "Não deu para copiar", tone: "bad" });
  };
  return (
    <>
      <section className="card">
        <h2>Editar perfil</h2>
        <ProfileForm
          key={me.id}
          initial={me}
          action="Salvar"
          onSave={async (name, avatar) => {
            await updateProfile(name, avatar);
            toast({ icon: avatar, title: "Perfil salvo", tone: "good" });
          }}
        />
      </section>
      <section className="card">
        <h2>Código do perfil</h2>
        <p>É ele que abre seu perfil em outro aparelho. Funciona como senha: guarde e não mostre a ninguém.</p>
        <button type="button" className="button" onClick={copyCode}>Copiar código</button>
      </section>
      <section className="card">
        <h2>Apagar perfil</h2>
        <p>Tira você do ranking e apaga seu histórico, aqui e no servidor. Não tem volta.</p>
        {deleting ? (
          <div className="pair">
            <button type="button" className="button danger" onClick={() => attempt(deleteAccount, { icon: "🗑️", title: "Perfil apagado" })}>
              Apagar para sempre
            </button>
            <button type="button" className="button" onClick={() => setDeleting(false)}>Cancelar</button>
          </div>
        ) : (
          <button type="button" className="button" onClick={() => setDeleting(true)}>Apagar perfil</button>
        )}
      </section>
    </>
  );
}

export default function Profile() {
  const me = account.use();
  const history = games.use();
  const { sound, haptics, theme } = settings.use();
  const rating = ratingOf(me, history);
  const tier = tierOf(rating);
  const earned = ACHIEVEMENTS.filter(({ done }) => done(history)).length;

  return (
    <div className="page">
      <header className="profile-head">
        <span aria-hidden="true">{me?.avatar ?? tier.icon}</span>
        <div>
          <h1>{me?.name ?? "Convidado"}</h1>
          <p>{rating} pontos · {tier.name}</p>
        </div>
      </header>

      <section className="card">
        <h2>Conquistas <small>{earned} de {ACHIEVEMENTS.length}</small></h2>
        <ul className="achievements">
          {ACHIEVEMENTS.map(({ id, icon, name, goal, done }) => (
            <li key={id} data-done={done(history) || undefined}>
              <span aria-hidden="true">{icon}</span>
              <div>
                <strong>{name}</strong>
                <small>{goal}{done(history) && <span className="visually-hidden"> (conquistada)</span>}</small>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>Ajustes</h2>
        <Switch label="Sons" checked={sound} onChange={(value) => change({ sound: value })} />
        <Switch label="Vibração" checked={haptics} onChange={(value) => change({ haptics: value })} />
        <Choice label="Tema" options={THEMES} value={theme} onChange={(value) => change({ theme: value })} />
      </section>

      {me && <AccountCards me={me} />}
      {!me && hasServer && (
        <>
          <SignUp reason="Com ele você entra no ranking e joga online." />
          <section className="card">
            <h2>Já tenho perfil</h2>
            <RestoreForm />
          </section>
        </>
      )}
    </div>
  );
}
