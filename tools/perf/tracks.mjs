import { caverave, flatrave } from '../../website/src/repl/tunes.mjs';
import { demoSong } from '../../website/src/songmap/demo.mjs';

export const tracks = {
  default: '$: s("[bd <hh oh>]*2").bank("tr909").dec(.4)',
  demo: demoSong,
  caverave,
  flatrave,
};
