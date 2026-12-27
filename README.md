# SightReading.Booloff
  A Fork of Leafo's SightReading.Training

## <https://sightreading.training>

## New features!

• More notes

• Bigger intervals

• Jazz slider that randomly adds accidentals 

• Support for double sharps and double flats

• Exotic new key signatures like B-double-flat-Major!

• Various bug fixes

![screenshot](https://github.com/booloff/SightReading.Booloff/blob/master/chrome_app/SightReading.Booloff%20screenshot.png)

## Frontend development

The frontend is a React app that can be developed without the backend (Lua,
PostgreSQL, tup). All you need is Node:

```bash
npm install
npm run dev
```

Then open <http://localhost:3000/>. The dev server bundles with esbuild,
watches for changes, and reloads the page automatically. Backend-only features
(login, stats, the play-along song library) will not function in this mode;
everything else works, including MIDI input and output.

The full site build (backend + minified production assets) uses the
[tup](https://gittup.org/tup/) build system, see the Tupfiles in the repo.

