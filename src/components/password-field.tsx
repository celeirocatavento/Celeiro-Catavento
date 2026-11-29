"use client";

import { useState } from "react";

export function PasswordField({
  label,
  name,
  autoComplete,
  required,
  minLength,
}: {
  label: string;
  name: string;
  autoComplete: string;
  required?: boolean;
  minLength?: number;
}) {
  const [shown, setShown] = useState(false);
  return (
    <label>
      {label}
      <span className="pw">
        <input type={shown ? "text" : "password"} name={name} autoComplete={autoComplete} required={required} minLength={minLength} />
        <button
          type="button"
          className="pw-btn"
          aria-pressed={shown}
          aria-label={shown ? "Ocultar senha" : "Mostrar senha"}
          onClick={() => setShown((current) => !current)}
        >
          {shown ? "Ocultar" : "Mostrar"}
        </button>
      </span>
    </label>
  );
}
