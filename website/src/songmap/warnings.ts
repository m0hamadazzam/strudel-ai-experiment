import { maskAt } from './mask';
import type { Layer, Warning } from './types';

const listCycles = (cycles: number[]) =>
  cycles.length > 4 ? `${cycles.slice(0, 3).join(', ')} and ${cycles.length - 3} more` : cycles.join(', ');

/** Layers that never play, or go silent on cycles their mask says they should play. */
export function findWarnings(layers: Layer[], length: number, masks: Map<string, boolean[]>): Warning[] {
  const warnings: Warning[] = [];
  for (const layer of layers) {
    if (layer.muted || layer.cells.length < length || layer.cells.includes(undefined)) continue;
    const mask = masks.get(layer.id);
    const expected = layer.cells.flatMap((_, cycle) => (!mask || maskAt(mask, cycle) ? [cycle] : []));
    const silent = expected.filter((cycle) => layer.cells[cycle]!.count === 0 && !layer.cells[cycle]!.maybe);
    if (!expected.length) continue;
    if (silent.length === expected.length) {
      warnings.push({ layer: layer.id, message: `${layer.name} never plays` });
    } else if (silent.length) {
      warnings.push({
        layer: layer.id,
        message: `${layer.name} is silent on cycle${silent.length > 1 ? 's' : ''} ${listCycles(silent)}`,
      });
    }
  }
  return warnings;
}
