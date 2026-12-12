import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import {
  accountsPath,
  configPath,
  validateTarget,
} from './security-test-config.mjs';
import {
  decodeExpiry,
  loadGeneratedAccounts,
  loginRole,
  refreshAccessToken,
  roleDefinitions,
  verifyAccessTokenIdentity,
} from './security-test-auth.mjs';

async function main() {
  let config;
  try {
    config = JSON.parse(await readFile(configPath, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') {
      console.log('No approved disposable test configuration; runtime cases will skip.');
      return;
    } else {
      throw new Error(`Cannot read local setup (${error.message}). Run "npm run setup" again.`);
    }
  }

  if (config.version !== 1) throw new Error('Unsupported setup file version. Run "npm run setup" again.');
  if (config.disposableDatabase !== true || config.teardown !== 'discard-database') {
    console.log('Disposable database is not confirmed; runtime cases will skip without sending requests.');
    return;
  }
  const target = validateTarget(config.baseUrl, config.environment, config.approved);
  console.log(`Security test target: ${config.environment} ${target.origin}`);
  const accounts = await loadGeneratedAccounts(accountsPath);
  let changed = false;
  let refreshedCount = 0;
  let loginCount = 0;

  config.roles ??= {};
  config.fixtures ??= {};
  for (const role of roleDefinitions) {
    const details = config.roles[role.key];
    if (details?.accessToken && details?.refreshToken
      && decodeExpiry(details.accessToken) > Date.now() + 5 * 60 * 1000) {
      const currentIdentity = await verifyAccessTokenIdentity(target.origin, details.accessToken);
      if (currentIdentity
        && currentIdentity.userId === details.userId
        && currentIdentity.employeeId === details.employeeId) {
        if (details.email !== accounts[role.key].email) {
          config.roles[role.key] = { ...details, email: accounts[role.key].email };
          changed = true;
        }
        continue;
      }

      if (currentIdentity) {
        config.roles[role.key] = await loginRole(target.origin, role, accounts[role.key]);
        loginCount += 1;
        changed = true;
        continue;
      }

      if (details.email !== accounts[role.key].email) {
        config.roles[role.key] = { ...details, email: accounts[role.key].email };
        changed = true;
      }
    }

    let refreshError;
    if (details?.refreshToken) {
      try {
        const accessToken = await refreshAccessToken(target.origin, details.refreshToken);
        const expiresAt = decodeExpiry(accessToken);
        if (!expiresAt) throw new Error('Refreshed token has no readable expiry.');
        config.roles[role.key] = { ...details, email: accounts[role.key].email, accessToken, expiresAt };
        refreshedCount += 1;
        changed = true;
        continue;
      } catch (error) {
        refreshError = error;
      }
    }

    try {
      config.roles[role.key] = await loginRole(target.origin, role, accounts[role.key]);
    } catch (error) {
      if (refreshError) {
        throw new Error(
          `${role.label}: token refresh failed (${refreshError.message}); login fallback failed (${error.message}).`,
        );
      }
      throw error;
    }
    loginCount += 1;
    changed = true;
  }

  if (changed) {
    await mkdir(dirname(configPath), { recursive: true, mode: 0o700 });
    await writeFile(configPath, `${JSON.stringify(config, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
  }
  console.log(`Shared role tokens ready (${loginCount} login(s), ${refreshedCount} refresh(es)).`);
}

main().catch((error) => {
  console.error(`Security-test preparation failed: ${error.message}`);
  process.exitCode = 1;
});
