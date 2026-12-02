import { build } from 'astro';
import { rm, writeFile } from 'node:fs/promises';

// Do a static export locally. Only the contents of dist belong on the web host.
process.env.CHASEAWAY_HOSTINGER = '1';
await build({});
const output = new URL('../dist/', import.meta.url);
await rm(new URL('_routes.json', output), { force: true });
await writeFile(new URL('.htaccess', output), 'DirectoryIndex index.html\nErrorDocument 404 /404.html\n');

