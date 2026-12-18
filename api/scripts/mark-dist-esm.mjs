// The compiled files are ES modules, and Node decides that from the nearest
// package.json. Vercel deploys `dist/` on its own, without this package's
// package.json above it, so `dist/` gets one that says so.
import { writeFileSync } from 'node:fs';

writeFileSync('dist/package.json', `${JSON.stringify({ type: 'module' })}\n`);
