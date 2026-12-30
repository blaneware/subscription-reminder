"use client";

import { useState } from "react";
import { withBase } from "../../lib/paths";
import { apiBase } from "../../lib/storage";

export default function UnsubscribePage() {
  const [message, setMessage] = useState("Use the unsubscribe link from your reminder email.");
  return (
    <main className="wrap">
      <h1>Unsubscribe</h1>
      <div className="card">
        <p>{message}</p>
        <button
          className="btn primary"
          type="button"
          onClick={async () => {
            const token = new URLSearchParams(window.location.search).get("token") ?? "";
            const res = await fetch(`${apiBase()}/api/unsubscribe`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ token }),
            });
            const data = (await res.json()) as { message?: string; error?: string };
            setMessage(data.message || data.error || "Could not unsubscribe.");
          }}
        >
          Unsubscribe from reminder emails
        </button>
        <p><a href={withBase("/")}>Back to Subscription Reminder</a></p>
      </div>
    </main>
  );
}
