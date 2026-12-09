import { form } from './song';

export { firstCycleValues, isSectionList, parseForm, sectionAt, type Form, type Section } from './form';
export { at, during, form, formHooks, getForm, inSections } from './song';

// Top-level functions for the REPL's eval scope; pattern methods register themselves.
export const scope = { form };
