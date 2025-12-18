/**
 * Database Backup Script
 * Creates a backup of the database to prevent data loss
 */

import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const execAsync = promisify(exec);

async function backupDatabase() {
  try {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL environment variable is required');
    }

    // Extract connection details from DATABASE_URL
    const url = new URL(connectionString.replace('postgresql://', 'http://'));
    const host = url.hostname;
    const port = url.port || '5432';
    const database = url.pathname.slice(1).split('?')[0];
    const username = url.username || 'postgres';
    const password = url.password || 'postgres';

    // Create backup directory if it doesn't exist
    const backupDir = path.join(__dirname, '../../backups');
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }

    // Generate backup filename with timestamp
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFile = path.join(backupDir, `backup_${timestamp}.sql`);

    console.log('💾 Creating database backup...');
    console.log(`   Database: ${database}`);
    console.log(`   Host: ${host}:${port}`);
    console.log(`   Backup file: ${backupFile}`);

    // Set PGPASSWORD environment variable for pg_dump
    const env = { ...process.env, PGPASSWORD: password };

    // Run pg_dump
    const { stdout, stderr } = await execAsync(
      `pg_dump -h ${host} -p ${port} -U ${username} -d ${database} -F c -f "${backupFile}"`,
      { env }
    );

    if (stderr && !stderr.includes('WARNING')) {
      console.error('Backup warnings:', stderr);
    }

    // Get file size
    const stats = fs.statSync(backupFile);
    const fileSizeMB = (stats.size / (1024 * 1024)).toFixed(2);

    console.log(`✅ Backup created successfully!`);
    console.log(`   File: ${backupFile}`);
    console.log(`   Size: ${fileSizeMB} MB`);

    // Keep only last 10 backups
    const backups = fs.readdirSync(backupDir)
      .filter(f => f.startsWith('backup_') && f.endsWith('.sql'))
      .map(f => ({
        name: f,
        path: path.join(backupDir, f),
        time: fs.statSync(path.join(backupDir, f)).mtime.getTime(),
      }))
      .sort((a, b) => b.time - a.time);

    if (backups.length > 10) {
      const toDelete = backups.slice(10);
      console.log(`\n🗑️  Removing old backups (keeping last 10)...`);
      for (const backup of toDelete) {
        fs.unlinkSync(backup.path);
        console.log(`   Deleted: ${backup.name}`);
      }
    }

    return backupFile;
  } catch (error: any) {
    console.error('❌ Error creating backup:', error);
    throw error;
  }
}

// Run if called directly
if (require.main === module) {
  backupDatabase()
    .then((file) => {
      console.log(`\n✅ Backup complete: ${file}`);
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Backup failed:', error);
      process.exit(1);
    });
}

export { backupDatabase };









