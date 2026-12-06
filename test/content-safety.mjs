import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import * as crypto from 'node:crypto';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '..');
const source = file => stripTypeScriptTypes(fs.readFileSync(path.join(root, file), 'utf8'), { mode: 'transform' });
const nest = new vm.SyntheticModule(['BadRequestException','ServiceUnavailableException','UnauthorizedException','Injectable'], function () {
  for (const name of ['BadRequestException','ServiceUnavailableException','UnauthorizedException']) this.setExport(name, class extends Error {});
  this.setExport('Injectable', () => value => value);
});
const cryptoModule = new vm.SyntheticModule(['randomInt','randomUUID','createHash'], function () { for (const name of ['randomInt','randomUUID','createHash']) this.setExport(name, crypto[name]); });
const pass = { err_no: 0, err_msg: '', data: [{ code: 0, predicts: [{ hit: false, model_name: 'short_content_antidirt' }] }] };
const block = { err_no: 0, err_msg: '', data: [{ code: 0, predicts: [{ hit: true }] }] };
let call = async () => pass;
const sdk = new vm.SyntheticModule(['censorText'], function () { this.setExport('censorText', (...args) => call(...args)); });
const catalog = new vm.SourceTextModule(source('server/src/game/catalog.ts'));
await catalog.link(() => { throw new Error('Unexpected catalog dependency'); }); await catalog.evaluate();
const engine = new vm.SourceTextModule(source('server/src/game/game-engine.ts'));
await engine.link(id => id === '@nestjs/common' ? nest : id === 'node:crypto' ? cryptoModule : catalog); await engine.evaluate();
const assets = new vm.SourceTextModule(source('server/src/game/visual-assets.ts'));
await assets.link(() => { throw new Error('Unexpected asset dependency'); }); await assets.evaluate();
const views = new vm.SourceTextModule(source('server/src/game/game-views.ts'));
await views.link(id => id === './catalog' ? catalog : id === './game-engine' ? engine : assets); await views.evaluate();
// Node's TS stripper does not lower legacy decorators / parameter properties. Remove only this syntax for VM execution.
function injectableSource(file) { return source(file).replace(/@Injectable\(\)\s*/g, '').replace(/private readonly /g, ''); }
const safety = new vm.SourceTextModule(injectableSource('server/src/game/name-safety.service.ts'));
await safety.link(id => id === '@nestjs/common' ? nest : id === 'node:crypto' ? cryptoModule : id.includes('ai_coding_sdk') ? sdk : id === './game-engine' ? engine : catalog); await safety.evaluate();
const { NameSafetyService, parseNameDecision } = safety.namespace;
const repositoryModule = new vm.SyntheticModule(['GameRepository'], function () { this.setExport('GameRepository', class {}); });
const gameServiceModule = new vm.SourceTextModule(injectableSource('server/src/game/game.service.ts'));
await gameServiceModule.link(id => id === '@nestjs/common' ? nest : id === 'node:crypto' ? cryptoModule : id === './game.repository' ? repositoryModule : id === './game-views' ? views : safety); await gameServiceModule.evaluate();
const options = { delegateToken: 'test-request-context', logid: 'unit-test' };
const initial = () => engine.namespace.applyAction(null, { action: 'adopt', pet: 'cat', operationId: 'test' }, Date.now()).state;

test('moderation requires explicit completed success; malformed/partial/permission errors never pass', () => {
  assert.equal(parseNameDecision(pass), 'pass'); assert.equal(parseNameDecision(block), 'blocked');
  for (const result of [null, {}, { data: pass.data }, { err_no: 28001018, data: pass.data }, { err_no: 0, data: [] }, { err_no: 0, data: [{ code: 3, predicts: [{ hit: false }] }] }, { err_no: 0, data: [{ code: 0, predicts: [] }] }, { err_no: 0, data: [{ code: 0, predicts: [{}] }] }]) assert.equal(parseNameDecision(result), 'unavailable');
  assert.equal(parseNameDecision({ err_no: 0, data: [{ code: 0, predicts: [{ hit: false }, { hit: true }] }] }), 'blocked');
});

test('normalized exact text and current auth context are checked before approval', async () => {
  let observed;
  call = async (params, context) => { observed = { params, context }; return pass; };
  const service = new NameSafetyService();
  assert.equal(await service.approve('owner-a', '  小橘Ａ１  ', options), '小橘A1');
  assert.equal(observed.params.content[0], '小橘A1'); assert.equal(observed.context.delegateToken, options.delegateToken); assert.equal(observed.context.logid, options.logid);
});

test('writes always recheck; risk and unavailable are distinct and never approved', async () => {
  const service = new NameSafetyService(); call = async () => pass;
  await service.approve('owner-a', '小太阳', options);
  call = async () => block; await assert.rejects(service.approve('owner-a', '小太阳', options), /文字存在风险/);
  call = async () => { throw new Error('network failure'); }; await assert.rejects(service.approve('owner-a', '小太阳', options), /尚未保存/);
});

test('legacy active and inactive names and old interpolated feedback are withheld without changing the save', async () => {
  const stored = initial(); stored.pets.cat.name = '旧风险名字'; stored.pets.cat.named = true;
  stored.pets.dog = { ...stored.pets.cat, id: 'dog', name: '另一旧名字', affection: 24 }; stored.feedback = '旧风险名字吃饱饱啦！';
  const before = structuredClone(stored); call = async () => block;
  const safe = await new NameSafetyService().display('owner-a', stored, options);
  const dto = views.namespace.buildGameViews(safe.state, Date.now(), safe.notice);
  const json = JSON.stringify(dto);
  assert.equal(json.includes('旧风险名字'), false); assert.equal(json.includes('另一旧名字'), false);
  assert.equal(dto.views.home.pet.name, '阿橘'); assert.equal(dto.views.home.pet.named, false); assert.match(dto.views.home.safetyNotice, /风险/);
  assert.equal(dto.views.home.profile.balance, before.balance); assert.equal(dto.views.home.profile.pets.dog.affection, 24); assert.deepEqual(stored, before);
});

test('unavailable detection temporarily hides custom names and never poisons retry cache', async () => {
  const stored = initial(); stored.pets.cat.name = '小太阳'; stored.pets.cat.named = true;
  const service = new NameSafetyService(); call = async () => { throw new Error('timeout'); };
  const first = await service.display('owner-a', stored, options); assert.equal(first.state.pets.cat.name, '阿橘'); assert.match(first.notice, /暂不可用/);
  call = async () => pass; const second = await service.display('owner-a', stored, options); assert.equal(second.state.pets.cat.name, '小太阳');
});

test('read decision cache is isolated by owner and exact text', async () => {
  const stored = initial(); stored.pets.cat.name = '小太阳'; stored.pets.cat.named = true;
  const service = new NameSafetyService(); let count = 0; call = async () => { count++; return pass; };
  await service.display('owner-a', stored, options); await service.display('owner-a', stored, options); assert.equal(count, 1);
  await service.display('owner-b', stored, options); assert.equal(count, 2);
  stored.pets.cat.name = '小月亮'; await service.display('owner-a', stored, options); assert.equal(count, 3);
});

test('game actions no longer interpolate user names into persisted feedback', () => {
  const stored = initial(); stored.pets.cat.name = '未经审名字'; stored.pets.cat.named = true;
  for (const action of ['rename','draw','meal','pat','snack','switch']) {
    const next = engine.namespace.applyAction(stored, { action, name: '自定义名字', pet: 'dog', item: 'cookie', operationId: 'test' }, Date.now());
    assert.equal(next.state.feedback.includes('未经审名字'), false); assert.equal(next.state.feedback.includes('自定义名字'), false);
  }
});

test('both clients reject older pre-moderation snapshots', () => {
  for (const file of ['src/hooks/use-pet-game.ts','opencard/src/services/card-data.ts']) {
    const text = fs.readFileSync(path.join(root, file), 'utf8'); assert.equal(text.includes('luck-pet-2.0.0'), false); assert.equal(text.includes('luck-pet-2.1.0'), true);
  }
});

test('adopt, switch-with-name and rename cannot reach persistence on risk or detection errors', async () => {
  const writes = [];
  const repository = { apply: async (...args) => { writes.push(args); return { success: true }; } };
  const service = new gameServiceModule.namespace.GameService(repository, new NameSafetyService());
  for (const action of ['adopt','switch','rename']) {
    call = async () => block;
    await assert.rejects(service.action('real-platform-id', { action, name: '测试名字', pet: 'cat', operationId: 'test-risk' }, options), /文字存在风险/);
    call = async () => { throw Object.assign(new Error('permission unavailable'), { err_no: 28001018 }); };
    await assert.rejects(service.action('real-platform-id', { action, name: '测试名字', pet: 'cat', operationId: 'test-error' }, options), /尚未保存/);
  }
  assert.equal(writes.length, 0);
  call = async () => pass;
  await service.action('real-platform-id', { action: 'rename', name: '小橘Ａ１', operationId: 'test-pass', approvedName: '伪造客户端值' }, options);
  assert.equal(writes.length, 1); assert.equal(writes[0][1].name, '小橘A1'); assert.equal(writes[0][2], '小橘A1');
});

test('a timeout cannot approve the write, and a late response cannot become a cached pass', async () => {
  const service = new NameSafetyService(); let complete;
  call = () => new Promise(resolve => { complete = resolve; });
  await assert.rejects(service.approve('timeout-owner', '小太阳', options), /尚未保存/);
  complete(pass); await new Promise(resolve => setTimeout(resolve, 1));
  call = async () => block;
  const stored = initial(); stored.pets.cat.name = '小太阳'; stored.pets.cat.named = true;
  const safe = await service.display('timeout-owner', stored, options); assert.equal(safe.state.pets.cat.name, '阿橘'); assert.match(safe.notice, /风险/);
});
