"use client";

import { useState, useTransition } from "react";
import { changePassword } from "@/app/(auth)/actions";

export default function ChangePasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    startTransition(async () => {
      const res = await changePassword({ current, next });
      if (!res.ok) { setMsg({ ok: false, text: res.error }); return; }
      setCurrent(""); setNext("");
      setMsg({ ok: true, text: "Password changed" });
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="pw-current" className="label">Current password</label>
        <input id="pw-current" type="password" required autoComplete="current-password" maxLength={200} className="input" value={current} onChange={(e) => setCurrent(e.target.value)} />
      </div>
      <div>
        <label htmlFor="pw-next" className="label">New password</label>
        <input id="pw-next" type="password" required minLength={8} maxLength={200} autoComplete="new-password" className="input" value={next} onChange={(e) => setNext(e.target.value)} />
      </div>
      {msg && <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</p>}
      <button type="submit" disabled={pending} className="btn-primary">{pending ? "Saving…" : "Change password"}</button>
    </form>
  );
}
