import { patchReviewField } from './field.mjs';
import { patchReviewDecorations } from './widgets.mjs';

export * from './commands.mjs';
export const patchReviewExtension = [patchReviewField, patchReviewDecorations];
