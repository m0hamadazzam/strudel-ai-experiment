import { demoSong } from '../demo.mjs';
import type { MapEditor } from './scheduler';

export default function Empty({ editor }: { editor: () => MapEditor | undefined }) {
  const loadDemo = () => {
    const mirror = editor();
    if (!mirror) return;
    mirror.setCode(demoSong);
    mirror.evaluate(false);
  };
  return (
    <div className="songmap-empty">
      <p className="text-foreground">Evaluate your code (Ctrl+Enter) to map your song.</p>
      <p>
        Give each layer a name like <code>$kick:</code> and it gets its own lane.
      </p>
      <button onClick={loadDemo}>Load the demo song</button>
    </div>
  );
}
