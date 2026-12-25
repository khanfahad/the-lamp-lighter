# The Lamplighter: how it is made

One web page, no libraries, no pictures, no recordings. Everything is worked out from numbers: the building, the tiles, the light, the shadows, the music.
You carry a flame through an imagined medieval hospital and light eight lamps. Each lamp lights its room, shows the shadows of the people who were there,
adds a layer of sound and tells a short piece of checked history. The last lamp brings the sunrise. After that you can walk back through the building by daylight.

## Build it

    node build.mjs                 writes ../The Lamplighter.html
    node build.mjs other.html      writes somewhere else, for trying things out

Text, sound, movement and looks only need that. If you change the shape of the building (`src/geo.js`), work out the light again first. A Mac with Apple silicon takes about 95 seconds. Elsewhere it needs Embree 4 and an hour or more on four cores:

    bake/all.sh 1024 2048 24       rays per point, picture size, quality (lower is better)
    bake/all.sh 64 2048 26         a quick, rough one

`bake/export.mjs` writes the geometry out, `bake/bake.swift` follows the light with Metal ray tracing (`bake/bake.cpp` does the same on an ordinary processor), `bake/pack.mjs` packs the result into `baked/*.avif`.
The page checks that the light and the building belong together, so an old bake with a changed building stops with an error.

## Where things are (`src/`)

| File | What it does |
|---|---|
| `story.js` | Every word on screen, with its timing, and the Sources page |
| `game.js` | The night itself: walking, lighting, the hours, the sunrise, the walk by daylight |
| `geo.js` | The building and furniture. Also where you can walk, where the lamps are, and which walls carry shadows |
| `people.js` | The shadow figures |
| `voices.js` | Instruments, water, wind, birds and tunes, each worked out as sound samples |
| `music.js` | Decides what plays when, and how it travels through the rooms |
| `props.js` | Glass, flames, fountain, moth, birds, the city and its smoke, the lamp in your hand |
| `engine.js`, `shaders.js`, `tex.js`, `gl.js`, `sky.js` | Drawing: stone, tiles, wood, water, light, haze, sun, moon and stars |
| `nav.js` | Finding the way on foot, and how far each sound has to travel |
| `page.html`, `page.css` | Title, captions, buttons, end card |

`baked/stars.json` holds 230 real stars. The fainter ones between them are scattered by chance in `engine.js`, and the falling stars are in the sky part of `shaders.js`.

There is a cat in most of the scenes. Touch its shadow and it purrs (`catAt` in `game.js`, `cat` in `people.js`, `purr` in `voices.js`).

## Changing the words

Each room in `STOPS` has `beats`: `at` is seconds after the lamp is lit, `d` is seconds on screen. `NOW` has the lines for the walk by daylight.
Every line of history was checked against a source, and the Sources page says which, and what is only a story. Please keep it that way if you add any.

## Choices worth keeping

- People only ever appear as shadows.
- No Qur'an text used as decoration.
- Music is optional: "Water only" and "Silent" are on the title page.
- The page stores nothing and contacts nobody. It opens from a double-click, without internet.
- "Make a copy for someone", on the last card, writes the page out again with a name in `<html data-for="">`. The name goes nowhere else.

## Small helpers for testing

Add these to the address: `?nosound` (don't prepare sound), `?small` (phone quality), `?fixed` (don't lower the resolution when the computer is slow).
In the browser console, `LAMP.step(300)` moves time on by ten seconds and `LAMP.goTo(LAMP.next())` walks to the next lamp.

## What was tested

In Chrome: the whole night by mouse, by keyboard alone and by touch at phone size, with reduced motion, with each sound choice, the ending, the daylight walk and starting again.
In WebKit, the engine inside Safari: loading, drawing and the start of the sound.
The sound was checked by measurement (tuning, rhythm, loudness, clicks), not by ear. Not tested: Safari itself, Firefox, Windows, real phones.
