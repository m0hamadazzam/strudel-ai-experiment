import { SparklesIcon } from '@heroicons/react/16/solid';
import type { EditorRef } from '../agent/editor';
import { useCopilotAgent } from '../agent/useCopilotAgent';
import Composer from './Composer';
import Header from './Header';
import MessageList from './MessageList';
import ResizeHandle from './ResizeHandle';
import './sidebar.css';
import { useIsNarrow, useSidebarToggle } from './useSidebarLayout';

const COMPACT_WIDTH = 320;

function CollapsedRail({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      onClick={onOpen}
      aria-label="Open copilot"
      title="Open copilot (⌘I)"
      className="flex h-full w-10 shrink-0 justify-center border-l border-muted pt-3 text-foreground/60 hover:bg-lineHighlight hover:text-foreground"
    >
      <SparklesIcon className="h-4 w-4" />
    </button>
  );
}

export default function Sidebar({ context }: { context: { editorRef?: EditorRef } }) {
  const { isOpen, width, open, close, panelRef, composerRef } = useSidebarToggle(context.editorRef);
  const agent = useCopilotAgent(context.editorRef);
  const isNarrow = useIsNarrow();
  if (!isOpen) return <CollapsedRail onOpen={open} />;

  const total = agent.sessionUsage.inputTokens + agent.sessionUsage.outputTokens;
  const placement = isNarrow ? 'fixed inset-y-0 right-0 z-[120] shadow-2xl' : 'relative';
  return (
    <>
      {isNarrow && <div aria-hidden onClick={close} className="fixed inset-0 z-[110] bg-black/40" />}
      <aside
        ref={panelRef}
        aria-label="Copilot"
        onKeyDown={(e) => isNarrow && e.key === 'Escape' && close()}
        style={{ width: isNarrow ? `min(${width}px, 100vw)` : width }}
        className={`copilot-enter flex h-full shrink-0 flex-col border-l border-muted bg-background text-foreground ${placement}`}
      >
        {!isNarrow && <ResizeHandle width={width} />}
        <Header totalTokens={total} canReset={agent.messages.length > 0} onNewChat={agent.newChat} onClose={close} />
        <MessageList agent={agent} onPick={agent.send} />
        <div className="p-3 pt-0">
          <Composer
            ref={composerRef}
            isBusy={agent.isBusy}
            compact={width < COMPACT_WIDTH}
            onSend={agent.send}
            onStop={agent.stop}
          />
        </div>
      </aside>
    </>
  );
}
