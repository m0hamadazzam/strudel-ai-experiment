import { PlayIcon } from '@heroicons/react/16/solid';
import { summarizeHunks } from '../agent/diff';
import type { Decision, Review } from '../agent/useReviews';
import { formatTokens, lineStats } from './format';
import HunkView from './HunkView';

interface Props {
  review: Review;
  isActive: boolean;
  onDecideHunk: (hunkId: string, decision: Decision) => void;
  onDecideAll: (decision: Decision) => void;
  onPlayPreview: () => void;
}

const plural = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

function Usage({ usage }: Pick<Review, 'usage'>) {
  if (!usage || usage.inputTokens + usage.outputTokens === 0) return null;
  return (
    <div className="text-[11px] text-foreground/50">
      {formatTokens(usage.inputTokens)} in · {formatTokens(usage.outputTokens)} out
    </div>
  );
}

export default function ReviewCard({ review, isActive, onDecideHunk, onDecideAll, onPlayPreview }: Props) {
  const { hunks, note, superseded, usage } = review;
  if (note) {
    return (
      <div className="space-y-1">
        <p className="text-[11px] text-amber-400">{note}</p>
        <Usage usage={usage} />
      </div>
    );
  }
  if (hunks.length === 0) return <Usage usage={usage} />;

  const summary = summarizeHunks(hunks);
  const stats = lineStats(hunks);
  const canDecide = isActive && summary.pending > 0;
  const outcome = superseded
    ? summary.pending > 0 && ' · carried into the next answer'
    : summary.pending === 0 && ` · ${summary.accepted} accepted, ${summary.rejected} rejected`;
  const secondary = 'rounded-md border border-muted px-3 py-1.5 text-xs font-medium hover:bg-lineHighlight';

  return (
    <section aria-label="Proposed changes" className="space-y-2">
      <div className="text-[11px] text-foreground/60">
        {plural(hunks.length, 'change')} · <span className="text-emerald-400">+{stats.added}</span>{' '}
        <span className="text-red-400">-{stats.removed}</span>
        {outcome}
      </div>
      {canDecide && (
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onDecideAll('accept')}
            className="rounded-md bg-foreground px-3 py-1.5 text-xs font-medium text-background"
          >
            Accept all
          </button>
          <button onClick={() => onDecideAll('reject')} className={secondary}>
            Reject all
          </button>
          <button
            onClick={onPlayPreview}
            title="Play with these changes before accepting"
            className={`${secondary} flex items-center gap-1`}
          >
            <PlayIcon className="h-3 w-3" /> Preview
          </button>
        </div>
      )}
      {hunks.map((hunk, index) => (
        <HunkView
          key={hunk.id}
          hunk={hunk}
          index={index}
          carried={!!superseded}
          onDecide={canDecide && hunk.status === 'pending' ? (d) => onDecideHunk(hunk.id, d) : undefined}
        />
      ))}
      <Usage usage={usage} />
    </section>
  );
}
