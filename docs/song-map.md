# Song map

A timeline under the editor, worked out from your code. Each `$name:` block is a lane, and each column is one cycle.
Nothing is recorded: the map asks the patterns what they would play, so it updates every time you evaluate.

## Open it

Press `⌥M` (`Alt+M`) or click the "Song map" bar under the editor. Drag its top edge to resize it
(or focus the edge and use the up and down arrow keys).

## Add a layer

Layers come from the code. Add a line with a label and evaluate (`Ctrl+Enter`):

```js
$pad: note("<c3 eb3>").s("sawtooth").lpf(800).mask("<0!8 1!24>")
```

A `pad` lane appears. Some details:

- Unnamed `$:` blocks show up as `layer`.
- `_$pad:` or `$pad_:` mutes a block, and its lane turns grey.
- Code with no labels at all shows up as a single `pattern` lane.
- How long the map is comes from the longest `<...>` sequence in the code, between 16 and 256 cycles.

## Read it

- A bar is drawn for every cycle where the layer plays. Its height follows pitch, or the number of notes for drums.
- Faded bars come from randomness (`degrade`, `sometimes`, `rand`…), so what you hear may differ.
- Hover a cycle to see how many notes it plays.
- The yellow line is the playhead. It follows the music and scrolls the map.
- A warning chip shows layers that are silent where they should play. Click it to highlight that layer and its code.

## Do things from the map

- **Jump**: click the ruler or a lane to move the music to that cycle. It keeps playing.
  (Not available with the sync clock setting.)
- **Find the code**: click a lane name to highlight its block in the editor (click again to clear).
  Putting the cursor inside a block highlights its lane.
- **Move where a layer starts or ends**: hover a lane and drag the white handle at either end of a playing range.
- **Cut a gap**: hold `Shift` and drag across a lane.
- **Zoom**: the `−` and `+` buttons, or `Ctrl`/`⌘` + mouse wheel.
- **Edits now / 4 / 8**: when set to 4 or 8, every evaluated change, typed or made from the map, waits for the next
  4 or 8 cycle boundary. A chip shows the cycle it lands on. This only applies while the music is playing.

A drag or a cut doesn't change anything until you confirm it. A small window shows the line before and after:

- `Enter` or **Apply** writes the new `.mask("<...>")` into the code and evaluates it.
- `Esc` or **Cancel** throws the change away.
- `Ctrl+Z` / `⌘Z` in the editor undoes it like any other edit.

A lane shows "edit in code" when its mask can't be rewritten safely. That happens when the mask:

- isn't a plain on/off sequence
- has `.slow()` or another time change after it
- is one of several masks on the block

## Code only, for now

- Adding, removing, renaming or reordering layers.
- Changing notes, sounds or effects.

## Sections

Name the parts of the song with `form()`, then say where each block plays:

```js
form("intro:8 build:8 drop:16 break:8 drop:16 outro:8")
$drums: s("bd*4, hh*8").during("build drop")
$chords: chord("<Cm7 Ab^7>").voicing().at("break", x => x.lpf(400))
```

- `.during("drop build")` plays a block only in those sections. `.at("break", fn)` changes it only there.
- The form loops. `form("...", { loop: false })` stops the song at the end.
- The map shows the form as a bar above the lanes and hatches cycles where `.during()` hides a block.
- In the bar: drag a border (or focus it and use `←`/`→`, `Shift` for 4 cycles), `Enter` renames,
  `⌘D` duplicates, `Delete` removes. Each change rewrites the `form("...")` string and undoes in one step.

## `.autobuild(sections)`

`.autobuild(sections)` opens a filter and raises the gain over the 4 cycles before each section starts.
`.autobuildBy(8, sections)` builds over 8 cycles instead:

```js
$pad: chord("<Cm7 Ab^7>").voicing().s("sawtooth").autobuild("<0!4 1!12>")
$pad: chord("<Cm7 Ab^7>").voicing().s("sawtooth").autobuild("drop")
```

## Shortcuts

| Key                    | What it does                    |
| ---------------------- | ------------------------------- |
| `⌥M` / `Alt+M`         | Open or close the map           |
| `Shift` + drag         | Cut a range out of a lane       |
| `Enter` / `Esc`        | Apply or cancel a map edit      |
| `Ctrl`/`⌘` + wheel     | Zoom                            |
| `↑` / `↓` on the edge  | Resize the panel                |

The code lives in `website/src/songmap/` (engine, editor link, UI) and `website/src/score/` (lookahead, autobuild).
