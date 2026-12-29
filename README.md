# noctis remix (working title)

a remix of Noctis — Alessandro Ghignola's procedural-galaxy wandering
game — with more features. oz: "no man's sky v0 is noctis."

wander a deterministic procedural galaxy shared with other travelers.
land on planets, walk among critters and growth generated from a soup
of hidden traits, observe them, and name what you find — literally any
entity, by your own act of identification. names never resolve
automatically: a name in the guide is another traveler's claim, and
assigning it to a wild critter is you agreeing with their taxonomy.
define your own classes, keep a notebook, publish guide entries when
you choose, build memorials for whoever comes next, and broadcast on
the sub-etha (in-fiction faster-than-light messaging, borrowed from
the hitchhiker's guide), slowly, with no guarantee anyone receives it.

free pilots first: architects and scholars who forewent survival.
cosmonaut mode — hunger, crafting, food, flares, death — is a later
layer on the same universe. the full design, with oz's decisions,
tacitus's (oz's ai collaborator) unratified proposals, and open
questions kept separate, is in [SPEC.md](SPEC.md); slice 1 is
defined in its section 6. if you read one section, read section 2
(the decisions) and section 4 (what's still open).

## run it

one go standard-library service; no dependencies.

```sh
go build -o noctis-remix .
PORT=8152 ./noctis-remix
# open http://127.0.0.1:8152/
```

configuration by environment: `PORT` (8152), `HOST` (127.0.0.1),
`NOCTIS_DATA_FILE` (guide/memorial/transmission store, json),
`NOCTIS_TOKEN_FILE` (deploy proof token).

the game also works with the api unreachable: your notebook, names,
and taxonomy live in your browser, and entries you publish offline
are kept locally. the shared traces — other travelers' guide entries,
memorials, presence, sub-etha — need the service.

## tests

```sh
go test ./...
node tests/gen.test.js
```

## layout

- `main.go` — service: static game + json api (guide, memorials,
  presence, sub-etha transmissions with propagation delay)
- `public/gen.js` — deterministic galaxy/system/planet/trait-soup
  generation; same seed, same universe for every pilot
- `public/app.js` — the game: galaxy, system, and surface wandering;
  observation, naming, taxonomy, notebook, guide, sub-etha
- `tools/make-og.py` — regenerates `public/og.png` (1200×630)

## glossary

| term | meaning |
|---|---|
| tacitus | the maintainer's AI agent |
