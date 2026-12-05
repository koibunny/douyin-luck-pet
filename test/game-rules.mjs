import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { stripTypeScriptTypes } from 'node:module';
import { randomInt, randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';

// Execute the actual rule module. Only the Nest HTTP-exception dependency is
// replaced in this local harness; storage, platform identity and UI require E2E.
const root=path.resolve(import.meta.dirname,'..');
const read=file=>stripTypeScriptTypes(fs.readFileSync(path.join(root,file),'utf8'),{mode:'strip'});
const catalog=new vm.SourceTextModule(read('server/src/game/catalog.ts'));
await catalog.link(()=>{throw new Error('Unexpected catalog dependency');});await catalog.evaluate();
const nest=new vm.SyntheticModule(['BadRequestException'],function(){this.setExport('BadRequestException',class extends Error{});});
const crypto=new vm.SyntheticModule(['randomInt','randomUUID'],function(){this.setExport('randomInt',randomInt);this.setExport('randomUUID',randomUUID);});
const engine=new vm.SourceTextModule(read('server/src/game/game-engine.ts'));
await engine.link(id=>id==='@nestjs/common'?nest:id==='node:crypto'?crypto:id==='./catalog'?catalog:Promise.reject(new Error('Unexpected dependency '+id)));await engine.evaluate();
const {applyAction,dayKey,normalizeState}=engine.namespace;
const t=Date.parse('2026-12-04T02:00:00Z');
const act=(state,action,extra={},now=t)=>applyAction(state,{action,operationId:randomUUID(),...extra},now).state;
const adopt=()=>act(null,'adopt',{pet:'cat'});
const played=state=>{const started=applyAction(state,{action:'play-start',operationId:randomUUID()},t);return act(started.state,'play-finish',{sessionId:started.sessionId,hits:[{slot:0,elapsed:100},{slot:1,elapsed:2200},{slot:2,elapsed:4200}]},t+10000);};
test('first adoption grants only the account starter package',()=>{const s=adopt();assert.equal(s.balance,20);assert.equal(s.inventory.cookie,2);const switched=act(s,'adopt',{pet:'dog'});assert.equal(switched.balance,20);assert.equal(switched.inventory.cookie,2);});
test('daily draw remains fixed and pays once',()=>{const s=act(adopt(),'draw'),again=act(s,'draw');assert.equal(s.balance,40);assert.equal(again.balance,40);assert.deepEqual(again.fortunes,s.fortunes);});
test('the next seven draws avoid recent results',()=>{let s=adopt();const ids=[];for(let i=0;i<8;i++){s=act(s,'draw',{},t+i*86400000);ids.push(s.fortunes.at(-1).id);}assert.equal(new Set(ids).size,8);});
test('meal and petting caps survive switching species',()=>{let s=act(adopt(),'meal');s=act(s,'pat');s=act(s,'pat');assert.equal(s.pets.cat.affection,6);s=act(s,'switch',{pet:'frog'});assert.throws(()=>act(s,'meal'));assert.equal(act(s,'pat').pets.frog.affection,0);});
test('ordinary and special snacks share the three-snack quota',()=>{let s=act(adopt(),'buy',{item:'pudding'});s=act(s,'snack',{item:'cookie'});s=act(s,'snack',{item:'cookie'});s=act(s,'snack',{item:'pudding'});assert.equal(s.daily.snacks,3);assert.equal(s.pets.cat.affection,6);assert.throws(()=>act(s,'snack',{item:'pudding'}));});
test('all daily rewards total 30 plus the once-only starter 20',()=>{let s=act(adopt(),'draw');s=act(s,'meal');s=act(s,'pat');s=played(s);assert.equal(s.balance,50);assert.equal(s.earned,50);assert.equal(s.pets.cat.affection,10);const replay=played(s);assert.equal(replay.balance,50);assert.equal(replay.pets.cat.affection,10);});
test('daily affection max is sixteen with three snacks',()=>{let s=act(adopt(),'draw');s=act(s,'meal');s=act(s,'pat');s=played(s);s=act(s,'buy',{item:'cookie'});for(let i=0;i<3;i++)s=act(s,'snack',{item:'cookie'});assert.equal(s.pets.cat.affection,16);assert.equal(s.balance,45);assert.equal(s.earned,50);});
test('spending checks funds and permanent ownership',()=>{assert.throws(()=>act(adopt(),'buy',{item:'sunhat'}));let s=act(adopt(),'draw');s=act(s,'buy',{item:'sunhat'});assert.equal(s.balance,10);assert.equal(s.earned,40);assert.throws(()=>act(s,'buy',{item:'sunhat'}));assert.throws(()=>act(s,'equip',{item:'redbow'}));});
test('outfits can be equipped and removed without being consumed',()=>{let s=act(act(adopt(),'draw'),'buy',{item:'redbow'});s=act(s,'equip',{item:'redbow'});assert.equal(s.pets.cat.neck,'redbow');s=act(s,'equip',{slot:'neck'});assert.equal(s.pets.cat.neck,'');assert.ok(s.owned.includes('redbow'));assert.equal(s.balance,10);});
test('species toys cannot be bought for the wrong pet',()=>{const s=adopt();s.balance=100;assert.throws(()=>act(s,'buy',{item:'dog-toy'}));assert.equal(s.balance,100);});
test('early game finish cannot award points',()=>{const started=applyAction(adopt(),{action:'play-start',operationId:randomUUID()},t);assert.throws(()=>act(started.state,'play-finish',{sessionId:started.sessionId,hits:[]},t+5000));});
test('insufficient play hits do not consume the daily reward',()=>{const started=applyAction(adopt(),{action:'play-start',operationId:randomUUID()},t);const s=act(started.state,'play-finish',{sessionId:started.sessionId,hits:[{slot:0,elapsed:1}]},t+10000);assert.equal(s.daily.play,false);assert.equal(s.balance,20);});
test('invalid or duplicate round records cannot count as three hits',()=>{const started=applyAction(adopt(),{action:'play-start',operationId:randomUUID()},t);const s=act(started.state,'play-finish',{sessionId:started.sessionId,hits:[{slot:0,elapsed:1},{slot:0,elapsed:2},{slot:1,elapsed:1}]},t+10000);assert.equal(s.daily.play,false);});
test('Beijing midnight resets quotas while preserving assets and affinity',()=>{assert.equal(dayKey(Date.parse('2026-12-04T15:59:59Z')),'2026-12-04');assert.equal(dayKey(Date.parse('2026-12-04T16:00:00Z')),'2026-12-05');let s=act(adopt(),'meal');s=act(s,'draw');const next=normalizeState(s,t+86400000);assert.equal(next.pets.cat.hunger,80);assert.equal(next.pets.cat.affection,4);assert.equal(next.balance,40);assert.equal(next.daily.draw,false);assert.equal(next.daily.meal,false);assert.equal(normalizeState(s,t+20*86400000).pets.cat.hunger,20);});
test('failed actions leave the provided state unchanged',()=>{const s=adopt(),before=JSON.stringify(s);assert.throws(()=>act(s,'buy',{item:'sunhat'}));assert.equal(JSON.stringify(s),before);});

test('adoption persists the chosen pet name and normalizes full-width characters',()=>{const s=act(null,'adopt',{pet:'cat',name:'  小橘Ａ１  '});assert.equal(s.pets.cat.name,'小橘A1');assert.equal(s.pets.cat.named,true);assert.equal(s.balance,20);});
test('rename changes only the active pet and does not reset progress or balance',()=>{let s=act(adopt(),'meal');s=act(s,'rename',{name:'小太阳'});s=act(s,'switch',{pet:'dog',name:'饼干'});s=act(s,'rename',{name:'奶糖'});assert.equal(s.pets.cat.name,'小太阳');assert.equal(s.pets.cat.affection,4);assert.equal(s.pets.dog.name,'奶糖');assert.equal(s.balance,20);assert.equal(s.daily.meal,true);s=act(s,'switch',{pet:'cat'});assert.equal(s.pets.cat.name,'小太阳');});
test('invalid names cannot modify the existing archive',()=>{const s=adopt(),before=JSON.stringify(s);for(const name of ['', '太长太长太长太长九', '<script>', '小 猫', '猫🐱'])assert.throws(()=>act(s,'rename',{name}));assert.equal(JSON.stringify(s),before);});
test('legacy saves get a default name without losing their existing assets',()=>{let s=act(adopt(),'draw');delete s.pets.cat.name;delete s.pets.cat.named;const before=JSON.stringify(s),next=normalizeState(s,t);assert.equal(next.pets.cat.name,'阿橘');assert.equal(next.pets.cat.named,false);assert.equal(next.balance,40);assert.deepEqual(next.fortunes,s.fortunes);assert.equal(JSON.stringify(s),before);});
test('a stale cancellation cannot cancel a newer play session',()=>{const first=applyAction(adopt(),{action:'play-start',operationId:randomUUID()},t);const second=applyAction(first.state,{action:'play-start',operationId:randomUUID()},t+100);const stale=act(second.state,'play-cancel',{sessionId:first.sessionId},t+200);assert.equal(stale.session.id,second.sessionId);const cancelled=act(stale,'play-cancel',{sessionId:second.sessionId},t+300);assert.equal(cancelled.session,undefined);assert.equal(cancelled.balance,20);});
