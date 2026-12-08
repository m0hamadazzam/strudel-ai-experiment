const EXAMPLES = ['Add a simple drum pattern', 'Make it a dancy techno beat', 'Add a bassline that follows the chords'];

export default function EmptyState({ onPick }: { onPick: (prompt: string) => void }) {
  return (
    <div className="m-auto w-full max-w-xs space-y-4 px-2 py-8 text-center">
      <div className="space-y-1">
        <p className="font-semibold">What should we make?</p>
        <p className="text-sm text-foreground/60">The copilot edits your code and you review every change.</p>
      </div>
      <ul className="space-y-2">
        {EXAMPLES.map((prompt) => (
          <li key={prompt}>
            <button
              onClick={() => onPick(prompt)}
              className="w-full rounded-full border border-muted px-3 py-1.5 text-xs text-foreground/70 hover:bg-lineHighlight hover:text-foreground"
            >
              {prompt}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
