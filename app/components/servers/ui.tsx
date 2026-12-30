"use client";

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { useLanguage } from "../LanguageRuntime";

const looks = {
  plain: "border-slate-700 bg-slate-800 text-slate-100 hover:border-slate-500 hover:bg-slate-700",
  go: "border-emerald-500 bg-emerald-600 text-white hover:bg-emerald-500",
  stop: "border-rose-800 bg-rose-950 text-rose-200 hover:bg-rose-900",
};

export function Button({
  look = "plain",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { look?: keyof typeof looks }) {
  return (
    <button
      type="button"
      {...props}
      className={`rounded-lg border px-3 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-emerald-400 disabled:cursor-not-allowed disabled:opacity-40 ${looks[look]} ${props.className ?? ""}`}
    />
  );
}

export const field =
  "rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-emerald-500";

export function Note({ bad, children }: { bad?: boolean; children: ReactNode }) {
  return (
    <p
      role={bad ? "alert" : "status"}
      className={`rounded-lg border px-3 py-2 text-sm whitespace-pre-line ${bad ? "border-rose-800 bg-rose-950 text-rose-200" : "border-slate-700 bg-slate-900 text-slate-300"}`}
    >
      {children}
    </p>
  );
}

type Question = {
  title: string;
  text?: ReactNode;
  confirm: string;
  danger?: boolean;
  /** Ask for a text and start with this value. */
  value?: string;
};

/** A question in a dialog. The answer is null when it was cancelled. */
export function useQuestion() {
  const { t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const answer = useRef<(value: string | null) => void>(() => {});
  const [question, setQuestion] = useState<Question | null>(null);
  const [value, setValue] = useState("");

  const put = useCallback((next: Question) => {
    setValue(next.value ?? "");
    setQuestion(next);
    return new Promise<string | null>((resolve) => {
      answer.current = resolve;
    });
  }, []);

  useEffect(() => {
    if (question) dialog.current?.showModal();
  }, [question]);

  function finish(result: string | null) {
    dialog.current?.close();
    setQuestion(null);
    answer.current(result);
  }

  const element = question && (
    <dialog
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        finish(null);
      }}
      className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-xl border border-slate-700 bg-slate-900 p-6 text-slate-100 backdrop:bg-black/60"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          finish(value);
        }}
      >
        <h2 className="text-lg font-bold">{question.title}</h2>
        {question.text && (
          <div className="mt-2 text-sm leading-6 whitespace-pre-line text-slate-300">{question.text}</div>
        )}
        {question.value !== undefined && (
          <input
            autoFocus
            required
            maxLength={100}
            aria-label={question.title}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            className={`mt-4 w-full ${field}`}
          />
        )}
        <div className="mt-6 flex justify-end gap-2">
          <Button onClick={() => finish(null)}>{t("Cancel")}</Button>
          <Button type="submit" look={question.danger ? "stop" : "go"}>{question.confirm}</Button>
        </div>
      </form>
    </dialog>
  );
  return [put, element] as const;
}
