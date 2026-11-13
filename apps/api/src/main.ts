import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { createApp } from './app.js';
import { loadEnv } from './config/env.js';

const env = loadEnv();
const app = await createApp();
app.enableShutdownHooks();
await app.listen(env.PORT);
new Logger('Amara').log(`API listening on http://localhost:${env.PORT}/api`);
