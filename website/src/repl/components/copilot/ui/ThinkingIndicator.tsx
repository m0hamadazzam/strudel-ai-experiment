import { stripBold } from './format';

export default function ThinkingIndicator({ reasoning }: { reasoning: string }) {
  const text = stripBold(reasoning).trim();
  return (
    <div role="status" className="space-y-2 rounded-xl border border-muted px-3 py-2 text-sm">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest text-foreground/60">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-foreground/70" />
        Thinking
      </div>
      <div className="relative h-0.5 overflow-hidden rounded-full bg-foreground/10">
        <div className="copilot-scan absolute inset-y-0 left-0 w-1/3 rounded-full bg-gradient-to-r from-transparent via-foreground/60 to-transparent" />
      </div>
      {text && <p className="line-clamp-6 whitespace-pre-wrap text-foreground/80">{text}</p>}
    </div>
  );
}
