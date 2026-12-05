import { BadRequestException } from '@nestjs/common';
import { randomInt, randomUUID } from 'node:crypto';
import type { ActionInput, DailyState, GameState, PetId, PetState } from '../card-data/card-data.types';
import { ITEMS, PET_IDS, PETS, SIGN_GROUPS } from './catalog';

export function dayKey(now: number): string { return new Date(now + 8 * 3600000).toISOString().slice(0, 10); }
export function newDaily(date: string): DailyState { return { date, draw: false, meal: false, pat: false, play: false, snacks: 0 }; }
export function normalizePetName(input: unknown): string {
  if (typeof input !== 'string') fail('请给小伙伴起个名字');
  const name = input.normalize('NFKC').trim();
  if (!/^[\p{Script=Han}A-Za-z0-9]{1,8}$/u.test(name)) fail('名字请用1–8个汉字、字母或数字');
  return name;
}
function newPet(id: PetId, date: string, name?: string): PetState { return { id, name: name === undefined ? PETS.find(x => x.id === id)!.name : normalizePetName(name), named: name !== undefined, hunger: 50, affection: 0, hungerDate: date, head: '', neck: '', toy: 'starball' }; }
function fail(message: string): never { throw new BadRequestException(message); }
export function normalizeState(source: GameState, now: number): GameState {
  const state: GameState = structuredClone(source); const date = dayKey(now);
  if (state.daily.date !== date) state.daily = newDaily(date);
  for (const pet of Object.values(state.pets)) {
    if (!pet) continue;
    if (!pet.name) { pet.name = PETS.find(x => x.id === pet.id)?.name ?? '小伙伴'; pet.named = false; }
    const days = Math.max(0, Math.floor((Date.parse(date) - Date.parse(pet.hungerDate)) / 86400000));
    pet.hunger = Math.max(20, pet.hunger - days * 20); pet.hungerDate = date;
  }
  return state;
}
export function applyAction(source: GameState | null, input: ActionInput, now: number): { state: GameState; sessionId?: string } {
  const date = dayKey(now);
  if (input.action === 'adopt' && !source) {
    if (!input.pet || !PET_IDS.includes(input.pet)) fail('请选择一位小伙伴');
    const id = input.pet;
    return { state: { version: 1, active: id, balance: 20, earned: 20, pets: { [id]: newPet(id, date, input.name) }, owned: ['starball'], inventory: { cookie: 2, pudding: 0 }, daily: newDaily(date), fortunes: [], feedback: '领养成功！20点好运值和2颗饼干已放进口袋。' } };
  }
  if (!source) fail('请先领养一位小伙伴');
  const state = normalizeState(source, now); const pet = state.pets[state.active];
  if (!pet) fail('宠物档案读取失败，请重新进入');
  const daily = state.daily;
  const credit = (amount: number) => { state.balance += amount; state.earned += amount; };
  if (input.action === 'adopt' || input.action === 'switch') {
    if (!input.pet || !PET_IDS.includes(input.pet)) fail('请选择一位小伙伴');
    state.pets[input.pet] ??= newPet(input.pet, date, input.name); state.active = input.pet; delete state.session;
    state.feedback = `${state.pets[input.pet]!.name}来陪你啦。`;
  } else if (input.action === 'rename') {
    pet.name = normalizePetName(input.name); pet.named = true;
    state.feedback = `从今天起，我叫${pet.name}啦！`;
  } else if (input.action === 'draw') {
    if (!daily.draw) {
      const recent = new Set(state.fortunes.slice(-7).map(x => x.id));
      const pool = SIGN_GROUPS.flatMap((group,g) => group.blessings.map((blessing,i) => ({ id: `${g}-${i}`, date, title: group.title, blessing, suggestion: group.suggestions[i], color: group.color })));
      const choices = pool.filter(x => !recent.has(x.id));
      state.fortunes.push(choices[randomInt(choices.length)]); daily.draw = true; credit(20);
      state.feedback = `${pet.name}送来今日祝福，好运值加20。`;
    } else state.feedback = '这支今日签已经收好，明天再来见面。';
  } else if (input.action === 'meal') {
    if (daily.meal) fail('今天的免费主粮已喂过，明天再来吧');
    pet.hunger = Math.min(100, pet.hunger + 50); pet.affection += 4; daily.meal = true;
    state.feedback = `${pet.name}吃饱饱啦！亲密度加4。`;
  } else if (input.action === 'pat') {
    if (!daily.pat) { pet.affection += 2; daily.pat = true; state.feedback = `${pet.name}蹭蹭你的手，亲密度加2。`; }
    else state.feedback = `${pet.name}舒服地蹭了蹭你的手心。`;
  } else if (input.action === 'snack') {
    const item = ITEMS.find(x => x.id === input.item && x.kind === 'snack');
    if (!item) fail('请选择背包里的零食');
    if (daily.snacks >= 3) fail('今天已经吃过3颗零食，明天继续吧');
    if ((state.inventory[item.id] ?? 0) < 1) fail('零食用完啦，先去商店兑换吧');
    state.inventory[item.id]--; daily.snacks++; pet.hunger = Math.min(100, pet.hunger + (item.id === 'cookie' ? 10 : 20)); pet.affection += 2;
    state.feedback = `${pet.name}：${item.name}真好吃！亲密度加2。`;
  } else if (input.action === 'buy') {
    const item = ITEMS.find(x => x.id === input.item);
    if (!item) fail('这件物品暂不可兑换');
    if (item.pet && item.pet !== state.active) fail('请先切换到这件玩具对应的宠物');
    if (item.kind !== 'snack' && state.owned.includes(item.id)) fail('已经拥有这件物品，可以直接使用');
    if (item.kind === 'snack' && (state.inventory[item.id] ?? 0) >= 99) fail('这份零食已经装满99颗');
    if (state.balance < item.price) fail(`还差${item.price - state.balance}点好运值`);
    state.balance -= item.price;
    if (item.kind === 'snack') state.inventory[item.id] = (state.inventory[item.id] ?? 0) + 1;
    else state.owned.push(item.id);
    state.feedback = `已兑换${item.name}，可在背包或衣柜使用。`;
  } else if (input.action === 'equip') {
    if (!input.item) {
      if (input.slot === 'head') pet.head = ''; else if (input.slot === 'neck') pet.neck = ''; else if (input.slot === 'toy') pet.toy = 'starball'; else fail('请选择要换下的物品');
      state.feedback = '已换回轻松的基础造型。';
    } else {
      const item = ITEMS.find(x => x.id === input.item);
      if (!item || !state.owned.includes(item.id)) fail('请先兑换这件物品');
      if (item.pet && item.pet !== state.active) fail('这件玩具属于另一位小伙伴');
      if (item.kind === 'head') pet.head = item.id; else if (item.kind === 'neck') pet.neck = item.id; else if (item.kind === 'toy') pet.toy = item.id; else fail('零食请在喂养中使用');
      state.feedback = `已经用上${item.name}啦。`;
    }
  } else if (input.action === 'play-start') {
    const sessionId = randomUUID(); state.session = { id: sessionId, startedAt: now, pet: state.active, toy: pet.toy };
    state.feedback = '和小伙伴一起接住3颗好运星吧。'; return { state, sessionId };
  } else if (input.action === 'play-cancel') {
    if (!state.session || state.session.id === input.sessionId) { delete state.session; state.feedback = '陪玩已结束，随时可以再来。'; }
  } else if (input.action === 'play-finish') {
    const session = state.session;
    if (!session || session.id !== input.sessionId || session.pet !== state.active) fail('这次陪玩已结束，请重新开始');
    if (now - session.startedAt < 10000 || now - session.startedAt > 60000) fail('陪玩时间未完成或已超时，请重新开始');
    const valid = new Set((input.hits ?? []).filter(x => Number.isInteger(x.slot) && x.slot >= 0 && x.slot < 5 && Number.isFinite(x.elapsed) && x.elapsed >= x.slot * 2000 && x.elapsed < (x.slot + 1) * 2000).map(x => x.slot));
    delete state.session;
    if (valid.size < 3) state.feedback = '差一点点！再试一次，接住3颗星星就成功。';
    else if (!daily.play) { daily.play = true; pet.affection += 4; credit(10); state.feedback = `和${pet.name}配合真默契！好运值加10，亲密度加4。`; }
    else state.feedback = '玩得好开心！今天的陪玩奖励已经领过啦。';
  } else fail('暂不支持这个操作');
  return { state };
}
