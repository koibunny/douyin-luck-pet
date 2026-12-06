export type PetId = 'cat' | 'dog' | 'rabbit' | 'dinosaur' | 'frog';
export type ItemKind = 'snack' | 'head' | 'neck' | 'toy';
export interface PetState { id: PetId; name: string; named: boolean; hunger: number; affection: number; hungerDate: string; head: string; neck: string; toy: string; }
export interface DailyState { date: string; draw: boolean; meal: boolean; pat: boolean; play: boolean; snacks: number; }
export interface Fortune { id: string; date: string; title: string; blessing: string; suggestion: string; color: string; }
export interface PlaySession { id: string; startedAt: number; pet: PetId; toy: string; }
export interface GameState { version: 1; active: PetId; balance: number; earned: number; pets: Partial<Record<PetId, PetState>>; owned: string[]; inventory: Record<string, number>; daily: DailyState; fortunes: Fortune[]; session?: PlaySession; feedback: string; }
export interface PetDefinition { id: PetId; name: string; label: string; image: string; personality: string; greeting: string; reactions?: { fed: string; play: string }; }
export interface ItemDefinition { id: string; name: string; kind: ItemKind; price: number; symbol: string; description: string; pet?: PetId; }
export interface LevelDefinition { name: string; threshold: number; description: string; }
export interface HomeView { date: string; dateLabel: string; profile: GameState | null; pet: PetState | null; petDefinition: PetDefinition | null; level: LevelDefinition; nextLevel: LevelDefinition | null; progress: number; feedback: string; safetyNotice?: string; roomImage?: string; assets: Record<string, string>; }
export interface CardData { contractVersion: string; displayMode: 'home' | 'adopt'; views: { home: HomeView; adopt: { pets: PetDefinition[]; title: string; description: string }; fortune: { today: Fortune | null; history: Fortune[]; instruction: string }; feed: { items: ItemDefinition[]; limit: number; description: string }; wardrobe: { items: ItemDefinition[]; description: string }; play: { duration: number; rounds: number; requiredHits: number; targets: { left: number; top: number }[]; title: string; instruction: string }; shop: { items: ItemDefinition[] }; growth: { levels: LevelDefinition[]; description: string } }; meta: { source: 'account'; version: string }; }
export interface DyCardApiResponse { success: boolean; data: string; message?: string; }
export type GameAction = 'adopt' | 'switch' | 'rename' | 'draw' | 'meal' | 'snack' | 'pat' | 'buy' | 'equip' | 'play-start' | 'play-finish' | 'play-cancel';
export interface ActionInput { action: GameAction; operationId: string; name?: string; pet?: PetId; item?: string; slot?: 'head' | 'neck' | 'toy'; sessionId?: string; hits?: { slot: number; elapsed: number }[]; }
