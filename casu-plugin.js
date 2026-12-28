/** vendored casu plug-in signature for noctis-remix: declares local facts only; casu declares policy/gates. */
export default {
  project: "noctis-remix",
  type: "service",
  traits: ["game", "procedural", "go-stdlib", "socket-activated"],
  workpaths: ["new-project"],
  kb: ["taxonomy", "laziness", "embed"],
  doctorChecks: ["index", "tests", "plugin", "embed"],
  locations: { index: "index.md", tests: "tests/" },
  rollback: "remove registry entry, caddy snippet, units, /home/ubuntu/noctis-remix-preview; guide store is data/data.json there",
};
