import { CodeBracketIcon, PlusIcon, XMarkIcon } from '@heroicons/react/16/solid';
import { formatTokens } from './format';

interface Props {
  totalTokens: number;
  canReset: boolean;
  onNewChat: () => void;
  onClose: () => void;
}

const SOURCE_URL = 'https://github.com/m0hamadazzam/strudel-ai-experiment';

const iconButton =
  'grid h-7 w-7 place-items-center rounded-md text-foreground/70 hover:bg-lineHighlight hover:text-foreground';

export default function Header({ totalTokens, canReset, onNewChat, onClose }: Props) {
  return (
    <header className="flex min-h-10 items-center justify-between gap-2 border-b border-muted px-3">
      <div className="flex items-baseline gap-2">
        <h2 className="text-sm font-semibold">Copilot</h2>
        {totalTokens > 0 && (
          <span className="text-[11px] text-foreground/50" title="Tokens used in this chat">
            {formatTokens(totalTokens)} tokens
          </span>
        )}
      </div>
      <div className="flex items-center gap-1">
        <a
          href={SOURCE_URL}
          target="_blank"
          rel="noreferrer"
          aria-label="Source code (AGPL-3.0)"
          title="Source code (AGPL-3.0)"
          className={iconButton}
        >
          <CodeBracketIcon className="h-4 w-4" />
        </a>
        {canReset && (
          <button onClick={onNewChat} aria-label="New chat" title="New chat" className={iconButton}>
            <PlusIcon className="h-4 w-4" />
          </button>
        )}
        <button onClick={onClose} aria-label="Close copilot" title="Close (⌘I)" className={iconButton}>
          <XMarkIcon className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
