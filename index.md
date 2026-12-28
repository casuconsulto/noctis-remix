# noctis remix — index

agents: read this first. procedural-galaxy wandering game, free mode
first. design + attributions: SPEC.md (oz decisions section 2,
tacitus proposals section 3, open questions section 4, slice 1
section 6). spec copy: `~/workspace/specs/specs/noctis-remix/SPEC.md`.

- README.md: front door — what it is, run it, tests, layout.
- main.go: go stdlib service, static game + json api, socket
  activation + idle exit.
- public/gen.js: deterministic galaxy/trait-soup generation.
- public/app.js: game client (galaxy/system/surface, naming,
  taxonomy, notebook, guide, sub-etha).
- casu.json / casu-plugin.js: casu manifest + plug-in signature;
  casu verb, infra viewer, mcp are debt by name in casu.json.
- deploy: deploy-budget registry entry `noctis-remix`, preview only,
  socket-activated on ec2 :8152. canonical flip is oz's call.
