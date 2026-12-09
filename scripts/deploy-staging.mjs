import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import process, { loadEnvFile } from 'node:process';
import { setTimeout as delay } from 'node:timers/promises';

if (existsSync('.env.staging')) loadEnvFile('.env.staging');

const env = process.env;
const required = [
  'SUPABASE_ACCESS_TOKEN',
  'SUPABASE_ORG_ID',
  'SUPABASE_DB_PASSWORD',
  'SUPABASE_PROJECT_NAME',
  'SUPABASE_REGION',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'CLOUDFLARE_ACCOUNT_ID',
  'CLOUDFLARE_API_TOKEN',
  'CLOUDFLARE_PAGES_PROJECT'
];
const supabaseApi = 'https://api.supabase.com/v1';
const pagesApi = 'https://api.cloudflare.com/client/v4';
const branch = 'staging';
const supabaseCli = 'supabase@2.122.1';
const projectName = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const projectRef = /^[a-z0-9]{20}$/;

async function request(api, token, path, { method = 'GET', body, allowMissing = false } = {}) {
  const response = await fetch(api + path, {
    method,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(45_000)
  });
  if (allowMissing && response.status === 404) return null;
  if (!response.ok) throw new Error(method + ' ' + path + ' returned HTTP ' + response.status);
  const payload = await response.text();
  return payload ? JSON.parse(payload) : null;
}

function management(path, options) {
  return request(supabaseApi, env.SUPABASE_ACCESS_TOKEN, path, options);
}

function pages(path, options) {
  const base = '/accounts/' + env.CLOUDFLARE_ACCOUNT_ID + '/pages/projects';
  return request(pagesApi, env.CLOUDFLARE_API_TOKEN, base + path, options);
}

function npm(args, overrides = {}) {
  // Pass credentials only to the child that uses them.
  const childEnv = { ...env };
  for (const key of [...required, 'SUPABASE_PROJECT_REF', 'STAGING_OPERATOR_EMAIL']) {
    delete childEnv[key];
  }
  const result = spawnSync(process.execPath, [env.npm_execpath, ...args], {
    env: { ...childEnv, ...overrides },
    stdio: 'inherit'
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('npm ' + args.join(' ') + ' failed');
}

async function getProject() {
  const projects = await management('/projects');
  const matches = projects.filter(
    (project) =>
      project.organization_id === env.SUPABASE_ORG_ID &&
      (env.SUPABASE_PROJECT_REF
        ? project.id === env.SUPABASE_PROJECT_REF
        : project.name === env.SUPABASE_PROJECT_NAME)
  );
  if (matches.length > 1)
    throw new Error('Multiple Supabase projects match. Set SUPABASE_PROJECT_REF.');
  if (matches.length === 1) return matches[0];
  if (env.SUPABASE_PROJECT_REF)
    throw new Error('The supplied project ref was not found in the organization.');
  return management('/projects', {
    method: 'POST',
    body: {
      organization_id: env.SUPABASE_ORG_ID,
      name: env.SUPABASE_PROJECT_NAME,
      region: env.SUPABASE_REGION,
      db_pass: env.SUPABASE_DB_PASSWORD
    }
  });
}

async function waitForProject(ref) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const { status } = await management('/projects/' + ref);
    if (status === 'ACTIVE_HEALTHY') return;
    if (!['COMING_UP', 'ACTIVE_UNHEALTHY'].includes(status)) {
      throw new Error('Supabase project status is ' + status);
    }
    await delay(10_000);
  }
  throw new Error('Supabase is still starting. Rerun the deploy to reuse the project.');
}

async function getSite() {
  const name = env.CLOUDFLARE_PAGES_PROJECT;
  const existing = await pages('/' + name, { allowMissing: true });
  const project =
    existing ??
    (await pages('', {
      method: 'POST',
      body: { name, production_branch: branch }
    }));
  const { production_branch: productionBranch, source, subdomain } = project.result;
  if (productionBranch !== branch || source || !/^[a-z0-9-]+\.pages\.dev$/.test(subdomain)) {
    throw new Error(
      'Use a dedicated Cloudflare Pages Direct Upload project with production branch staging.'
    );
  }
  return 'https://' + subdomain;
}

async function configureAuth(ref, siteUrl) {
  const path = '/projects/' + ref + '/config/auth';
  await management(path, {
    method: 'PATCH',
    body: {
      site_url: siteUrl,
      uri_allow_list: siteUrl + '/auth/callback,datejared://auth/callback',
      external_google_enabled: true,
      external_google_client_id: env.GOOGLE_CLIENT_ID,
      external_google_secret: env.GOOGLE_CLIENT_SECRET
    }
  });
}

async function bootstrapOperator(ref) {
  if (!env.STAGING_OPERATOR_EMAIL) return;
  const result = await management('/projects/' + ref + '/database/query', {
    method: 'POST',
    body: {
      query: `insert into public.profiles (user_id, email, role)
        select u.id, u.email, 'operator' from auth.users u
        where lower(u.email) = lower($1::text)
          and u.email_confirmed_at is not null
          and exists (
            select 1 from auth.identities i where i.user_id = u.id and i.provider = 'google'
          )
          and not exists (
            select 1 from public.profiles other
            where other.role = 'operator' and other.user_id <> u.id
          )
        on conflict (user_id) do update set role = excluded.role
        returning user_id`,
      parameters: [env.STAGING_OPERATOR_EMAIL]
    }
  });
  console.log(
    result.length === 1
      ? 'Staging operator is ready.'
      : 'Operator was not changed. Sign in as the intended operator and rerun. Check for an existing operator if this persists.'
  );
}

async function verifyPrivateDeck(supabaseUrl, anonKey) {
  const response = await fetch(
    supabaseUrl + '/rest/v1/discovery_profiles?select=id&active=eq.true&archived=eq.false&limit=1',
    { headers: { apikey: anonKey }, signal: AbortSignal.timeout(15_000) }
  );
  if (![401, 403].includes(response.status)) {
    throw new Error('Expected signed-out discovery to be denied, received HTTP ' + response.status);
  }
}

async function configurePush(ref) {
  if (!env.FCM_SERVICE_ACCOUNT_PATH) return;
  const account = JSON.parse(readFileSync(env.FCM_SERVICE_ACCOUNT_PATH, 'utf8'));
  const config = JSON.parse(readFileSync('android/app/google-services.json', 'utf8'));
  if (
    !account.private_key ||
    !account.client_email ||
    !account.project_id ||
    account.project_id !== config.project_info?.project_id ||
    !config.client?.some(
      (c) => c.client_info?.android_client_info?.package_name === 'com.onematch.datejared'
    )
  )
    throw new Error('The Android config and sender must belong to the same Firebase project.');
  const secret = randomBytes(32).toString('hex');
  await management('/projects/' + ref + '/secrets', {
    method: 'POST',
    body: [
      {
        name: 'FCM_SERVICE_ACCOUNT',
        value: JSON.stringify({
          project_id: account.project_id,
          private_key: account.private_key,
          client_email: account.client_email
        })
      },
      { name: 'PUSH_DISPATCH_SECRET', value: secret }
    ]
  });
  npm(
    [
      'exec',
      '--yes',
      '--package=' + supabaseCli,
      '--',
      'supabase',
      'functions',
      'deploy',
      'deliver-notifications',
      '--use-api',
      '--project-ref',
      ref
    ],
    { SUPABASE_ACCESS_TOKEN: env.SUPABASE_ACCESS_TOKEN }
  );
  const sql = (query, parameters = []) =>
    management('/projects/' + ref + '/database/query', {
      method: 'POST',
      body: { query, parameters }
    });
  await sql('create extension if not exists pg_cron');
  await sql('create extension if not exists pg_net');
  await sql(
    `select case when exists(select 1 from vault.secrets where name='push_dispatch_key')
    then (select vault.update_secret(id,$1) from vault.secrets where name='push_dispatch_key')::text
    else vault.create_secret($1,'push_dispatch_key')::text end`,
    [secret]
  );
  await sql('select cron.schedule($1,$2,$3)', [
    'deliver-chat-notifications',
    '10 seconds',
    `select net.http_post(url:='https://${ref}.supabase.co/functions/v1/deliver-notifications',
      headers:=jsonb_build_object('Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='push_dispatch_key')),
      body:='{}'::jsonb,timeout_milliseconds:=45000)
      where exists(select 1 from public.push_deliveries where next_attempt<=now())`
  ]);
}

async function verifyWebRoutes(siteUrl) {
  const builtHtml = readFileSync('dist/index.html', 'utf8');
  const entryAsset = builtHtml.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
  if (!entryAsset) throw new Error('Could not find the built JavaScript entry point.');

  for (let attempt = 0; attempt < 12; attempt += 1) {
    try {
      const [home, swipe, callback] = await Promise.all(
        ['', '/swipe', '/auth/callback'].map(async (path) => {
          const response = await fetch(siteUrl + path, { signal: AbortSignal.timeout(10_000) });
          return response.ok ? response.text() : null;
        })
      );
      if (
        home?.includes(entryAsset) &&
        swipe?.includes(entryAsset) &&
        callback?.includes(entryAsset)
      )
        return;
    } catch {
      // A new Pages project can take a short time to start serving.
    }
    await delay(5000);
  }
  throw new Error('Could not verify the staging entry point and deep links at ' + siteUrl);
}

async function main() {
  const missing = required.filter((key) => !env[key]?.trim());
  if (missing.length) throw new Error('Set these values in .env.staging: ' + missing.join(', '));
  if (!env.npm_execpath) throw new Error('Run this command through npm.');
  if (
    !projectName.test(env.CLOUDFLARE_PAGES_PROJECT) ||
    !/^[a-f0-9]{32}$/i.test(env.CLOUDFLARE_ACCOUNT_ID) ||
    (env.SUPABASE_PROJECT_REF && !projectRef.test(env.SUPABASE_PROJECT_REF))
  ) {
    throw new Error(
      'Check the Pages project name, Cloudflare account ID, and optional Supabase ref.'
    );
  }

  const project = await getProject();
  const ref = project.ref ?? project.id;
  if (!projectRef.test(ref)) throw new Error('Supabase returned an invalid project reference.');
  const supabaseUrl = 'https://' + ref + '.supabase.co';
  console.log('Supabase project: ' + ref);
  console.log('Google authorized redirect URI: ' + supabaseUrl + '/auth/v1/callback');
  await waitForProject(ref);

  const siteUrl = await getSite();
  await configureAuth(ref, siteUrl);

  const supabaseEnv = {
    SUPABASE_ACCESS_TOKEN: env.SUPABASE_ACCESS_TOKEN,
    SUPABASE_DB_PASSWORD: env.SUPABASE_DB_PASSWORD
  };
  npm(
    [
      'exec',
      '--yes',
      '--package=' + supabaseCli,
      '--',
      'supabase',
      'db',
      'push',
      '--project-ref',
      ref,
      '--include-seed',
      '--yes'
    ],
    supabaseEnv
  );
  await bootstrapOperator(ref);
  await configurePush(ref);

  const keys = await management('/projects/' + ref + '/api-keys');
  const anonKey = keys.find((key) => key.name === 'anon')?.api_key;
  if (!anonKey) throw new Error('Supabase did not return an anon key for the web build.');
  await verifyPrivateDeck(supabaseUrl, anonKey);
  npm(['run', 'build'], {
    VITE_SUPABASE_URL: supabaseUrl,
    VITE_SUPABASE_ANON_KEY: anonKey,
    VITE_SITE_URL: siteUrl
  });
  npm(
    [
      'exec',
      '--yes',
      '--package=wrangler@4.86.0',
      '--',
      'wrangler',
      'pages',
      'deploy',
      'dist',
      '--project-name',
      env.CLOUDFLARE_PAGES_PROJECT,
      '--branch',
      branch,
      '--commit-dirty=true'
    ],
    {
      CLOUDFLARE_ACCOUNT_ID: env.CLOUDFLARE_ACCOUNT_ID,
      CLOUDFLARE_API_TOKEN: env.CLOUDFLARE_API_TOKEN
    }
  );
  await verifyWebRoutes(siteUrl);
  console.log('Staging URL: ' + siteUrl);
}

main().catch((error) => {
  console.error('Staging deploy failed: ' + error.message);
  process.exitCode = 1;
});
