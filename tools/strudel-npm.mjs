// Reports which Strudel packages the website could take from npm: pnpm strudel:npm
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const website = JSON.parse(readFileSync(join(root, 'website/package.json'), 'utf8'));
const skip = new Set(['node_modules', 'dist', 'test', 'bench', '__snapshots__', 'LICENSE', 'package.json']);

const packageDirs = Object.fromEntries(
  readdirSync(join(root, 'packages')).flatMap((dir) => {
    try {
      const pkg = JSON.parse(readFileSync(join(root, 'packages', dir, 'package.json'), 'utf8'));
      return [[pkg.name, { dir: join(root, 'packages', dir), pkg }]];
    } catch {
      return [];
    }
  }),
);

const sourceFiles = (dir, base = dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (skip.has(name) || name.startsWith('.') || name.endsWith('.md') || name.includes('.test.')) return [];
    return statSync(path).isDirectory() ? sourceFiles(path, base) : [relative(base, path)];
  });

const compare = (name, { dir, pkg }) => {
  if (pkg.private) return 'private, not on npm';
  const tmp = mkdtempSync(join(tmpdir(), 'strudel-npm-'));
  try {
    execFileSync('npm', ['pack', `${name}@${pkg.version}`, '--silent'], { cwd: tmp, stdio: 'pipe' });
    const tarball = readdirSync(tmp).find((f) => f.endsWith('.tgz'));
    execFileSync('tar', ['xzf', tarball], { cwd: tmp });
    const published = join(tmp, 'package');
    const changed = sourceFiles(dir).filter((file) => {
      try {
        return readFileSync(join(dir, file), 'utf8') !== readFileSync(join(published, file), 'utf8');
      } catch {
        return true;
      }
    });
    return changed.length ? `differs from npm ${pkg.version}: ${changed.join(', ')}` : `same as npm ${pkg.version}`;
  } catch {
    return `${pkg.version} not on npm`;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
};

const workspaceDeps = (deps = {}) => Object.keys(deps).filter((dep) => deps[dep] === 'workspace:*');
const used = new Set(workspaceDeps(website.dependencies));
for (const name of used) workspaceDeps(packageDirs[name]?.pkg.dependencies).forEach((dep) => used.add(dep));

for (const name of [...used].sort()) {
  console.log(`${name}: ${packageDirs[name] ? compare(name, packageDirs[name]) : 'not in packages/'}`);
}
