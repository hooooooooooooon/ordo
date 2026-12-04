import { DatabaseSync } from 'node:sqlite';
import { resolve, dirname } from 'node:path';
import { mkdirSync, existsSync, copyFileSync, renameSync, unlinkSync } from 'node:fs';
const [mode, argument] = process.argv.slice(2);
const dbPath = resolve(process.env.DESIGN_PM_DB ?? 'data/design-pm.sqlite');
if (!argument || !['backup', 'restore'].includes(mode ?? ''))
    throw Error('Usage: node --experimental-strip-types scripts/backup.ts backup|restore <file.sqlite>');
const file = resolve(argument);
if (file === dbPath)
    throw Error('Source and destination must differ.');
function check(p: string) { const db = new DatabaseSync(p, { readOnly: true }); try {
    const integrity = db.prepare('PRAGMA integrity_check').get();
    if (integrity?.integrity_check !== 'ok' || db.prepare('PRAGMA foreign_key_check').all().length)
        throw Error('Invalid backup');
    for (const t of ['schema_migrations', 'projects', 'activities', 'checklists', 'bod', 'decisions', 'deliverables', 'dependencies', 'activity_checklists', 'history'])
        if (!db.prepare('SELECT 1 FROM sqlite_master WHERE type=? AND name=?').get('table', t))
            throw Error('Invalid schema: ' + t);
    if (!db.prepare('SELECT 1 FROM schema_migrations WHERE name=?').get('0000_initial.sql'))
        throw Error('Unsupported schema version');
}
finally {
    db.close();
} }
if (mode === 'backup') {
    if (!existsSync(dbPath) || existsSync(file))
        throw Error('Source missing or destination already exists.');
    mkdirSync(dirname(file), { recursive: true });
    const db = new DatabaseSync(dbPath);
    try {
        db.prepare('VACUUM INTO ?').run(file);
    }
    finally {
        db.close();
    }
    check(file);
    console.log('Backup verified:', file);
}
else {
    if (!existsSync(file))
        throw Error('Backup missing');
    check(file);
    if (existsSync(dbPath + '-wal') || existsSync(dbPath + '-shm'))
        throw Error('Stop application and close SQLite before restore. WAL/SHM still exists.');
    mkdirSync(dirname(dbPath), { recursive: true });
    const temp = dbPath + '.restore-' + Date.now();
    copyFileSync(file, temp);
    check(temp);
    const old = dbPath + '.before-restore-' + Date.now();
    if (existsSync(dbPath))
        renameSync(dbPath, old);
    try {
        renameSync(temp, dbPath);
    }
    catch (e) {
        if (existsSync(old))
            renameSync(old, dbPath);
        if (existsSync(temp))
            unlinkSync(temp);
        throw e;
    }
    console.log('Restored:', dbPath, 'Previous file:', existsSync(old) ? old : 'none');
}
