import { useId } from "react";
import { playSound } from "../lib/feedback.js";

/** One option out of a few. `options`: [{ value, label, icon? }] */
export default function Choice({ label, options, value, onChange, hideLabel = false }) {
  const name = useId();
  return (
    <fieldset className="choice">
      <legend className={hideLabel ? "visually-hidden" : undefined}>{label}</legend>
      <div className="choice-options">
        {options.map((option) => (
          <label key={option.value}>
            <input
              type="radio"
              name={name}
              checked={option.value === value}
              onChange={() => {
                playSound("tap");
                onChange(option.value);
              }}
            />
            <span>
              {option.icon && <i aria-hidden="true">{option.icon}</i>}
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
