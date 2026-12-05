import type { ItemDefinition, LevelDefinition, PetDefinition, PetId } from '../card-data/card-data.types';

export const PET_IDS: PetId[] = ['cat', 'dog', 'rabbit', 'dinosaur', 'frog'];
// Images are supplied by the platform asset upload receipt before verification.
export const ASSET_URLS: Record<PetId, string> = {
  cat: 'https://lf-aihub.douyinpic.com/obj/developer/card_7715290298368871187_ext/imagex-q75/e5c4b3a55f56.png',
  dog: 'https://lf-aihub.douyinpic.com/obj/developer/card_7715290298368871187_ext/imagex-q75/309c386b035d.png',
  rabbit: 'https://lf-aihub.douyinpic.com/obj/developer/card_7715290298368871187_ext/imagex-q75/8d56e7639939.png',
  dinosaur: 'https://lf-aihub.douyinpic.com/obj/developer/card_7715290298368871187_ext/imagex-q75/4ce7a2abfa55.png',
  frog: 'https://lf-aihub.douyinpic.com/obj/developer/card_7715290298368871187_ext/72304a06bc6a.png',
};
export const ROOM_IMAGE = 'https://lf-aihub.douyinpic.com/obj/developer/card_7715290298368871187_ext/imagex-q75/a9daedf51c3f.png';
export const PETS: PetDefinition[] = [
  { id: 'cat', name: '阿橘', label: '猫咪', image: ASSET_URLS.cat, personality: '喜欢晒太阳，也喜欢你', greeting: '今天的好运，我替你接住啦。' },
  { id: 'dog', name: '布丁', label: '小狗', image: ASSET_URLS.dog, personality: '见到你就忍不住摇尾巴', greeting: '等你好久啦，一起玩吧！' },
  { id: 'rabbit', name: '团团', label: '兔子', image: ASSET_URLS.rabbit, personality: '软乎乎的安静小伙伴', greeting: '把今天的温柔分你一半。' },
  { id: 'dinosaur', name: '小尾巴', label: '恐龙', image: ASSET_URLS.dinosaur, personality: '个子小小，勇气大大', greeting: '今天也一起勇敢一点点。' },
  { id: 'frog', name: '呱呱', label: '青蛙', image: ASSET_URLS.frog, personality: '把平凡日子过得呱呱乐', greeting: '呱！今天又是可爱的一天。' },
];
export const ITEMS: ItemDefinition[] = [
  { id: 'cookie', name: '星星饼干', kind: 'snack', price: 5, symbol: '★', description: '饱腹加10，亲密加2' },
  { id: 'pudding', name: '云朵布丁', kind: 'snack', price: 10, symbol: '☁', description: '饱腹加20，亲密加2' },
  { id: 'sunhat', name: '小黄帽', kind: 'head', price: 30, symbol: '☀', description: '一顶装满阳光的小帽子' },
  { id: 'starcrown', name: '星星冠', kind: 'head', price: 30, symbol: '★', description: '把小星星戴在头上' },
  { id: 'redbow', name: '莓果领结', kind: 'neck', price: 30, symbol: '୨୧', description: '给小伙伴一点甜甜的仪式感' },
  { id: 'greenscarf', name: '薄荷围巾', kind: 'neck', price: 30, symbol: '〰', description: '软软的一圈薄荷色' },
  { id: 'cat-toy', name: '逗猫棒', kind: 'toy', price: 60, symbol: '✦', description: '猫咪专属 · 陪玩改为点亮小羽星', pet: 'cat' },
  { id: 'dog-toy', name: '小飞盘', kind: 'toy', price: 60, symbol: '◎', description: '小狗专属 · 陪玩改为点亮飞盘', pet: 'dog' },
  { id: 'rabbit-toy', name: '玩耍隧道', kind: 'toy', price: 60, symbol: '⌒', description: '兔子专属 · 陪玩改为点亮小拱门', pet: 'rabbit' },
  { id: 'dinosaur-toy', name: '弹力球', kind: 'toy', price: 60, symbol: '●', description: '恐龙专属 · 陪玩改为点亮弹力球', pet: 'dinosaur' },
  { id: 'frog-toy', name: '荷叶蹦床', kind: 'toy', price: 60, symbol: '❋', description: '青蛙专属 · 陪玩改为点亮荷叶花', pet: 'frog' },
];
export const LEVELS: LevelDefinition[] = [
  { name: '初见', threshold: 0, description: '从今天开始认识你' },
  { name: '熟悉', threshold: 20, description: '看到你就会开心地打招呼' },
  { name: '信任', threshold: 60, description: '愿意主动靠近你的手心' },
  { name: '亲密', threshold: 150, description: '在你身边撒娇和放松' },
  { name: '挚友', threshold: 300, description: '每一次陪伴都成了珍贵的小回忆' },
];
export const SIGN_GROUPS = [
  { title: '小事顺心', color: '暖橙', blessings: ['愿今天的小事都顺一点。', '愿每一份认真都被温柔接住。', '把一份稳稳的安心送给你。', '愿忙碌的间隙也有轻松时刻。', '愿你慢慢靠近自己喜欢的生活。'], suggestions: ['先完成一件五分钟的小事。', '把最重要的一件事写下来。', '给桌面留出一小块整洁。', '做完一件事就夸夸自己。', '让今天的计划少一点、实一点。'] },
  { title: '先走一步', color: '杏黄', blessings: ['把一点勇气送给今天的你。', '愿你能安心地试一试。', '每个小小开始都值得珍惜。', '愿你相信自己的认真。', '把想做的事往前推一点点。'], suggestions: ['给拖延很久的事情开个头。', '尝试一个很小的新选择。', '把想说的感谢说出口。', '给自己十分钟尝试新事物。', '为一个小目标安排第一步。'] },
  { title: '慢慢来也好', color: '奶油白', blessings: ['今天也值得被温柔对待。', '愿你拥有属于自己的节奏。', '把片刻松弛留在心里。', '不用着急，花会慢慢开。', '愿你在日常里找到安静。'], suggestions: ['留十分钟给自己。', '听完一首喜欢的歌。', '把肩膀轻轻放松一下。', '抬头看看窗外的光。', '慢慢喝完一杯温水。'] },
  { title: '温柔相遇', color: '浅粉', blessings: ['愿你遇见让人放松的善意。', '把一份温柔分给你。', '愿简单的问候也带来暖意。', '善意值得被好好收藏。', '愿今天有人与你分享微笑。'], suggestions: ['向熟悉的人说一句谢谢。', '给需要的人一个真诚鼓励。', '认真听完一个人的分享。', '把一句好话送给想到的人。', '向身边的人笑一笑。'] },
  { title: '留意小美好', color: '薄荷绿', blessings: ['愿日常里有一点新鲜。', '把一份小小惊喜送给你。', '愿你发现被忽略的美好。', '普通的一天也可以很可爱。', '愿细碎的小事照亮心情。'], suggestions: ['看看平时忽略的风景。', '拍下一束喜欢的光。', '记录今天一个开心瞬间。', '试试不同的散步路线。', '找一件值得期待的小事。'] },
  { title: '笑一笑出发', color: '天空蓝', blessings: ['送你一份轻盈的好心情。', '愿今天也有值得笑的瞬间。', '把一个明亮的笑容送给你。', '愿你把喜欢的事装进口袋。', '可爱的你值得可爱的一天。'], suggestions: ['从喜欢的一首歌开始。', '和小宠物玩十秒钟。', '收藏一句让自己开心的话。', '给今天选一个喜欢的颜色。', '夸夸今天认真生活的自己。'] },
];
