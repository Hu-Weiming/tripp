#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '../miniprogram');
const errors = [];
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (['.git', 'node_modules'].includes(entry.name)) return [];
    const file = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) { errors.push('Symbolic links are not allowed in the demo'); return []; }
    return entry.isDirectory() ? walk(file) : [file];
  });
}
const files = walk(root);
const app = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
const pages = app.pages || [];
for (const file of files) {
  const relative = path.relative(root, file);
  const source = fs.readFileSync(file, 'utf8');
  try {
    if (file.endsWith('.json')) {
      const json = JSON.parse(source);
      for (const target of Object.values(json.usingComponents || {})) {
        const component = target.startsWith('/') ? path.join(root, target) : path.resolve(path.dirname(file), target);
        if (path.relative(root, component).startsWith('..')) throw Error('Component escapes the source tree');
        for (const ext of ['.js', '.json', '.wxml', '.wxss']) if (!fs.existsSync(component + ext)) throw Error('Missing component ' + target + ext);
      }
    }
    if (file.endsWith('.js')) {
      new vm.Script(source, { filename: relative });
      for (const match of source.matchAll(/require\(['"]([^'"]+)['"]\)/g)) {
        if (!match[1].startsWith('.')) throw Error('Only local demo modules are allowed');
        const target = path.resolve(path.dirname(file), match[1]) + '.js';
        if (path.relative(root, target).startsWith('..') || !fs.existsSync(target)) throw Error('Missing local module ' + match[1]);
      }
    }
    for (const match of source.matchAll(/['"`]\/(pages\/[^?'"`\s]+\/index)(?:\?[^'"`]*)?['"`]/g)) if (!pages.includes(match[1])) throw Error('Undeclared page route: ' + match[1]);
    if (/wx\.(?:request|uploadFile|login|getPhoneNumber|setStorageSync|getStorageSync)\s*\(/.test(source)) throw Error('Network, account and persistence APIs are outside this demo');
    if (/wx[a-f0-9]{16}|(?:ghp|github_pat)_[A-Za-z0-9_]{20,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b1[3-9]\d{9}\b|https?:\/\/(?:localhost|127\.0\.0\.1)/i.test(source)) throw Error('Sensitive or environment-specific value found');
  } catch (error) { errors.push(relative + ': ' + error.message); }
}
for (const page of pages) for (const ext of ['.js', '.json', '.wxml', '.wxss']) if (!fs.existsSync(path.join(root, page + ext))) errors.push('Missing page ' + page + ext);
if (JSON.parse(fs.readFileSync(path.join(root, 'project.config.json'), 'utf8')).appid !== 'touristappid') errors.push('The public demo must use the placeholder AppID');
if (app.subpackages || app.subPackages || app.tabBar) errors.push('The demo contains only three standalone browsing pages');

let nativeCompilations = 0;
if (process.argv.includes('--native') && !errors.length) {
  const directory = process.env.WECHAT_COMPILER_DIR;
  if (!directory) errors.push('Set WECHAT_COMPILER_DIR to the directory containing wcc and wcsc');
  else {
    const output = path.resolve(process.env.TRIPP_CHECK_OUTPUT || path.join(os.tmpdir(), 'tripp-check'));
    fs.mkdirSync(output, { recursive: true });
    const relativeFiles = ext => files.filter(f => f.endsWith(ext)).map(f => path.relative(root, f).replaceAll('\\', '/'));
    const styles = relativeFiles('.wxss');
    const tasks = [ ['wcc', ['-d', '-o', path.join(output, 'templates.js'), ...relativeFiles('.wxml')]], ...styles.map((style, index) => ['wcsc', ['-lc', '-o', path.join(output, `style-${index}.css`), style, ...styles.filter(other => other !== style)]]) ];
    for (const [name, args] of tasks) {
      const binary = path.join(directory, name + (process.platform === 'win32' ? '.exe' : ''));
      const result = spawnSync(binary, args, { cwd: root, encoding: 'utf8', timeout: 30000, maxBuffer: 8 * 1024 * 1024, windowsHide: true });
      if (result.status !== 0 || result.error) errors.push(name + ': ' + (result.error?.message || result.stderr || result.stdout || 'compilation failed'));
      else if (!fs.existsSync(args[2]) || !fs.statSync(args[2]).size) errors.push(name + ': compilation produced no output');
      nativeCompilations++;
    }
  }
}
console.log(JSON.stringify({ passed: !errors.length, pages: pages.length, files: files.length, nativeCompilations, errors, scope: 'Source checks and optional offline compilation; not a DevTools simulator or real-device test.' }, null, 2));
process.exitCode = errors.length ? 1 : 0;
