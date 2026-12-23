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
      <button type="button" className="button primary" onClick={() => go("bot")}>Jogar contra o bot</button>
    </div>
  );
}

export function SignUp({ reason }) {
  async function save(name, avatar) {
    await signUp(name, avatar);
    toast({ icon: avatar, title: `Bem-vindo ao ranking, ${name}!`, tone: "good" });
  }
  return (
    <section className="card">
      <h2>Escolha seu apelido</h2>
      <p>{reason}</p>
      <ProfileForm action="Entrar" onSave={save} />
      <p className="hint">
        Já tem perfil em outro aparelho? <a href="#/perfil">Use seu código</a>.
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
