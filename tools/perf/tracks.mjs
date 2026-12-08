import { caverave, flatrave } from '../../website/src/repl/tunes.mjs';

export const demoSong = `setcpm(124/4)
$kick: s("bd*4").bank("RolandTR909").mask("<0!4 1!28>")
$hats: s("[~ hh]*4").bank("RolandTR909").gain(.5).mask("<0!8 1!24>")
$bass: note("<c2 c2 eb2 g1>").struct("x(5,8)").s("sawtooth").lpf(sine.range(300,1800).slow(8)).mask("<0!4 1!12 0!4 1!12>")
$chords: chord("<Cm7 Abmaj7 Eb Bb>").voicing().s("piano").room(.4)
$lead: n("0 2 4 <6 7>").scale("C:minor").s("triangle").delay(.3).mask("<0!16 1!16>")`;

export const tracks = {
  default: '$: s("[bd <hh oh>]*2").bank("tr909").dec(.4)',
  demo: demoSong,
  caverave,
  flatrave,
};
