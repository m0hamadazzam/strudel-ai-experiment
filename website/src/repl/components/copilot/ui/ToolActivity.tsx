import { CheckIcon, ExclamationTriangleIcon } from '@heroicons/react/16/solid';
import type { ToolUIPart } from 'ai';

type Input = { names?: string[]; query?: string };
type Output = { ok?: boolean; error?: string; problems?: unknown[]; check?: { ok?: boolean; problems?: unknown[] } };
type Describe = (input: Input, output?: Output) => string;

const problems = (items?: unknown[]) => `${items?.length ?? 0} problem${items?.length === 1 ? '' : 's'}`;

const describeEdit =
  (verb: string): Describe =>
  (_, output) => {
    if (!output) return verb;
    if (output.ok === false) return `${verb}: failed (${output.error})`;
    return output.check?.ok === false ? `${verb}: ${problems(output.check.problems)}, fixing` : verb;
  };

const DESCRIBE: Record<string, Describe> = {
  lookup_functions: (input) => `Read docs: ${(input.names ?? []).join(', ')}`,
  search_docs: (input) => `Searched docs for “${input.query ?? ''}”`,
  list_sounds: (input) => (input.query ? `Looked for sounds: “${input.query}”` : 'Listed loaded sounds'),
  check_code: (_, output) =>
    !output ? 'Checking code' : output.ok ? 'Checked code: no problems' : `Checked code: ${problems(output.problems)}`,
  edit_code: describeEdit('Edited code'),
  write_code: describeEdit('Rewrote code'),
};

function StatusIcon({ running, failed }: { running: boolean; failed: boolean }) {
  if (running) return <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-foreground/60" />;
  if (failed) return <ExclamationTriangleIcon className="h-3 w-3 shrink-0 text-amber-400" />;
  return <CheckIcon className="h-3 w-3 shrink-0" />;
}

export default function ToolActivity({ part }: { part: ToolUIPart }) {
  const tool = part.type.slice(5);
  const output = part.state === 'output-available' ? (part.output as Output) : undefined;
  const failed = part.state === 'output-error' || output?.ok === false || output?.check?.ok === false;
  const label = DESCRIBE[tool]?.((part.input ?? {}) as Input, output) ?? tool.replaceAll('_', ' ');
  return (
    <div className="flex items-center gap-1.5 font-mono text-[11px] text-foreground/60">
      <StatusIcon running={part.state === 'input-streaming' || part.state === 'input-available'} failed={failed} />
      <span className="truncate">
        {label}
        {part.state === 'output-error' && `: ${part.errorText}`}
      </span>
    </div>
  );
}
