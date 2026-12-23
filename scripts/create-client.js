#!/usr/bin/env node
/**
 * 1-Click Single-Tenant Client Provisioner
 *
 * Usage:
 *   npm run new-client -- <slug> "<Store Name>" ["<Custom MongoDB URI>"]
 *   npm run new-client                  (interactive mode)
 *
 * What it automates:
 *   1. Reads shared credentials (VERCEL_TOKEN, VERCEL_ORG_ID, R2, Google Auth, etc.)
 *      from your local Git-ignored .env.* template file (never hardcoded in Git).
 *   2. Creates the Vercel project via Vercel API (or fetches its ID if it already exists).
 *   3. Generates unique NEXTAUTH_SECRET, ENCRYPTION_KEY, CRON_SECRET for the client.
 *   4. Writes .env.<slug> (Git-ignored) with MONGODB_URI and VERCEL_PROJECT_ID filled in.
 *   5. Registers <slug> in clients.json (so vercel-deploy.yml picks it up automatically).
 *   6. Copies the full .env.<slug> content to your clipboard for instant Ctrl+V into GitHub ENV_FILE.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline');
const { spawnSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const CLIENTS_JSON_PATH = path.join(ROOT_DIR, 'clients.json');

function randomSecret(len) {
  return crypto.randomBytes(Math.ceil((len * 3) / 4)).toString('base64url').slice(0, len);
}

function parseEnvFile(filePath) {
  const map = new Map();
  if (!fs.existsSync(filePath)) return map;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/);
    if (!match) continue;
    const key = match[1];
    let val = match[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    map.set(key, val);
  }
  return map;
}

function findTemplateEnv() {
  const candidates = [
    '.env.provisioner',
    '.env.alzamzamstore',
    '._env.alzamzamstore',
    '.env.smart-touch-it',
    '._env.smart-touch-it',
    '.env.natural-vertex',
    '._env.natural-vertex',
    '.env.real-fashion',
    '._env.real-fashion',
    '.env.gitft-shop',
    '._env.gitft-shop',
    '.env.local',
  ];
  for (const name of candidates) {
    const full = path.join(ROOT_DIR, name);
    if (fs.existsSync(full)) {
      const parsed = parseEnvFile(full);
      if (parsed.get('VERCEL_TOKEN') && parsed.get('VERCEL_ORG_ID')) {
        return { name, parsed };
      }
    }
  }
  return null;
}

function deriveMongoUri(baseUri, newDbName) {
  if (!baseUri || baseUri.startsWith('PASTE_')) return 'PASTE_MONGODB_URI_HERE';
  // Replace database name in mongodb://.../<dbname>?... or mongodb+srv://.../<dbname>?...
  const replaced = baseUri.replace(/(\/[^/?]+)(\?|$)/, `/${newDbName}$2`);
  return replaced;
}

function slugToStoreName(slug) {
  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function normalizeSlug(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function ask(rl, question) {
  return new Promise((resolve) => rl.question(question, (ans) => resolve(ans.trim())));
}

async function ensureVercelProject(slug, token, teamId) {
  const teamQuery = teamId ? `?teamId=${encodeURIComponent(teamId)}` : '';
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  // 1. Check if project already exists
  const checkRes = await fetch(
    `https://api.vercel.com/v9/projects/${encodeURIComponent(slug)}${teamQuery}`,
    { headers }
  );
  if (checkRes.ok) {
    const existing = await checkRes.json();
    console.log(`✅ Vercel project "${slug}" already exists (${existing.id})`);
    return existing.id;
  }

  // 2. Create new Vercel project (Next.js)
  const createRes = await fetch(`https://api.vercel.com/v10/projects${teamQuery}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      name: slug,
      framework: 'nextjs',
    }),
  });

  const data = await createRes.json();
  if (!createRes.ok) {
    throw new Error(
      `Vercel project creation failed (${createRes.status}): ${data?.error?.message || JSON.stringify(data)}`
    );
  }

  console.log(`🚀 Created Vercel project "${slug}" (${data.id})`);
  return data.id;
}

async function ensureGitHubEnvironment(slug, githubToken, repoFullName) {
  if (!githubToken || !repoFullName) return false;
  const res = await fetch(
    `https://api.github.com/repos/${repoFullName}/environments/${encodeURIComponent(slug)}`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${githubToken}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    }
  );
  if (res.ok) {
    console.log(`✅ GitHub Environment "${slug}" created/verified on ${repoFullName}`);
    return true;
  }
  console.warn(`⚠️ Could not auto-create GitHub Environment (${res.status}). Create it manually in GitHub Settings.`);
  return false;
}

function copyToClipboard(text) {
  try {
    if (process.platform === 'win32') {
      const res = spawnSync('clip', [], { input: text, encoding: 'utf8' });
      return res.status === 0;
    }
    if (process.platform === 'darwin') {
      const res = spawnSync('pbcopy', [], { input: text, encoding: 'utf8' });
      return res.status === 0;
    }
  } catch {
    return false;
  }
  return false;
}

async function main() {
  const tpl = findTemplateEnv();
  if (!tpl) {
    console.error('❌ No local template .env file with VERCEL_TOKEN & VERCEL_ORG_ID found.');
    process.exit(1);
  }

  const base = tpl.parsed;
  let [, , rawSlug, rawStoreName, customMongoUri] = process.argv;

  if (!rawSlug) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rawSlug = await ask(rl, 'Client slug (e.g. my-brand-shop): ');
    const defaultName = slugToStoreName(normalizeSlug(rawSlug));
    const enteredName = await ask(rl, `Store Name [${defaultName}]: `);
    rawStoreName = enteredName || defaultName;
    const enteredUri = await ask(rl, 'Custom MONGODB_URI (press Enter to auto-use shared cluster with new DB name): ');
    customMongoUri = enteredUri || '';
    rl.close();
  }

  const slug = normalizeSlug(rawSlug);
  if (!slug) {
    console.error('❌ Valid client slug is required (lowercase letters, numbers, hyphens).');
    process.exit(1);
  }

  const storeName = (rawStoreName && rawStoreName.trim()) || slugToStoreName(slug);
  const compactSlug = slug.replace(/-/g, '');
  const vercelToken = base.get('VERCEL_TOKEN');
  const vercelOrgId = base.get('VERCEL_ORG_ID');

  console.log(`\n📦 Provisioning new Single-Tenant client: ${slug} (${storeName})`);
  console.log(`   Template source: ${tpl.name}`);

  // 1. Create/fetch Vercel project via API
  const vercelProjectId = await ensureVercelProject(slug, vercelToken, vercelOrgId);

  // 2. Build MongoDB URI
  const mongoUri =
    (customMongoUri && customMongoUri.trim()) || deriveMongoUri(base.get('MONGODB_URI'), slug);

  // 3. Use common security secrets from template (fallback to random only if missing)
  const nextAuthSecret = base.get('NEXTAUTH_SECRET') || randomSecret(43);
  const encryptionKey = base.get('ENCRYPTION_KEY') || randomSecret(32);
  const cronSecret = base.get('CRON_SECRET') || randomSecret(43);

  const envContent = `# ==========================================================
# GitHub Environment: ${slug}
# Copy-paste this entire file into GitHub Environment Secret: ENV_FILE
# (Replace ${compactSlug}.com with the client's actual domain when ready)
# ==========================================================

# 1. COMMON SETTINGS
NEXTAUTH_SECRET=${nextAuthSecret}
ENCRYPTION_KEY=${encryptionKey}
CRON_SECRET=${cronSecret}

AUTH_GOOGLE_ID=${base.get('AUTH_GOOGLE_ID') || ''}
AUTH_GOOGLE_SECRET=${base.get('AUTH_GOOGLE_SECRET') || ''}

SMTP_HOST=${base.get('SMTP_HOST') || 'smtp-relay.brevo.com'}
SMTP_PORT=${base.get('SMTP_PORT') || '2525'}
SMTP_USER=${base.get('SMTP_USER') || ''}
SMTP_PASS=${base.get('SMTP_PASS') || ''}
EMAIL_USER=${base.get('EMAIL_USER') || ''}
EMAIL_PASS=${base.get('EMAIL_PASS') || ''}
NEXT_PUBLIC_IMGBB_API_KEY=${base.get('NEXT_PUBLIC_IMGBB_API_KEY') || ''}

R2_ACCOUNT_ID="${base.get('R2_ACCOUNT_ID') || ''}"
R2_ACCESS_KEY_ID="${base.get('R2_ACCESS_KEY_ID') || ''}"
R2_SECRET_ACCESS_KEY="${base.get('R2_SECRET_ACCESS_KEY') || ''}"

VERCEL_ORG_ID=${vercelOrgId}
VERCEL_TOKEN=${vercelToken}
CLOUDFLARE_API_TOKEN=${base.get('CLOUDFLARE_API_TOKEN') || ''}

# Web Push VAPID Keys
NEXT_PUBLIC_VAPID_PUBLIC_KEY="${base.get('NEXT_PUBLIC_VAPID_PUBLIC_KEY') || ''}"
VAPID_PRIVATE_KEY="${base.get('VAPID_PRIVATE_KEY') || ''}"
VAPID_SUBJECT="${base.get('VAPID_SUBJECT') || 'mailto:imranshuvo101@gmail.com'}"

# 2. CLIENT-SPECIFIC SETTINGS
MONGODB_URI=${mongoUri}

NEXT_PUBLIC_STORE_NAME=${storeName}
NEXT_PUBLIC_ROOT_DOMAIN=${slug}.vercel.app
NEXT_PUBLIC_API_URL=https://${slug}.vercel.app
NEXT_PUBLIC_APP_URL=https://${slug}.vercel.app
NEXTAUTH_URL=https://${slug}.vercel.app
NEXT_PUBLIC_GUEST_EMAIL_DOMAIN=${compactSlug}-guest.com
NEXT_PUBLIC_SUPPORT_EMAIL=support@${compactSlug}.com
EMAIL_FROM="${storeName} <support@${compactSlug}.com>"
NEXT_PUBLIC_SUPPORT_PHONE=${base.get('NEXT_PUBLIC_SUPPORT_PHONE') || '01919011101'}

# Temporary R2 (Domain access পেলে ক্লায়েন্টের নিজস্ব R2 bucket ও cdn URL বসাবেন)
R2_BUCKET_NAME="${base.get('R2_BUCKET_NAME') || 'jiapixelmedia'}"
NEXT_PUBLIC_R2_PUBLIC_URL="${base.get('NEXT_PUBLIC_R2_PUBLIC_URL') || 'https://cdn.jiapixel.com'}"

CLOUDFLARE_ZONE_ID=PASTE_CLOUDFLARE_ZONE_ID_HERE
VERCEL_PROJECT_ID=${vercelProjectId}

# Telegram Bot Instant Order Notifications (Optional — per client)
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
`;

  const envFilePath = path.join(ROOT_DIR, `.env.${slug}`);
  fs.writeFileSync(envFilePath, envContent, 'utf8');
  console.log(`✅ Generated .env.${slug}`);

  // 4. Add to clients.json
  let clientsData = { clients: [] };
  if (fs.existsSync(CLIENTS_JSON_PATH)) {
    clientsData = JSON.parse(fs.readFileSync(CLIENTS_JSON_PATH, 'utf8'));
  }
  if (!Array.isArray(clientsData.clients)) clientsData.clients = [];
  if (!clientsData.clients.includes(slug)) {
    clientsData.clients.push(slug);
    fs.writeFileSync(CLIENTS_JSON_PATH, JSON.stringify(clientsData, null, 2) + '\n', 'utf8');
    console.log(`✅ Added "${slug}" to clients.json (Total clients: ${clientsData.clients.length})`);
  } else {
    console.log(`ℹ️ "${slug}" already exists in clients.json`);
  }

  // 4b. Auto-sync dropdown options in .github/workflows/vercel-deploy.yml
  const workflowPath = path.join(ROOT_DIR, '.github', 'workflows', 'vercel-deploy.yml');
  if (fs.existsSync(workflowPath)) {
    const wfContent = fs.readFileSync(workflowPath, 'utf8');
    const optionsBlock = ['all', ...clientsData.clients].map((c) => `          - ${c}`).join('\n');
    const updatedWf = wfContent.replace(
      /(        options:\r?\n)((?:          - .*\r?\n?)+)/,
      `$1${optionsBlock}\n`
    );
    if (updatedWf !== wfContent) {
      fs.writeFileSync(workflowPath, updatedWf, 'utf8');
      console.log(`✅ Synced GitHub Actions dropdown in .github/workflows/vercel-deploy.yml`);
    }
  }

  // 5. Optional: Auto-create GitHub Environment if GITHUB_TOKEN is provided
  const githubToken = process.env.GITHUB_TOKEN || base.get('GITHUB_TOKEN');
  const githubRepo = process.env.GITHUB_REPO || base.get('GITHUB_REPO') || 'MdImranHossen01/SingleTenantE-Commerce';
  if (githubToken) {
    await ensureGitHubEnvironment(slug, githubToken, githubRepo);
  }

  // 6. Copy ENV_FILE content to clipboard
  const copied = copyToClipboard(envContent);

  console.log('\n================ NEXT STEPS ================');
  if (copied) {
    console.log('📋 Entire .env content has been COPIED TO YOUR CLIPBOARD!');
  }
  console.log(`1. Open GitHub Environments: https://github.com/${githubRepo}/settings/environments`);
  console.log(`2. Create/Open Environment "${slug}" -> Add secret "ENV_FILE" -> Press Ctrl+V -> Save`);
  console.log('3. git add clients.json && git commit -m "add client ' + slug + '" && git push');
  console.log(`4. Run GitHub Action "Deploy SingleTenant Master to Vercel" with target_client = "${slug}"`);
  console.log(`🌐 Live URL: https://${slug}.vercel.app`);
  console.log('============================================\n');
}

main().catch((err) => {
  console.error('❌ Provisioning failed:', err.message);
  process.exit(1);
});
