import { persistentAtom } from '@nanostores/persistent';

export const persisted = <T>(key: string, initial: T) =>
  persistentAtom<T>(key, initial, { encode: JSON.stringify, decode: JSON.parse });
