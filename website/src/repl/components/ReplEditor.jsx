import { Code } from '@src/repl/components/Code';
import Loader from '@src/repl/components/Loader';
import { BottomPanel, MainPanel, RightPanel } from '@src/repl/components/panel/Panel';
import UserFacingErrorMessage from '@src/repl/components/UserFacingErrorMessage';
import { useSettings } from '@src/settings.mjs';
import CopilotSidebar from './copilot/ui/Sidebar';
import SongMap from '@src/songmap/ui/SongMap';

// type Props = {
//  context: replcontext,
// }

export default function ReplEditor(Props) {
  const { context, docs, ...editorProps } = Props;
  const { containerRef, editorRef, error, init, pending } = context;
  const settings = useSettings();
  const { panelPosition, isZen } = settings;
  const isEmbedded = typeof window !== 'undefined' && window.location !== window.parent.location;

  return (
    <div className="h-full flex flex-col relative" {...editorProps}>
      <Loader active={pending} />
      <div className="flex flex-col grow overflow-hidden">
        {/* <MainPanel context={context} isEmbedded={isEmbedded} className="hidden sm:block" /> */}
        <MainPanel context={context} isEmbedded={isEmbedded} />
        <div className="flex overflow-hidden h-full">
          <div className="flex flex-col grow min-w-0 overflow-hidden">
            <Code containerRef={containerRef} editorRef={editorRef} init={init} />
            {!isEmbedded && <SongMap context={context} />}
          </div>
          {!isZen && panelPosition === 'right' && <RightPanel context={context} docs={docs} />}
          {!isZen && <CopilotSidebar context={context} />}
        </div>
      </div>
      <UserFacingErrorMessage error={error} />
      {!isZen && panelPosition === 'bottom' && <BottomPanel context={context} docs={docs} />}
      {/* <MainPanel context={context} isEmbedded={isEmbedded} className="block sm:hidden" /> */}
    </div>
  );
}
