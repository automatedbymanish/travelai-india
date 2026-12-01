"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { MAX_DAYS } from "@/lib/trip";

const SUGGESTIONS = [
  "Reduce my total budget by ₹5,000",
  "Avoid travelling at night",
  "Make this trip suitable for senior citizens",
  "Add one more sightseeing place",
  "Change the travel mode to car",
  "Extend the trip by two days"
];

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function applyUpdates(trip, updates, currentDays) {
  const next = { ...trip, days: currentDays };
  for (const [key, value] of Object.entries(updates)) {
    if (value !== null) next[key] = value;
  }
  next.days = clamp(next.days, 1, MAX_DAYS);
  next.adults = clamp(next.adults, 1, 20);
  next.children = clamp(next.children, 0, 20);
  if (next.budget !== null) next.budget = Math.max(500, next.budget);
  return next;
}

export default function Chat({ session, summary, onMessages, onUpdate, busy }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const end = useRef(null);
  const messages = session.chat;

  // The braces matter: some browsers return a promise from scrollIntoView.
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length, sending]);

  async function send(message) {
    if (!message.trim() || sending || busy) return;
    setText("");
    setSending(true);
    const withUser = [...messages, { role: "user", text: message }];
    onMessages(withUser);
    try {
      const result = await api("/api/chat", { trip: session.trip, message, history: messages, summary });
      const answered = [...withUser, { role: "assistant", text: result.reply }];
      onMessages(answered);
      if (result.needs_update) {
        const trip = applyUpdates(session.trip, result.updates, session.plan.itinerary.length);
        const ok = await onUpdate(trip, result.change_request || message);
        onMessages([...answered, {
          role: "assistant",
          text: ok ? "✅ Your plan, costs and itinerary are updated." : "⚠️ The plan could not be updated. Please try again."
        }]);
      }
    } catch (e) {
      onMessages([...withUser, { role: "assistant", text: "⚠️ " + e.message }]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="card flex flex-col gap-3">
      <h2 className="h2">🤖 AI Travel Assistant</h2>
      <div className="max-h-[48vh] min-h-40 space-y-2 overflow-auto" aria-live="polite">
        {!messages.length && <p className="muted">Ask anything about this trip, or ask me to change it.</p>}
        {messages.map((m, i) => (
          <div key={i} className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm ${m.role === "user" ? "ml-auto bg-indigo-600 text-white" : "bg-slate-100"}`}>
            {m.text}
          </div>
        ))}
        {sending && <div className="w-fit animate-pulse rounded-2xl bg-slate-100 px-3.5 py-2.5 text-sm">Thinking…</div>}
        <div ref={end} />
      </div>
      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        {SUGGESTIONS.map((s) => <button key={s} className="chip" disabled={sending || busy} onClick={() => send(s)}>{s}</button>)}
      </div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input className="field" value={text} maxLength={800} onChange={(e) => setText(e.target.value)} placeholder="Type your question" aria-label="Message" />
        <button className="btn-primary" disabled={sending || busy || !text.trim()}>Send</button>
      </form>
    </div>
  );
}
