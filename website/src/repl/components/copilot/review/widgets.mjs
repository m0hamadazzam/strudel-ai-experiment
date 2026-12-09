import { Decoration, EditorView, WidgetType } from '@codemirror/view';
import { decidePatchHunk } from './commands.mjs';
import { patchReviewField, pendingHunks } from './field.mjs';

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
};

const button = (label, variant, onClick) => {
  const node = el('button', `cm-aiPatchButton cm-aiPatchButton${variant}`, label);
  node.onclick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    onClick();
  };
  return node;
};

const controls = (...buttons) => {
  const node = el('div', 'cm-aiPatchControls');
  node.append(...buttons);
  return node;
};

class HunkWidget extends WidgetType {
  constructor(hunk) {
    super();
    this.hunk = hunk;
  }

  eq(other) {
    return this.hunk.id === other.hunk.id && this.hunk.newText === other.hunk.newText;
  }

  toDOM(view) {
    const { id, op, newText } = this.hunk;
    const container = el('div', 'cm-aiPatchWidget');
    container.append(
      el('div', 'cm-aiPatchWidgetHeader', `Copilot ${op}`),
      newText
        ? el('pre', 'cm-aiPatchAddPreview', newText)
        : el('div', 'cm-aiPatchDeletePreview', 'Deletes highlighted code'),
      controls(
        button('Accept', 'Accept', () => decidePatchHunk(view, id, 'accept')),
        button('Reject', 'Reject', () => decidePatchHunk(view, id, 'reject')),
      ),
    );
    return container;
  }

  ignoreEvent() {
    return false;
  }
}

class ToolbarWidget extends WidgetType {
  eq() {
    return true;
  }

  toDOM(view) {
    const decideAll = (action) => {
      for (const hunk of pendingHunks(view.state).sort((a, b) => a.start - b.start)) {
        decidePatchHunk(view, hunk.id, action);
      }
    };
    const container = el('div', 'cm-aiPatchWidget cm-aiPatchToolbar');
    container.append(
      controls(
        button('Accept all', 'Accept', () => decideAll('accept')),
        button('Reject all', 'Reject', () => decideAll('reject')),
      ),
    );
    return container;
  }

  ignoreEvent() {
    return false;
  }
}

export function buildDecorations(state) {
  const hunks = pendingHunks(state).sort((a, b) => a.start - b.start || a.end - b.end);
  if (hunks.length === 0) return Decoration.none;
  const marks = [Decoration.widget({ widget: new ToolbarWidget(), side: -1, block: true }).range(0)];
  for (const hunk of hunks) {
    if (hunk.end > hunk.start) marks.push(Decoration.mark({ class: 'cm-aiPatchRemove' }).range(hunk.start, hunk.end));
    marks.push(Decoration.widget({ widget: new HunkWidget(hunk), side: 1, block: true }).range(hunk.end));
  }
  return Decoration.set(marks, true);
}

export const patchReviewDecorations = EditorView.decorations.compute([patchReviewField], buildDecorations);
