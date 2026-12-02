import { dev } from 'astro';

const path = process.env.CHASEAWAY_EDITOR === 'pages' ? '/cms/pages/' : '/cms/';
const server = await dev({ server: { host: '127.0.0.1', open: path } });
console.log(`Website editor: http://127.0.0.1:${server.address.port}${path}`);
