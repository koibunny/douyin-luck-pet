import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '..');
const paths = ['src/lib/pet-name.ts', 'opencard/src/lib/pet-name.ts'];
const clientModules = [];
for (const file of paths) {
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  const module = new vm.SourceTextModule(stripTypeScriptTypes(source));
  await module.link(() => { throw new Error('Name validation must have no runtime dependency'); });
  await module.evaluate();
  clientModules.push([file, module.namespace]);
}

for (const [file, { isValidPetName, normalizePetNameInput }] of clientModules) {
  test(file + ': supports Chinese, ASCII and full-width normalization', () => {
    for (const name of ['小尾巴', 'ＡＢ１２', '  小橘Ａ１  ', '𠮷', 'aBc123', '一二三四五六七八']) assert.equal(isValidPetName(name), true, name);
    assert.equal(normalizePetNameInput('  小橘Ａ１  '), '小橘A1');
    assert.equal(isValidPetName('𠮷'.repeat(8)), true);
    assert.equal(isValidPetName('𠮷'.repeat(9)), false);
  });
  test(file + ': keeps invalid names out', () => {
    for (const name of ['', '   ', '一二三四五六七八九', '小 猫', '猫🐱', '<script>', 'abc_def', 'é', '\ud800']) assert.equal(isValidPetName(name), false, JSON.stringify(name));
  });
  test(file + ': matches the server character policy across Unicode', () => {
    const serverRule = /^[\p{Script=Han}A-Za-z0-9]{1,8}$/u;
    for (let code = 0; code <= 0x10ffff; code++) {
      const input = String.fromCodePoint(code);
      assert.equal(isValidPetName(input), serverRule.test(input.normalize('NFKC').trim()), 'U+' + code.toString(16));
    }
  });
}

test('both page modules avoid the exact unsupported syntax from the audit', () => {
  for (const file of ['src/pages/index/index.tsx', 'opencard/src/pages/index/index.tsx', ...paths]) {
    assert.equal(fs.readFileSync(path.join(root, file), 'utf8').includes('\\p{'), false, file);
  }
  assert.equal(fs.readFileSync(path.join(root, paths[0]), 'utf8'), fs.readFileSync(path.join(root, paths[1]), 'utf8'));
});
