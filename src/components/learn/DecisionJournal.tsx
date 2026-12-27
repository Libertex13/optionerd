"use client";

import { useState } from "react";
import { Download, NotebookPen } from "lucide-react";

const prompts = [
  ["Thesis and deadline", "What has to happen, and by when?"],
  ["Catalyst check", "Where did you verify the event date and release time?"],
  ["Entry and risk", "Record the quotes, expected fill, size and dollar loss limit."],
  ["I would pass if…", "Name a fact that would cancel the trade."],
  ["Exit plan", "What changes if the move arrives early or never comes?"],
];

export function DecisionJournal() {
  const [notes, setNotes] = useState(() => prompts.map(() => ""));
  const complete = notes.every((note) => note.trim().length > 0);

  function download() {
    const lines = prompts.map(([label], index) => label + "\n" + notes[index].trim());
    const date = new Date().toISOString().slice(0, 10);
    const file = new Blob([
      "Trade plan · " + date + " UTC\n\n",
      lines.join("\n\n"),
      "\n\nReview before checking P&L\nDid the entry, size and exit follow the plan?\n\nOutcome after costs\n\nOne change for the next trade\n",
    ], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "trade-plan-" + date + ".txt";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section id="experiment" className="scroll-mt-6 rounded-xl border bg-card p-5 sm:p-6">
      <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-teal-800 dark:text-teal-300">
        <NotebookPen size={16} /> Worksheet
      </div>
      <h2 className="mt-3 text-xl font-bold tracking-tight">Write a trade plan</h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Try the spread above or use your own example. Your notes stay in this tab. Download a copy before leaving to keep them and get the review prompts.
      </p>
      {prompts.map(([label, hint], index) => (
        <label key={label} className="mt-5 block">
          <span className="block text-sm font-semibold">{label}</span>
          <span className="my-1 block text-sm leading-6 text-muted-foreground">{hint}</span>
          <textarea rows={2} maxLength={2000} autoComplete="off"
            value={notes[index]}
            onChange={(event) => {
              const value = event.target.value;
              setNotes(notes.map((note, i) => i === index ? value : note));
            }}
            className="block w-full resize-y rounded-md border bg-background p-3 text-base" />
        </label>
      ))}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="font-mono text-xs text-muted-foreground">
          {notes.filter((note) => note.trim()).length} of {prompts.length} filled in
        </p>
        <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-md bg-foreground px-4 text-sm font-medium text-background hover:opacity-85" onClick={download}>
          <Download size={16} /> {complete ? "Download plan" : "Download worksheet"}
        </button>
      </div>
    </section>
  );
}
