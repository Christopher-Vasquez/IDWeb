require('dotenv').config({ quiet: true });

const { spawnSync } = require('node:child_process');
const { cp, mkdtemp, readFile, rm, writeFile } = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const publicDir = path.join(root, 'public');
const projectName = 'artesanias-lab09';
const projectUrl = process.env.SUPABASE_URL;
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;

if (!projectUrl || !publishableKey) {
  console.error('Faltan SUPABASE_URL o SUPABASE_PUBLISHABLE_KEY en el archivo .env');
  process.exit(1);
}

const wranglerCli = path.join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js');

const runWrangler = (args) => {
  return spawnSync(process.execPath, [wranglerCli, ...args], {
    cwd: root,
    encoding: 'utf8'
  });
};

const printOutput = (result) => {
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
};

async function main() {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'artesanias-pages-'));
  try {
    const siteDir = path.join(tempDir, 'site');
    await cp(publicDir, siteDir, { recursive: true });

    const templatePath = path.join(siteDir, 'js', 'config.js.template');
    const template = await readFile(templatePath, 'utf8');
    const config = template
      .replaceAll('__SUPABASE_URL__', projectUrl.replace(/\/+$/, ''))
      .replaceAll('__SUPABASE_PUBLISHABLE_KEY__', publishableKey);
    await writeFile(path.join(siteDir, 'js', 'config.js'), config, 'utf8');
    await rm(templatePath);

    const create = runWrangler([
      'pages', 'project', 'create', projectName,
      '--production-branch', 'main'
    ]);
    if (create.error) throw create.error;
    if (
      create.status !== 0 &&
      !/already exists|already been created|project exists/i.test(
        `${create.stdout || ''}\n${create.stderr || ''}`
      )
    ) {
      printOutput(create);
      throw new Error('No se pudo crear el proyecto de Cloudflare Pages.');
    }
    if (create.status === 0) printOutput(create);

    const deploy = runWrangler([
      'pages', 'deploy', siteDir,
      '--project-name', projectName,
      '--branch', 'main',
      '--commit-dirty=true'
    ]);
    if (deploy.error) throw deploy.error;
    printOutput(deploy);
    if (deploy.status !== 0) {
      throw new Error('Cloudflare Pages no pudo publicar los archivos.');
    }
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
