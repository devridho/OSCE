# React renderer verification

Three.js remains the default. Use **Coba Godot** on a station or start with `?renderer=godot`. **Gunakan Three.js** switches back without starting a new exam. Rest stations stay on Three.js. If the iframe errors or does not send `ready` within 30 seconds, React selects Three.js.

Verified in the Godot worktree with frozen Bun dependencies:

| Command | Result |
| --- | --- |
| `bun test src/godot` | 2 passed. Covered station payload projection, origin/source/channel checks, handshake order, overlay gating, station and item validation, and dispatch of inspect and all three actions. |
| `node node_modules/typescript/bin/tsc --noEmit` | Passed. |
| `node node_modules/vite/bin/vite.js build` | Passed. Vite transformed 1,678 modules. Warnings: existing config uses `__dirname`; JS chunk exceeds 500 kB. |

The Windows Bun script launcher failed to start Vite; the production build above ran the same installed Vite CLI through Node. Live engine input, overlay focus, countdown and renderer switching have not been browser-tested against the Godot export. No export was present at `public/godot/index.html` during this verification.
