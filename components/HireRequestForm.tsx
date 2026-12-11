"use client";

import { useState } from "react";

const sans = "-apple-system, system-ui, sans-serif";

const field: React.CSSProperties = {
  width: "100%",
  padding: "13px 14px",
  borderRadius: "12px",
  border: "1.5px solid rgba(255,255,255,0.1)",
  background: "rgba(255,255,255,0.04)",
  color: "#FAF8F4",
  fontFamily: sans,
  fontSize: "15px",
  outline: "none",
  boxSizing: "border-box",
};

const label: React.CSSProperties = {
  display: "block",
  fontFamily: sans,
  fontSize: "13px",
  color: "rgba(250,248,244,0.7)",
  margin: "0 0 6px",
};

export default function HireRequestForm({ chefId, firstName }: { chefId: string; firstName: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [eventType, setEventType] = useState("");
  const [date, setDate] = useState("");
  const [guests, setGuests] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setState("sending");
    try {
      const res = await fetch("/api/hire-inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chef_id: chefId,
          name,
          email,
          event_type: eventType,
          event_date: date || null,
          guest_count: guests ? Number(guests) : null,
          message,
          website,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Could not send your request. Please try again.");
        setState("idle");
        return;
      }
      setState("sent");
    } catch {
      setError("Could not send your request. Check your connection and try again.");
      setState("idle");
    }
  }

  return (
    <section
      id="book"
      style={{
        background: "rgba(255,255,255,0.02)",
        border: "1.5px solid rgba(255,255,255,0.06)",
        borderRadius: "20px",
        padding: "22px",
        marginBottom: "20px",
      }}
    >
      <h2 style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: "22px", fontWeight: 500, color: "#FAF8F4", margin: "0 0 16px" }}>
        Book {firstName}
      </h2>

      {state === "sent" ? (
        <p role="status" style={{ fontFamily: sans, fontSize: "15px", lineHeight: 1.5, color: "#FAF8F4", margin: 0 }}>
          Request sent. {firstName} will reply to {email} with a price.
        </p>
      ) : (
        <form onSubmit={submit} style={{ display: "grid", gap: "14px" }}>
          <div>
            <label htmlFor="hr-name" style={label}>Your name</label>
            <input id="hr-name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} style={field} autoComplete="name" />
          </div>
          <div>
            <label htmlFor="hr-email" style={label}>Email</label>
            <input id="hr-email" type="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} style={field} autoComplete="email" />
          </div>
          <div>
            <label htmlFor="hr-event" style={label}>Occasion</label>
            <input id="hr-event" maxLength={80} value={eventType} onChange={(e) => setEventType(e.target.value)} style={field} placeholder="Dinner party" />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
            <div>
              <label htmlFor="hr-date" style={label}>Date</label>
              <input id="hr-date" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} style={{ ...field, colorScheme: "dark" }} />
            </div>
            <div>
              <label htmlFor="hr-guests" style={label}>Guests</label>
              <input id="hr-guests" type="number" min={1} max={1000} inputMode="numeric" value={guests} onChange={(e) => setGuests(e.target.value)} style={field} />
            </div>
          </div>
          <div>
            <label htmlFor="hr-msg" style={label}>Message</label>
            <textarea id="hr-msg" maxLength={2000} rows={4} value={message} onChange={(e) => setMessage(e.target.value)} style={{ ...field, resize: "vertical" }} />
          </div>

          {/* Left empty by people; bots fill it in. */}
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            style={{ position: "absolute", left: "-10000px", width: "1px", height: "1px", opacity: 0 }}
          />

          {error && (
            <p role="alert" style={{ fontFamily: sans, fontSize: "14px", color: "#F2B8A8", margin: 0 }}>{error}</p>
          )}

          <button
            type="submit"
            disabled={state === "sending"}
            style={{
              padding: "15px",
              borderRadius: "14px",
              border: "none",
              cursor: state === "sending" ? "default" : "pointer",
              fontFamily: sans,
              fontSize: "15px",
              fontWeight: 700,
              background: "#FAF8F4",
              color: "#1a1208",
              opacity: state === "sending" ? 0.7 : 1,
            }}
          >
            {state === "sending" ? "Sending..." : "Send request"}
          </button>
        </form>
      )}
    </section>
  );
}
