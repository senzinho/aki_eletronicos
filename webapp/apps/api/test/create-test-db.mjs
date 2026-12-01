// (Re)creates the throwaway `aki_test` database used by the e2e tests, from database/schema.sql.
// Requires the dev MySQL container from webapp/docker-compose.yml to be running.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CONTAINER = process.env.MYSQL_CONTAINER ?? 'webapp-db-1';
const schema = readFileSync(fileURLToPath(new URL('../../../database/schema.sql', import.meta.url)));

const mysql = (args, input) =>
  execFileSync('docker', ['exec', '-i', CONTAINER, 'mysql', '--default-character-set=utf8mb4', ...args], {
    input,
    stdio: ['pipe', 'inherit', 'pipe'],
  });

mysql(['-uroot', '-proot_pass', '-e',
  "DROP DATABASE IF EXISTS aki_test; CREATE DATABASE aki_test CHARACTER SET utf8mb4; GRANT ALL ON aki_test.* TO 'aki_user'@'%';"]);
mysql(['-uaki_user', '-paki_pass', 'aki_test'], schema);
console.log('aki_test pronto.');
