import type { Expression, Super } from 'estree';
import type { MiniLeaf, Scope, Sounds } from './types';

// Things that only make sense in Node or a bundler, never in the REPL.
export const FORBIDDEN_IDENTIFIERS = new Set(['require', 'process', '__dirname', '__filename', 'module', 'exports']);

const BUILTIN_PROTOTYPES = [Array.prototype, String.prototype, Number.prototype, Promise.prototype, Object.prototype];
const NON_SOUND_ATOMS = new Set(['~', '-', '_']);

export interface NameContext {
  scope: Scope;
  declared: Set<string>;
  scopeLoaded: boolean;
}

export function isKnownMethod(
  object: Expression | Super,
  method: string,
  { scope, declared, scopeLoaded }: NameContext,
) {
  if (object.type === 'Identifier') {
    if (declared.has(object.name)) return true;
    const target = object.name in scope ? scope[object.name] : undefined;
    if (target != null && method in Object(target)) return true;
  }
  if (BUILTIN_PROTOTYPES.some((proto) => method in proto)) return true;
  if (!scopeLoaded || !scope.Pattern) return true;
  return method in scope.Pattern.prototype;
}

// "bd:3" -> "bd". Numbers and rests are not sound names.
export function soundNameOf(leaf: MiniLeaf) {
  const source = String(leaf.source_ ?? '').trim();
  if (!source || NON_SOUND_ATOMS.has(source)) return null;
  const name = source.split(':')[0];
  return !name || /^-?\d/.test(name) ? null : name;
}

export function isKnownSound(name: string, sounds: Sounds, banks: Set<string>) {
  const key = name.toLowerCase();
  if (key in sounds) return true;
  return [...banks].some((bank) => `${bank}_${key}` in sounds);
}

export function readSoundMap(scope: Scope): Sounds | undefined {
  try {
    return scope.soundMap?.get?.();
  } catch {
    return undefined;
  }
}
