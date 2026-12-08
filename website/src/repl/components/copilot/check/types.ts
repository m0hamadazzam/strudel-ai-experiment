import type { Node } from 'estree';

export type CheckErrorKind = 'syntax' | 'mini' | 'forbidden' | 'unknown-function' | 'unknown-sound';

export interface CheckError {
  kind: CheckErrorKind;
  message: string;
  line?: number;
  column?: number;
  name?: string;
}

export interface CheckResult {
  ok: boolean;
  errors: CheckError[];
  soundsLoaded: boolean;
  scopeLoaded: boolean;
}

export type Sounds = Record<string, unknown>;

export type Scope = Record<string, unknown> & {
  Pattern?: { prototype: object };
  soundMap?: { get?: () => Sounds | undefined };
};

export type Located<T extends Node = Node> = T & { start: number; end: number };

export interface MiniLeaf {
  source_?: unknown;
  location_: { start: { offset: number } };
}
