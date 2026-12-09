require('dotenv').config({ quiet: true });

const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { readFile, writeFile, rm } = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');

const root = path.join(__dirname, '..');

const required = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY'];
for (const name of required) {
  if (!process.env[name]) {
    console.error(`Falta ${name} en el archivo .env`);
    process.exit(1);
  }
}

const projectUrl = process.env.SUPABASE_URL.replace(/\/+$/, '');
const projectRef = new URL(projectUrl).hostname.split('.')[0];
const secretKey = process.env.SUPABASE_SECRET_KEY;
const sessionSecretPath = path.join(root, '.supabase-session-secret');

async function getAppSessionSecret() {
  try {
    return (await readFile(sessionSecretPath, 'utf8')).trim();
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const secret = randomBytes(48).toString('base64url');
    await writeFile(sessionSecretPath, secret, { mode: 0o600, flag: 'wx' });
    return secret;
  }
}

const runSupabase = (args) => {
  const cli = path.join(root, 'node_modules', 'supabase', 'dist', 'supabase.js');
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd: root,
    stdio: 'inherit'
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Supabase CLI command failed: supabase ${args[0]}`);
};

async function main() {
  const secretsFile = path.join(os.tmpdir(), `supabase-secrets-${process.pid}.env`);
  try {
    const appSessionSecret = await getAppSessionSecret();
    await writeFile(secretsFile, [
      `APP_SUPABASE_SECRET_KEY=${secretKey}`,
      `APP_SESSION_SECRET=${appSessionSecret}`
    ].join('\n'), { mode: 0o600 });

    runSupabase([
      'secrets', 'set',
      '--project-ref', projectRef,
      '--env-file', secretsFile,
      '--yes'
    ]);
    runSupabase([
      'functions', 'deploy', 'artesanias-api',
      '--project-ref', projectRef,
      '--yes'
    ]);

    console.log('API de Supabase desplegada.');
    console.log(`API: ${projectUrl}/functions/v1/artesanias-api`);
  } finally {
    await rm(secretsFile, { force: true });
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
