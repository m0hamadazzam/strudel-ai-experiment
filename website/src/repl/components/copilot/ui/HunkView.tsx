import type { Hunk } from '../agent/diff';
import type { Decision } from '../agent/useReviews';
import { buildHunkPreview } from './format';

interface Props {
  hunk: Hunk;
  index: number;
  carried: boolean;
  onDecide?: (decision: Decision) => void;
}

const LABEL = { pending: 'Pending', accepted: 'Accepted', rejected: 'Rejected' };
const LINE = { add: 'bg-emerald-500/10 text-emerald-300', remove: 'bg-red-500/10 text-red-300' };

export default function HunkView({ hunk, index, carried, onDecide }: Props) {
  const preview = buildHunkPreview(hunk);
  const status = carried && hunk.status === 'pending' ? 'Carried over' : LABEL[hunk.status];
  return (
    <div className="overflow-hidden rounded-lg border border-muted">
      <div className="flex items-center justify-between bg-lineHighlight px-2 py-1 text-[11px] text-foreground/70">
        <span>{`Change ${index + 1} · ${status}`}</span>
        {onDecide && (
          <span className="flex gap-1">
            <button onClick={() => onDecide('reject')} className="rounded px-2 py-0.5 hover:bg-background">
              Reject
            </button>
            <button onClick={() => onDecide('accept')} className="rounded bg-foreground px-2 py-0.5 text-background">
              Accept
            </button>
          </span>
        )}
      </div>
      <pre className="overflow-x-auto text-[11px] leading-5">
        {preview.lines.map((line, i) => (
          <div key={i} className={`px-2 ${LINE[line.type]}`}>
            {(line.type === 'add' ? '+ ' : '- ') + (line.text || ' ')}
          </div>
        ))}
        {preview.truncated && <div className="px-2 text-foreground/50">Preview shortened</div>}
      </pre>
    </div>
  );
}
