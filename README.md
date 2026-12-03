# The Quiet Between Stars

A choose-your-path web comic inspired by *Atmosphere* by Taylor Jenkins Reid, drawn in a black-and-white, pencil-on-paper style that recalls *Heartstopper*.

December 1991: Mara is CAPCOM in Mission Control, the only voice the shuttle crew hears from the ground, when a spacewalk goes wrong. The astronaut outside is Elena, the woman she loves. The story moves between that live crisis and the years that led up to it, from 1984 to 1991. You read a prologue and five chapters. Each chapter ends with a choice, and your choices change lines, pages and the ending later on. There are three endings.

Made for the *Computational Design* course (MOME, Semester 1). The code and story were written with AI assistance, and the character and background art was AI-generated.

---

## How to run it

No install or build step is needed. It's plain HTML, CSS and JavaScript.

**Option 1: open the file.** Double-click `index.html` to open it in a browser. Your choices still carry between chapters through the chapter links.

**Option 2: use a local web server (recommended).** In the project folder:

```powershell
python -m http.server 8765
```

Then open <http://localhost:8765> in your browser.

**How to play**
- Start on the cover (`index.html`). Chapters unlock as you finish them.
- Turn pages with the **back / next** buttons or the **← / →** arrow keys.
- When a choice appears, you can't go on until you pick one.
- When you finish, the cover shows the story as *finished* and offers **restart the story**.
- It works on phones too. On narrow screens the panels stack into one column.

---

## Project structure

```
index.html            Cover, chapter list and prologue
chapter_01.html       Chapter 1 – The Call (1984)
chapter_02.html       Chapter 2 – Star-stuff (1985–1986)
chapter_03.html       Chapter 3 – The Things We Hide (1987–1991)
chapter_04.html       Chapter 4 – The Loop (29 Dec 1991)
chapter_05.html       Chapter 5 – The Colour of Home (29 Dec 1991) + the three endings
engine/
  comic.js            Shared comic engine (reader, choices, saving, layout, motion)
  comic.css           Paper look, the two eras, panels, speech bubbles, lettering
assets/
  backgrounds/        Location art
  characters/         Character art (poses, faces, outfits)
  objects/            Props (e.g. the floating gloves)
  story/              The script: prologue, chapters and endings as text
  reference/          characters.txt, places.txt, objects.txt, game_flow.txt
```

The text files in `assets/story` and `assets/reference` are the readable script and design bible. The game itself doesn't load them; the chapter HTML files contain the same story as data.

---

## Technical details

### Chapters are data
Every page is built by one shared engine, `engine/comic.js`. Each chapter file only describes its content and passes it to `Comic.start({...})`:

```js
{ era: "past", year: "Spring 1984", panels: [
  { w: 3, h: "tall", bg: "MARA_OFFICE",
    figs: [{ c: "Mara", p: "body/civilian_standing", flip: true }],
    text: [["say", "r", "Yes. Yes! Sorry…"]] } ] },
{ choice: { id: "CHOICE_01_COURAGE", options: [
  { key: "C1_A", text: "“No. I'm terrified.”", set: { courage: "admitted" } } ] } }
```

A page holds panels. Each panel has a width, a height, a background, figures (characters and props), lettering (speech, thought, captions, sound effects) and optional doodles. Any page or panel can have a `when` condition, so it only appears if an earlier choice set a certain flag.

### Choices and branching
| Chapter | Choice ID | Flag it sets |
|---|---|---|
| 1 | `CHOICE_01_COURAGE` | `courage`: `admitted` / `hidden` |
| 2 | `CHOICE_02_THE_DOOR` | `together`: `1986` / `1987` |
| 3 | `CHOICE_03_THE_WARNING` | `warning`: `broke_up` / `told` |
| 4 | `CHOICE_04_THE_TRUTH` | `truth`: `told` / `waited` |
| 5 | `CHOICE_05_FINAL` | `final`: `her_call` / `procedure` / `open_loop` |

Choices from chapters 1–4 change lines and pages in later chapters. The final choice picks one of three endings: **A – The Colour Blue**, **B – The Weight of Procedure**, **C – A Different Kind of Courage**.

### Saving progress
- Progress is a small state object: `{ flags, choices, reached, rev }`.
  - `flags`: the story flags in the table above.
  - `choices`: which option you picked at each choice.
  - `reached`: how far you've unlocked; the cover uses it to unlock chapters and to tell when the story is finished.
  - `rev`: a counter that goes up on every save.
- The state is saved in the browser's **localStorage** under the key `qbs_state_v1`.
- It is also added to every chapter link as a `?s=` URL parameter (base64-encoded), so choices carry over even when localStorage isn't available, for example when the files are opened straight from disk.
- When both copies exist, the one with the higher `rev` wins, so reloading a page never undoes a choice.
- **restart the story** and **start over (forget my choices)** on the cover clear the saved state.

### Layout rules
- **Two eras:** past pages (1984–1991) look like warm pencil on paper with handwritten dates. Present-day pages (the live mission) use a cooler, washed-out palette, a red **LIVE** indicator with a mission clock, and typewriter captions.
- **Faces stay clear:** figures are shrunk or re-cropped so speech bubbles never cover a face. Panels grow taller on small screens when the lettering needs more room.
- **Matching sizes:** figures of the same kind (standing, torso, face) are drawn at the same scale within a panel. Children are drawn smaller. Pippa is smaller as a child and closer to adult size as a teenager.
- **Facing direction:** all the character art faces the same way, so the engine mirrors whoever stands on the right of a panel.

### The look
- The art is stored in colour. CSS filters turn it pencil-grey when it's drawn.
- A faint noise texture adds paper grain, and an SVG displacement filter makes panel borders look hand-inked.
- Fonts (Google Fonts): **Patrick Hand** for dialogue, **Caveat** for titles and dates, **Courier Prime** for present-day captions.
- Doodles of drifting leaves and spinning stars appear only in tender moments. They're animated with the Web Animations API, and the stars wander behind the characters and can float out of frame.

### Caching
The stylesheet and script are loaded with version tags (`comic.css?v=…`, `comic.js?v=…`). If you change the engine, raise the number so browsers load the new file.

---

## Credits
- Story inspired by *Atmosphere* by Taylor Jenkins Reid. Visual style inspired by *Heartstopper* by Alice Oseman. This is a fan-made student project, and the characters and dialogue in this version are original.
- Art: AI-generated character and background assets, adjusted by hand.
- Code: written with Claude (Anthropic) through vibe coding, then reviewed and directed by the author.
