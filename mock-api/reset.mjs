import { copyFileSync } from 'node:fs';

copyFileSync(
  new URL('./db.seed.json', import.meta.url),
  new URL('./db.json', import.meta.url),
);
