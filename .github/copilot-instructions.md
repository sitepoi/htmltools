# Codebase development rules

## Tool documentation updates

- On every code change for a tool, update ONLY that tool's `docs/ssot.html` in addition to the app code, harness and tests required by the change.
- Do NOT update any other file in the tool's `docs/` folder unless the user explicitly says "update all docs for the tool" (or directly asks for that specific docs refresh). This includes `index.html`, `help.html`, `webpage.html`, `webpage-export.html`, `presentation.html`, `social.html`, `updates.html`, `profiles.html`, and everything under `screenshots/`.
- Do NOT run docs or screenshot refresh scripts after a code change unless the user asked for the docs update: `npm run docs:index-code`, `npm run docs:index-shots`, `npm run docs:profiles`, `npm run webpage:export`, `npm run screenshots`, `npm run docs:generate`, `npm run docs:init`.
- All helper docs and screenshots stay exactly as they are between explicit docs-update requests. The SSOT is the only documentation file that must stay in sync with every code change.
