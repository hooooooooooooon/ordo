import { openStore } from '../app/server/store.ts';
const s = openStore();
s.db.close();
console.log('Migrations applied.');
