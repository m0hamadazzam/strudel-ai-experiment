# Song map: user test plan

Goal: find out whether live coders understand and use the song map, and whether it ever gets in the way of playing.

## Who

Five live coders: two who use Strudel weekly, two who know TidalCycles or Sonic Pi but not Strudel,
and one producer who works in a DAW and has never live coded.

## Setup (45 min each, remote, screen and audio shared)

- Build from the `song-map` branch, map closed, quantized edits off.
- Load the demo song (`website/src/songmap/demo.mjs`) for tasks 1 to 4; tasks 5 and 6 use their own code.
- Think aloud. Do not explain the map before task 1.

## Tasks

1. Press play. "Without reading the code, when does the lead come in?" (Do they find and open the map?)
2. "Something is wrong with the chords. What is it?" (Do they notice the warning and the gaps? Do they find `Abmaj7`?)
3. "Make the hats come in 4 cycles later." (Drag versus typing in the code; do they read the diff?)
4. "Cut the bass for cycles 24 to 27 to make a break." (Shift-drag discovery; undo after a wrong cut.)
5. "Jump to the drop and listen." (Ruler or lane click while playing.)
6. Bring a track of their own, open the map and talk through what it shows. Then try "edits: 8" while changing it live.

## What to watch

- Time to the first useful answer from the map in tasks 1 and 2, compared with reading the code.
- Whether the map ever takes keyboard focus away from the editor or stops the music (it must not).
- Wrong mental models: is a lane a recording, or the code? Do faded "random" bars make sense?
- Drag precision on small cells, and whether "edit in code" blocks feel like a dead end.
- Whether the map is left open after the session, and for what.
- Audio dropouts or lag reported, with the browser and machine.

## After each session

- Three questions: what was most useful, what was confusing, what would make you keep it open?
- Note every bug with the code that caused it.
- Rate: "I understood my song's structure better" and "it got in my way while playing", 1 to 5.

Success: at least 4 of 5 answer task 1 from the map in under 30 s, nobody loses audio or focus,
and the median "got in my way" rating is 2 or lower.
