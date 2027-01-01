"use client";

import { useState } from "react";
import type { Step } from "@/lib/ajax";
import { useLanguage } from "./LanguageRuntime";

const tools: Record<string, string> = {
  web_search: "Searched the web", web_fetch: "Read a page", read_page: "Read a page",
  bash: "Running a command", python: "Running code", create_document: "Writing a document", update_document: "Editing a document",
  edit_document: "Editing a document", write_file: "Writing a file", edit_file: "Editing a file", apply_patch: "Editing a file",
  read_file: "Reading a file", private_browser: "Using the browser", get_weather: "Checking the weather", youtube_tool: "Looking at YouTube",
  manage_notes: "Working with notes", manage_memory: "Remembering", trigger_research: "Researching", manage_research: "Researching", update_plan: "Planning",
};
export const toolName = (name: string) => tools[name] ?? name.replaceAll("_", " ");

/** Tools are given JSON and often answer with it. It is easier to read with real line breaks. */
function readable(input: string) {
  let data: unknown;
  try { data = JSON.parse(input); } catch { return input; }
  if (!data || typeof data !== "object" || Array.isArray(data)) return input;
  // A command answers with a long report about the box around it. What matters is what the command printed.
  if ("exit_code" in data && "output" in data && typeof data.output === "string") {
    return data.exit_code ? `${data.output}\n(exit code ${String(data.exit_code)})` : data.output;
  }
  return Object.entries(data).map(([key, value]) => {
    const text = typeof value === "string" ? value : JSON.stringify(value, null, 2);
    return text.includes("\n") ? `${key}:\n${text}` : `${key}: ${text}`;
  }).join("\n");
}

function hint(step: Step) {
  if (step.kind !== "tool") return step.output.trim().split("\n")[0];
  let data: Record<string, unknown> = {};
  try { data = JSON.parse(step.input) as Record<string, unknown>; } catch { return step.input.trim().split("\n")[0]; }
  const main = ["query", "url", "path", "file_path", "filename", "title", "command", "code", "action"].map((key) => data?.[key]).find((value) => typeof value === "string" && value.trim());
  return typeof main === "string" ? main.trim().split("\n")[0] : "";
}

/** Everything Ajax did on the way to the answer, in order. Each step opens to show what went in and what came back. */
export default function AjaxSteps({ steps, working }: { steps: Step[]; working: boolean }) {
  const { t } = useLanguage();
  const [closed, setClosed] = useState(!working);
  const [all, setAll] = useState(false);
  const [changed, setChanged] = useState<Record<number, boolean>>({});
  const button = "rounded-lg px-3 py-2 text-sm font-semibold text-emerald-300 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-white";
  const box = "mt-1 max-h-80 overflow-auto rounded-xl bg-black/40 p-3 font-mono text-[13px] leading-5 break-words whitespace-pre-wrap text-slate-200";

  return (
    <section className="mb-5 rounded-2xl border border-white/15 bg-white/[0.03] p-2">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <button type="button" aria-expanded={!closed} onClick={() => setClosed(!closed)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-left font-semibold hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-white">
          <span aria-hidden className={`text-xs transition-transform ${closed ? "" : "rotate-90"}`}>▶</span>
          {t(working ? "What Ajax has done so far" : "What Ajax did")}
          <span className="font-normal text-slate-400">{t(`${steps.length} steps`)}</span>
        </button>
        {!closed && <button type="button" onClick={() => { setAll(!all); setChanged({}); }} className={button}>{t(all ? "Hide all" : "Show all")}</button>}
      </div>
      {!closed && (
        <ol className="mt-1">
          {steps.map((step, index) => {
            const open = changed[index] ?? all;
            const name = step.kind === "thought" ? "Thought" : step.kind === "said" ? "Wrote along the way" : toolName(step.name);
            return (
              <li key={index} className="border-t border-white/10">
                <button type="button" aria-expanded={open} onClick={() => setChanged({ ...changed, [index]: !open })} className="flex w-full items-baseline gap-3 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-white">
                  <span className="w-6 shrink-0 text-right text-slate-400 tabular-nums">{index + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className={step.kind === "tool" ? "font-semibold" : "text-slate-300"}>{t(name)}</span>
                    {step.state === "failed" && <span className="ml-2 text-rose-300">{t("did not work")}</span>}
                    <span className="block truncate text-slate-400">{hint(step)}</span>
                  </span>
                  <span className="shrink-0 text-slate-400 tabular-nums">
                    {step.state === "working" ? <span aria-hidden className="status-pulse inline-block h-2 w-2 rounded-full bg-emerald-400" /> : step.seconds > 0 && `${Math.round(step.seconds)} s`}
                  </span>
                </button>
                {open && (
                  <div className="space-y-3 px-3 pb-4 text-sm sm:pl-12">
                    {step.kind === "tool" ? <>
                      <div><p className="text-slate-400">{t("What it ran")}</p><pre tabIndex={0} className={box}>{readable(step.input)}</pre></div>
                      {step.state !== "working" && <div><p className="text-slate-400">{t("What came back")}</p><pre tabIndex={0} className={box}>{readable(step.output) || t("Nothing came back.")}</pre></div>}
                    </> : <p className="leading-6 break-words whitespace-pre-wrap text-slate-300">{step.output}</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
