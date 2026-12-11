import http from 'node:http';
import { openDb } from './db.js';
import { createApp } from './app.js';

const port = Number(process.env.PORT || 8080);
const db = openDb(process.env.DB_PATH || 'data/coi.db');
const server = http.createServer(createApp({ db, baseUrl: process.env.BASE_URL || `http://localhost:${port}` }));
server.listen(port, () => console.log(`COI tracker on http://localhost:${port}`));
