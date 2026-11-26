import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';

export interface PackageInfo {
  /** Absolute path to the package directory. */
  dir: string;
  /** Package name from package.json, or relative path if unnamed. */
  name: string;
  /** Absolute path to the nearest .env file found (package dir or ancestors), or null. */
  envFile: string | null;
}

/** Walk up from startDir to find the nearest file named filename (default '.env'). */
export function findNearestEnv(startDir: string, filename = '.env'): string | null {
  let dir = startDir;
  for (;;) {
    const candidate = join(dir, filename);
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function readPackageName(dir: string): string | null {
  try {
    const raw = readFileSync(join(dir, 'package.json'), 'utf8');
    const parsed = JSON.parse(raw) as { name?: unknown };
    return typeof parsed.name === 'string' ? parsed.name : null;
  } catch {
    return null;
  }
}

function isPackageDir(dir: string): boolean {
  return existsSync(join(dir, 'package.json'));
}

/**
 * Discover packages under a monorepo root. Looks at root package.json workspaces
 * (or defaults to packages/*) and resolves the nearest .env for each package.
 */
export function resolveMonorepo(root: string, filename = '.env'): PackageInfo[] {
  const rootPkg = readPackageName(root);
  const workspaceGlobs = readWorkspaces(root);
  const packageDirs: string[] = [];
  if (workspaceGlobs.length > 0) {
    for (const glob of workspaceGlobs) {
      // Support simple "packages/*" style globs (one level).
      const base = glob.replace(/\/\*$/, '');
      const baseDir = join(root, base);
      if (!existsSync(baseDir)) continue;
      for (const entry of readdirSync(baseDir)) {
        const dir = join(baseDir, entry);
        try {
          if (statSync(dir).isDirectory() && (isPackageDir(dir) || existsSync(join(dir, filename)))) packageDirs.push(dir);
        } catch { /* ignore */ }
      }
    }
  } else {
    const packagesDir = join(root, 'packages');
    if (existsSync(packagesDir)) {
      for (const entry of readdirSync(packagesDir)) {
        const dir = join(packagesDir, entry);
        try {
          if (statSync(dir).isDirectory() && (isPackageDir(dir) || existsSync(join(dir, filename)))) packageDirs.push(dir);
        } catch { /* ignore */ }
      }
    }
  }
  // Include root itself as a package if it has a package.json.
  if (isPackageDir(root)) packageDirs.unshift(root);

  return packageDirs.map((dir) => {
    const name = readPackageName(dir) ?? (dir === root ? (rootPkg ?? 'root') : relative(root, dir));
    return { dir, name, envFile: findNearestEnv(dir, filename) };
  });
}

function readWorkspaces(root: string): string[] {
  try {
    const raw = readFileSync(join(root, 'package.json'), 'utf8');
    const parsed = JSON.parse(raw) as { workspaces?: unknown };
    if (Array.isArray(parsed.workspaces)) return parsed.workspaces.filter((w): w is string => typeof w === 'string');
    if (parsed.workspaces && typeof parsed.workspaces === 'object') {
      const ws = (parsed.workspaces as { packages?: unknown }).packages;
      if (Array.isArray(ws)) return ws.filter((w): w is string => typeof w === 'string');
    }
  } catch { /* ignore */ }
  return [];
}
