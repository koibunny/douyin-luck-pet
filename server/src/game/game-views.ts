import type { CardData, GameState } from '../card-data/card-data.types';
import { ITEMS, LEVELS, PETS, ROOM_IMAGE } from './catalog';
import { dayKey, normalizeState } from './game-engine';
import { VISUAL_ASSETS } from './visual-assets';

// Legacy feedback could contain an unreviewed custom name. Only exact system text is returned.
const SAFE_FEEDBACK = new Set([
  '领养成功！20点好运值和2颗饼干已放进口袋。', '小伙伴来陪你啦。', '名字已保存，小伙伴记住啦！',
  '小伙伴送来今日祝福，好运值加20。', '这支今日签已经收好，明天再来见面。', '小伙伴吃饱饱啦！亲密度加4。',
  '小伙伴蹭蹭你的手，亲密度加2。', '小伙伴舒服地蹭了蹭你的手心。', '已换回轻松的基础造型。',
  '和小伙伴一起接住3颗好运星吧。', '陪玩已结束，随时可以再来。', '差一点点！再试一次，接住3颗星星就成功。',
  '和小伙伴配合真默契！好运值加10，亲密度加4。', '玩得好开心！今天的陪玩奖励已经领过啦。',
  ...ITEMS.flatMap(item => [`已兑换${item.name}，可在背包或衣柜使用。`, `已经用上${item.name}啦。`, `${item.name}真好吃！亲密度加2。`]),
]);

export function buildGameViews(source: GameState | null, now: number, safetyNotice?: string): CardData {
  const date = dayKey(now), profile = source ? normalizeState(source, now) : null;
  if (profile && !SAFE_FEEDBACK.has(profile.feedback)) profile.feedback = '今天也陪着你，一起接住小小的快乐。';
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
    contractVersion: 'luck-pet-2.1.0', displayMode: profile ? 'home' : 'adopt',
    views: {
      home: { date, dateLabel, profile, pet, petDefinition: definition, level, nextLevel, progress, feedback: profile?.feedback || definition?.greeting || '挑一位小伙伴，一起接住今天的好运。', safetyNotice, roomImage: ROOM_IMAGE, assets: VISUAL_ASSETS },
      adopt: { pets: PETS, title: '选一位好运小伙伴', description: '领养免费，陪伴从今天开始。' },
      fortune: { today, history: profile?.fortunes.slice().reverse() ?? [], instruction: '让小伙伴递给你今天的祝福。' },
      feed: { items: ITEMS.filter(x => x.kind === 'snack'), limit: 3, description: '主粮每天免费一次，零食每天最多三颗。' },
      wardrobe: { items: ITEMS.filter(x => x.kind !== 'snack'), description: '先试穿，再选择兑换，拥有后可以一直用。' },
      play: { duration: 10000, rounds: 5, requiredHits: 3, targets: [{ left: 8, top: 30 }, { left: 74, top: 45 }, { left: 8, top: 55 }, { left: 74, top: 28 }, { left: 10, top: 35 }], title: '一起接好运星', instruction: '点亮出现的星星，接住三颗就成功。' },
      shop: { items: ITEMS },
      growth: { levels: LEVELS, description: '亲密会一直积累，忙几天再来，它依然记得你。' },
    }, meta: { source: 'account', version: '2.1.0' },
  };
}
