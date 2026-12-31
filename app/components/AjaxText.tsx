import type { ReactNode } from "react";

// Shows the simple formatting Ajax uses. Everything becomes ordinary React text, so nothing it writes can run as code.
const inline = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s<>)\]]+)/g;
const link = "font-medium text-emerald-300 underline underline-offset-4 hover:text-emerald-200 [overflow-wrap:anywhere]";

function formatted(text: string): ReactNode[] {
  return text.split(inline).map((part, index) => {
    if (index % 2 === 0) return part;
    if (part.startsWith("`")) return <code key={index} className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[0.9em]">{part.slice(1, -1)}</code>;
    if (part.startsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    const named = part.match(/^\[([^\]]+)\]\((.+)\)$/);
    const address = named ? named[2] : part.replace(/[.,;:!?]+$/, "");
    return (
      <span key={index}>
        <a href={address} target="_blank" rel="noopener noreferrer nofollow" className={link}>{named ? named[1] : address}</a>
        {!named && part.slice(address.length)}
      </span>
    );
  });
}

export default function AjaxText({ text }: { text: string }) {
  return (
    <div className="space-y-3 leading-7 break-words">
      {text.split(/(```[^\n]*\n[\s\S]*?(?:```|$))/g).map((block, index) => {
        if (index % 2 === 1) {
          return (
            <pre key={index} className="overflow-x-auto rounded-xl bg-black/50 p-4 font-mono text-sm leading-6">
              {block.replace(/^```[^\n]*\n/, "").replace(/\n?```$/, "")}
            </pre>
          );
        }
        return block.split(/\n{2,}/).filter((part) => part.trim()).map((part, place) => (
          <div key={`${index}-${place}`}>
            {part.trim().split("\n").map((line, row) => {
              const heading = line.match(/^#{1,6}\s+(.*)$/);
              if (heading) return <p key={row} className="mt-1 text-lg font-bold">{formatted(heading[1])}</p>;
              const item = line.match(/^(\s*)(?:([-*•])|(\d+)[.)])\s+(.*)$/);
              if (item) {
                return (
                  <p key={row} className="flex gap-2" style={{ paddingLeft: `${Math.min(item[1].length, 6) * 0.4}rem` }}>
                    <span className="shrink-0 text-emerald-300">{item[3] ? `${item[3]}.` : "•"}</span>
                    <span className="min-w-0">{formatted(item[4])}</span>
                  </p>
                );
              }
              return <p key={row} className="whitespace-pre-wrap">{formatted(line)}</p>;
            })}
          </div>
        ));
      })}
    </div>
  );
}
