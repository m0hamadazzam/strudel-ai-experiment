import { summarizeHunks } from '../agent/diff';
import { buildHunkPreview, formatTokens } from './format';

const HUNK_PENDING = 'pending';
const HUNK_ACCEPTED = 'accepted';

/**
 * Proposed changes from one agent turn, with accept/reject per hunk or for all.
 * The same hunks are shown inline in the editor while this review is active.
 */
export default function ReviewCard({ review, isActive, onDecideHunk, onDecideAll, onPlayPreview }) {
  const { hunks, note, superseded, usage } = review;
  const summary = summarizeHunks(hunks);
  const usageLine =
    usage && usage.inputTokens + usage.outputTokens > 0 ? (
      <div className="text-[11px] opacity-60">
        {formatTokens(usage.inputTokens)} in / {formatTokens(usage.outputTokens)} out
      </div>
    ) : null;

  if (note) {
    return (
      <div className="mt-2 space-y-1">
        <div className="text-[11px] text-amber-300/90">{note}</div>
        {usageLine}
      </div>
    );
  }
  if (hunks.length === 0) return usageLine && <div className="mt-2">{usageLine}</div>;

  const canDecide = isActive && summary.pending > 0;
  const stats = hunks.reduce(
    (acc, h) => ({
      add: acc.add + buildHunkPreview({ newText: h.newText }).lines.length,
      del: acc.del + buildHunkPreview({ oldText: h.oldText }).lines.length,
    }),
    { add: 0, del: 0 },
  );

  return (
    <div className="mt-2 space-y-2">
      <div className="text-[11px] opacity-70">
        {`${hunks.length} change${hunks.length === 1 ? '' : 's'} · +${stats.add} / -${stats.del}`}
        {superseded && summary.pending > 0 ? ' · carried into the next answer' : ''}
        {!superseded && summary.pending === 0 ? ` · ${summary.accepted} accepted, ${summary.rejected} rejected` : ''}
      </div>

      {canDecide && (
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onDecideAll('accept')}
            className="flex-1 min-w-0 px-3 py-1.5 rounded bg-white text-black text-xs font-medium hover:bg-white/90"
          >
            Accept all
          </button>
          <button
            onClick={() => onDecideAll('reject')}
            className="flex-1 min-w-0 px-3 py-1.5 rounded border border-white/20 text-xs font-medium hover:bg-white/10"
          >
            Reject all
          </button>
          <button
            onClick={onPlayPreview}
            title="Play the song with these changes, before accepting them"
            className="flex-1 min-w-0 px-3 py-1.5 rounded border border-white/20 text-xs font-medium hover:bg-white/10"
          >
            Play preview
          </button>
        </div>
      )}

      {hunks.map((hunk, index) => {
        const preview = buildHunkPreview(hunk);
        const status =
          hunk.status === HUNK_PENDING
            ? superseded
              ? 'Carried over'
              : 'Pending'
            : hunk.status === HUNK_ACCEPTED
              ? 'Accepted'
              : 'Rejected';
        return (
          <div key={hunk.id} className="rounded border border-white/10 overflow-hidden">
            <div className="px-2 py-1 text-[11px] opacity-70 bg-white/5">{`Change ${index + 1} · ${status}`}</div>
            <div className="font-mono text-[11px]">
              {preview.lines.map((line, i) => (
                <div
                  key={i}
                  className={
                    line.type === 'add'
                      ? 'px-2 py-0.5 bg-emerald-500/10 text-emerald-200'
                      : 'px-2 py-0.5 bg-red-500/10 text-red-200'
                  }
                >
                  {(line.type === 'add' ? '+ ' : '- ') + (line.text || ' ')}
                </div>
              ))}
              {preview.truncated && (
                <div className="px-2 py-1 text-[10px] opacity-60 bg-white/5">Preview shortened</div>
              )}
            </div>
            {canDecide && hunk.status === HUNK_PENDING && (
              <div className="p-2 flex gap-2">
                <button
                  onClick={() => onDecideHunk(hunk.id, 'accept')}
                  className="flex-1 px-3 py-1.5 rounded bg-white text-black text-xs font-medium hover:bg-white/90"
                >
                  Accept
                </button>
                <button
                  onClick={() => onDecideHunk(hunk.id, 'reject')}
                  className="flex-1 px-3 py-1.5 rounded border border-white/20 text-xs font-medium hover:bg-white/10"
                >
                  Reject
                </button>
              </div>
            )}
          </div>
        );
      })}
      {usageLine}
    </div>
  );
}
