import 'dotenv/config';
import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { connectDatabase } from './db/connection.js';
import { migrate } from './db/migrate.js';
import { SystemClock } from './utils/clock.js';

const config = loadConfig();
const db = connectDatabase(config.databasePath);
migrate(db);
const app = createApp({ db, clock: new SystemClock(), config });

app.listen(config.port);
