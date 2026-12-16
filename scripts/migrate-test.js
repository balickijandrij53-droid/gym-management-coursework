import 'dotenv/config';
import { spawnSync } from 'node:child_process';
const url=process.env.TEST_DATABASE_URL;
if(!url || url===process.env.DATABASE_URL || !new URL(url).pathname.endsWith('_test')) throw new Error('Separate test database required');
const result=spawnSync(process.execPath,['node_modules/prisma/build/index.js','migrate','deploy'],{stdio:'inherit',env:{...process.env,DATABASE_URL:url}});
process.exit(result.status ?? 1);
