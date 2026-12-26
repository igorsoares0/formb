import { listBackups } from "@formline/storage/backups";
import { backupDatabase, restoreDatabase } from "./handlers/db-backup";

const USAGE = `Usage:
  backup-cli.ts run                    back up DATABASE_URL now
  backup-cli.ts list                   show stored backups, newest first
  backup-cli.ts restore <key|latest>   restore into RESTORE_DATABASE_URL, which must be empty`;

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set.`);
  return value;
}

async function main([command, argument]: string[]) {
  if (command === "run") {
    const { backup, removed } = await backupDatabase(required("DATABASE_URL"));
    console.info(`Saved ${backup.key} (${backup.size} bytes), removed ${removed} old backup(s).`);
  } else if (command === "list") {
    for (const b of await listBackups()) console.info(`${b.createdAt.toISOString()}  ${b.size}  ${b.key}`);
  } else if (command === "restore" && argument) {
    const target = required("RESTORE_DATABASE_URL");
    const key = argument === "latest" ? (await listBackups())[0]?.key : argument;
    if (!key) throw new Error("There are no backups.");
    await restoreDatabase(key, target);
    console.info(`Restored ${key}.`);
  } else {
    console.error(USAGE);
    process.exitCode = 2;
  }
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
