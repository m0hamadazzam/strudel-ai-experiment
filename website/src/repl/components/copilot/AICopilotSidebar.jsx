import { ChevronLeftIcon, XMarkIcon } from '@heroicons/react/16/solid';
import cx from '@src/cx.mjs';
import { setAICopilotSidebarWidth, setIsAICopilotSidebarOpened, useSettings } from '@src/settings.mjs';
import { useEffect, useRef, useState } from 'react';
import { useCopilotAgent } from './agent/useCopilotAgent';
import CopilotInput from './CopilotInput';
import CopilotMessageList from './CopilotMessageList';
import { formatTokens } from './copilotShared';

const MIN_WIDTH = 240;
const MAX_WIDTH = 800;
const MAX_INPUT_HEIGHT = 160;

/** Drag the left edge to resize the sidebar. */
function useResizeHandle() {
  const [isResizing, setIsResizing] = useState(false);
  useEffect(() => {
    if (!isResizing) return;
    const onMove = (e) =>
      setAICopilotSidebarWidth(Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, window.innerWidth - e.clientX)));
    const onUp = () => setIsResizing(false);
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
  }, [isResizing]);
  return (e) => {
    e.preventDefault();
    setIsResizing(true);
  };
}

/**
 * Right-hand AI copilot sidebar: layout, input and header.
 * The agent logic lives in `useCopilotAgent`; rendering in CopilotMessageList.
 *
 * @param {{ context: { editorRef?: React.RefObject<any> } }} props
 */
export default function AICopilotSidebar({ context }) {
  const { isAICopilotSidebarOpen, aiCopilotSidebarWidth } = useSettings();
  const agent = useCopilotAgent(context?.editorRef);
  const [input, setInput] = useState('');
  const textareaRef = useRef(null);
  const onResizeStart = useResizeHandle();

  const fitTextarea = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, MAX_INPUT_HEIGHT)}px`;
    el.style.overflowY = el.scrollHeight > MAX_INPUT_HEIGHT ? 'auto' : 'hidden';
  };

  const send = (text = input) => {
    if (!text.trim() || agent.isBusy) return;
    agent.send(text.trimEnd());
    setInput('');
    requestAnimationFrame(fitTextarea);
  };

  if (!isAICopilotSidebarOpen) {
    return (
      <nav className="bg-lineHighlight h-full border-l border-white/10 min-w-12 max-w-12">
        <button
          onClick={() => setIsAICopilotSidebarOpened(true)}
          aria-label="open AI copilot panel"
          className="flex flex-col hover:bg-lineBackground items-center cursor-pointer justify-center w-full h-full"
        >
          <ChevronLeftIcon className="text-foreground opacity-50 w-6 h-6" />
        </button>
      </nav>
    );
  }

  const { sessionUsage } = agent;
  const totalTokens = sessionUsage.inputTokens + sessionUsage.outputTokens;

  return (
    <nav
      className="bg-lineHighlight group overflow-x-auto h-full border-l border-white/10 relative shrink-0"
      style={{ width: `${aiCopilotSidebarWidth}px` }}
    >
      <style>{`
        @keyframes strudelThinkingScan {
          0% { transform: translateX(-140%); opacity: 0; }
          15% { opacity: 1; }
          50% { transform: translateX(0%); opacity: 1; }
          85% { opacity: 1; }
          100% { transform: translateX(140%); opacity: 0; }
        }
      `}</style>
      <div
        onMouseDown={onResizeStart}
        className="absolute left-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-white/20 z-10"
      />
      <aside className="h-full bg-background text-foreground overflow-auto p-3 flex flex-col">
        <div className="flex justify-between items-center mb-2 gap-2">
          <div className="flex flex-col gap-0.5">
            <div className="font-bold">AI Copilot</div>
            {totalTokens > 0 && (
              <div className="text-[11px] opacity-70">
                Session: <span className="text-cyan-400/90 font-medium">{formatTokens(totalTokens)}</span> tokens
              </div>
            )}
          </div>
          <div className="flex items-center gap-1">
            {agent.messages.length > 0 && (
              <button
                onClick={agent.newChat}
                className="text-xs px-2 py-1 rounded border border-white/20 hover:bg-white/10"
              >
                New chat
              </button>
            )}
            <button
              onClick={() => setIsAICopilotSidebarOpened(false)}
              className={cx('text-foreground max-h-8 min-h-8 max-w-8 min-w-8 items-center justify-center p-1.5 flex')}
              aria-label="Close AI Copilot"
            >
              <XMarkIcon />
            </button>
          </div>
        </div>

        <CopilotMessageList agent={agent} onPickHint={(hint) => send(hint)} />

        <CopilotInput
          input={input}
          isLoading={agent.isBusy}
          placeholder={aiCopilotSidebarWidth < 300 ? 'Describe…' : 'Describe what you want'}
          textareaRef={textareaRef}
          onChange={(e) => {
            setInput(e.target.value);
            requestAnimationFrame(fitTextarea);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          onSend={() => send()}
          onStop={agent.stop}
        />
      </aside>
    </nav>
  );
}
