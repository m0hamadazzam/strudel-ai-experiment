/**
 * One compact line per agent tool call, so the user can follow what the agent
 * is doing (like the tool lines in Cursor).
 */
const toolName = (part) => part.type.replace(/^tool-/, '');

function describe(part) {
  const input = part.input || {};
  const output = part.output || {};
  const done = part.state === 'output-available';
  switch (toolName(part)) {
    case 'lookup_functions':
      return `Read docs: ${(input.names || []).join(', ')}`;
    case 'search_docs':
      return `Searched docs: "${input.query ?? ''}"`;
    case 'list_sounds':
      return input.query ? `Looked for sounds: "${input.query}"` : 'Listed loaded sounds';
    case 'check_code':
      if (!done) return 'Checking code';
      return output.ok ? 'Checked code: no problems' : `Checked code: ${output.problems?.length ?? 0} problem(s)`;
    case 'edit_code':
    case 'write_code': {
      const verb = toolName(part) === 'write_code' ? 'Rewrote code' : 'Edited code';
      if (!done) return verb;
      if (output.ok === false) return `${verb}: failed (${output.error})`;
      return output.check?.ok === false ? `${verb}: ${output.check.problems.length} problem(s), fixing` : `${verb}`;
    }
    default:
      return toolName(part);
  }
}

export default function ToolActivity({ part }) {
  const failed = part.state === 'output-error' || part.output?.ok === false || part.output?.check?.ok === false;
  const running = part.state === 'input-streaming' || part.state === 'input-available';
  return (
    <div className="flex items-center gap-1.5 text-[11px] text-foreground/60 font-mono">
      <span className={running ? 'animate-pulse' : ''} aria-hidden>
        {running ? '•' : failed ? '!' : '✓'}
      </span>
      <span className="truncate">
        {describe(part)}
        {part.state === 'output-error' ? `: ${part.errorText}` : ''}
      </span>
    </div>
  );
}
