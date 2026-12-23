import { useState } from "react";
import { AVATARS, cleanName, isValidName } from "../../shared/players.js";
import { t } from "../i18n/index.js";
import { ApiError, errorMessage } from "../lib/api.js";

/** Nickname and avatar. `onSave` may throw an ApiError, which is shown next to the field. */
export default function ProfileForm({ initial, action, onSave }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [avatar, setAvatar] = useState(initial?.avatar ?? AVATARS[0]);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const cleaned = cleanName(name);
    if (!isValidName(cleaned)) return setError(errorMessage({ code: "invalid-name" }));
    setSaving(true);
    setError(null);
    try {
      await onSave(cleaned, avatar);
    } catch (failure) {
      if (!(failure instanceof ApiError)) throw failure;
      setError(errorMessage(failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="profile-form" onSubmit={submit}>
      <label className="field">
        {t("nickname")}
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={16}
          autoComplete="nickname"
          aria-invalid={Boolean(error)}
          aria-describedby="name-error"
        />
      </label>
      <p id="name-error" className="field-error" role="alert">{error}</p>
      <fieldset className="avatars">
        <legend>{t("avatar")}</legend>
        {AVATARS.map((option) => (
          <label key={option}>
            <input type="radio" name="avatar" checked={option === avatar} onChange={() => setAvatar(option)} aria-label={option} />
            <span aria-hidden="true">{option}</span>
          </label>
        ))}
      </fieldset>
      <button className="button primary" disabled={saving}>{saving ? t("saving") : action}</button>
    </form>
  );
}
