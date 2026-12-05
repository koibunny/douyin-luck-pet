import type { CardData, GameState } from '../card-data/card-data.types';
import { ITEMS, LEVELS, PETS, ROOM_IMAGE } from './catalog';
import { dayKey, normalizeState } from './game-engine';
import { VISUAL_ASSETS } from './visual-assets';

export function buildGameViews(source: GameState | null, now: number): CardData {
  const date = dayKey(now), profile = source ? normalizeState(source, now) : null;
  const pet = profile?.pets[profile.active] ?? null;
  const baseDefinition = PETS.find(x => x.id === pet?.id) ?? null;
  const definition = baseDefinition ? { ...baseDefinition, name: pet!.name, reactions: { fed: VISUAL_ASSETS[pet!.id + '-fed'], play: VISUAL_ASSETS[pet!.id + '-play'] } } : null;
  let levelIndex = 0;
  LEVELS.forEach((level,i) => { if ((pet?.affection ?? 0) >= level.threshold) levelIndex = i; });
  const level = LEVELS[levelIndex], nextLevel = LEVELS[levelIndex + 1] ?? null;
  const progress = nextLevel ? Math.min(100, Math.round(((pet?.affection ?? 0) - level.threshold) / (nextLevel.threshold - level.threshold) * 100)) : 100;
  const today = profile?.fortunes.find(x => x.date === date) ?? null;
  const dateLabel = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: 'long', day: 'numeric', weekday: 'short' }).format(new Date(now));
  return {
    contractVersion: 'luck-pet-2.0.0', displayMode: profile ? 'home' : 'adopt',
    views: {
      home: { date, dateLabel, profile, pet, petDefinition: definition, level, nextLevel, progress, feedback: profile?.feedback || definition?.greeting || '挑一位小伙伴，一起接住今天的好运。', roomImage: ROOM_IMAGE, assets: VISUAL_ASSETS },
      adopt: { pets: PETS, title: '选一位好运小伙伴', description: '领养免费，陪伴从今天开始。' },
      fortune: { today, history: profile?.fortunes.slice().reverse() ?? [], instruction: '让小伙伴递给你今天的祝福。' },
      feed: { items: ITEMS.filter(x => x.kind === 'snack'), limit: 3, description: '主粮每天免费一次，零食每天最多三颗。' },
      wardrobe: { items: ITEMS.filter(x => x.kind !== 'snack'), description: '先试穿，再选择兑换，拥有后可以一直用。' },
      play: { duration: 10000, rounds: 5, requiredHits: 3, targets: [{ left: 8, top: 30 }, { left: 74, top: 45 }, { left: 8, top: 55 }, { left: 74, top: 28 }, { left: 10, top: 35 }], title: '一起接好运星', instruction: '点亮出现的星星，接住三颗就成功。' },
      shop: { items: ITEMS },
      growth: { levels: LEVELS, description: '亲密会一直积累，忙几天再来，它依然记得你。' },
    }, meta: { source: 'account', version: '2.0.0' },
  };
}
