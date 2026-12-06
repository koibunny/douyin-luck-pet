import { View, Text, Image } from '@tarojs/components';
import { Input } from '@/components/ui/input';
import { useEffect, useState } from 'react';
import { useShareAppMessage } from '@tarojs/taro';
import { CustomNavSpace } from '@/components/custom-nav-space';
import { PetPortrait } from '@/components/pet-portrait';
import { usePetGame } from '@/hooks/use-pet-game';
import type { ActionInput, ItemDefinition, PetId } from '@/types/game';
import { RoomSurface } from '@/components/room-surface';
import { isValidPetName, normalizePetNameInput } from '@/lib/pet-name';
import { PET_SHARE } from '@/lib/share-cover';

type Panel = 'home' | 'fortune' | 'feed' | 'wardrobe' | 'bag' | 'pets' | 'name' | 'growth' | 'history';
type Slot = 'head' | 'neck' | 'toy';

export default function Index() {
  useShareAppMessage(() => ({ ...PET_SHARE }));
  const game = usePetGame(), { data, busy, playing } = game;
  const [panel, setPanel] = useState<Panel>('home'), [species, setSpecies] = useState<PetId>('cat');
  const [nameDraft, setNameDraft] = useState(''), [localError, setLocalError] = useState('');
  const [slot, setSlot] = useState<Slot>('head'), [selected, setSelected] = useState<ItemDefinition | null>(null);
  const [bagTab, setBagTab] = useState<'snacks' | 'toys'>('snacks'), [historyPage, setHistoryPage] = useState(0), [historyDetail, setHistoryDetail] = useState(false), [growthPage, setGrowthPage] = useState(0);
  const home = data?.views.home, profile = home?.profile, pet = home?.pet;
  const definition = profile ? home?.petDefinition : data?.views.adopt.pets.find(value => value.id === species);
  const assets = home?.assets ?? {}, today = data?.views.fortune.today;
  const locked = busy || playing;
  useEffect(() => { if (game.error.includes('文字存在风险')) setNameDraft(''); }, [game.error]);
  const savedPetName = pet?.name, savedPetId = pet?.id, hasName = pet?.named;
  const hasProfile = Boolean(profile), previewName = definition?.name;
  useEffect(() => {
    if (savedPetId) { setNameDraft(savedPetName ?? ''); if (!hasName) setPanel('name'); }
  }, [savedPetId, savedPetName, hasName]);
  useEffect(() => { if (!hasProfile && previewName) setNameDraft(previewName); }, [previewName, hasProfile]);

  const open = (next: Panel) => {
    if (locked) return;
    setLocalError(''); game.clearError(); setSelected(null); setPanel(next);
    if (next === 'name') setNameDraft(pet?.name ?? definition?.name ?? '');
    if (next === 'growth') setGrowthPage(data?.views.growth.levels.findIndex(level => level.name === home?.level.name) ?? 0);
  };
  const run = async (input: Omit<ActionInput, 'operationId'>) => {
    setLocalError(''); const next = await game.perform(input);
    if (next && (input.action === 'rename' || input.action === 'adopt' || input.action === 'switch')) { setSelected(null); setPanel(next.views.home.pet?.named ? 'home' : 'name'); }
    return next;
  };
  const submitName = async () => {
    if (locked) return;
    const value = normalizePetNameInput(nameDraft);
    if (!isValidPetName(value)) { setLocalError('名字请用1–8个汉字、字母或数字'); return; }
    await run({ action: profile ? 'rename' : 'adopt', name: value, ...(profile ? {} : { pet: species }) });
  };
  const action = (next: 'fortune' | 'feed' | 'play' | 'wardrobe') => {
    if (!profile || locked) return;
    if (next === 'play') { setPanel('home'); setSelected(null); void game.startPlay(); return; }
    open(next);
    if (next === 'fortune' && !profile.daily.draw) void run({ action: 'draw' });
  };
  const wardrobeItems = data?.views.wardrobe.items.filter(item => item.kind === slot && (!item.pet || item.pet === profile?.active)) ?? [];
  const outfit = pet ? { head: panel === 'wardrobe' && selected?.kind === 'head' ? selected.id : pet.head, neck: panel === 'wardrobe' && selected?.kind === 'neck' ? selected.id : pet.neck } : undefined;
  const ownsSelection = Boolean(selected && profile?.owned.includes(selected.id));
  const selectionEquipped = Boolean(selected && (selected.kind === 'head' ? pet?.head === selected.id : selected.kind === 'neck' ? pet?.neck === selected.id : pet?.toy === selected.id));
  const previewing = panel === 'wardrobe' && selected && !selectionEquipped && (selected.kind === 'head' || selected.kind === 'neck');
  const canWear = selected ? ownsSelection || (profile?.balance ?? 0) >= selected.price : true;
  const activeToy = data?.views.shop.items.find(item => item.id === pet?.toy);
  const target = data?.views.play.targets[Math.min(4, Math.floor(game.elapsed / 2000))];
  const history = data?.views.fortune.history ?? [], sign = history[historyPage];
  const stageMessage = busy ? game.pendingAction === 'rename' || game.pendingAction === 'adopt' ? '正在检测名字…' : game.pendingAction === 'meal' || game.pendingAction === 'snack' ? '正在准备好吃的…' : game.pendingAction.startsWith('play') ? '正在收好这次快乐…' : '马上就好…' : playing ? game.roundHit ? '接住啦！' : '一起点亮小星星' : game.mood === 'fed' ? '好吃！还想和你贴贴♡' : game.mood === 'pat' ? '最喜欢你的摸摸啦♡' : game.mood ? home?.feedback : profile ? '今天也陪着你♡' : '我会记住你给我的名字';
  const error = localError || game.error;
  const picture = (key: string, fallback = '✦', extra = '') => assets[key] ? <Image className={'room-item-image ' + extra} src={assets[key]} mode="aspectFit" /> : <Text className="text-xl leading-6 room-icon-fallback">{fallback}</Text>;
  const selectionLabel = selected ? selectionEquipped ? '已穿戴' + selected.name : ownsSelection ? '穿上' + selected.name : '兑换 ' + selected.price + ' 好运值' : '先点选一件试穿';
  const header = (title: string, back: Panel = 'home') => <View className="room-panel-header"><Text className="text-sm font-semibold leading-5 room-panel-title">{title}</Text><View className="room-close" onClick={() => open(back)} ariaLabel="收起面板"><Text className="text-base leading-5 room-close-text">×</Text></View></View>;
  const changeSpecies = (id: PetId) => {
    if (locked) return;
    if (profile) { void run({ action: 'switch', pet: id }); return; }
    setSpecies(id); setLocalError('');
  };

  return <RoomSurface>
    <CustomNavSpace />
    {data ? <View className="room-header px-5 pt-1.5 pb-2.5 shrink-0">
      <View className="room-identity-row">
        <View className="room-identity" onClick={() => { if (profile) open('pets'); }} ariaLabel="伙伴与改名">
          {definition ? <Image className="room-avatar" src={definition.image} mode="aspectFit" /> : null}
          <View className="room-identity-copy"><Text className="text-base font-semibold leading-6 room-name-text">{definition?.name ?? '认识新伙伴'}{profile ? ' ⌄' : ''}</Text><Text className="text-xs leading-4 room-level-text">{profile ? home?.level.name + ' · 今天也一起长大' : '选择一位喜欢的小伙伴'}</Text></View>
        </View>
        <View className="room-wallet pl-1.5 pr-3 py-1">{picture('starball')}<Text className="text-base font-semibold leading-6 room-wallet-value">{profile?.balance ?? 0}</Text></View>
      </View>
      {profile ? <View className="room-status-row">
        <View className="room-status"><Text className="text-xs leading-4 room-status-label">{'饱腹 ' + pet?.hunger}</Text><View className="room-status-track"><View className="room-status-fill" style={{ width: (pet?.hunger ?? 0) + '%' }} /></View></View>
        <View className="room-status"><Text className="text-xs leading-4 room-status-label">{'♥ 亲密 ' + pet?.affection}</Text><View className="room-status-track"><View className="room-status-fill room-status-pink" style={{ width: (home?.progress ?? 0) + '%' }} /></View></View>
      </View> : null}
    </View> : null}

    <View className="room-body">
      {!data ? <View className="room-loading"><Text className="text-base leading-6 room-loading-text">{error || '小伙伴正在向你跑来…'}</Text><View className="room-solid-button" onClick={() => void game.refresh()}><Text className="text-base font-medium leading-6 room-white-text">重新连接</Text></View></View> : <>
        <View className={'room-stage ' + (panel === 'fortune' ? 'room-stage-fortune' : '')}>
          {home?.roomImage ? <Image className="room-scenery" src={home.roomImage} mode="aspectFill" /> : null}
          {playing ? <View className="room-play-hud"><View className="room-hud-chip flex items-center rounded-full border border-[#cfe1ad] bg-[#587a40] px-2 py-1"><Text className="text-sm font-medium leading-5 room-hud-text">{'已接住 ' + Math.min(game.hitCount, data.views.play.requiredHits) + '/' + data.views.play.requiredHits}</Text></View><View className="room-hud-chip flex items-center rounded-full border border-[#cfe1ad] bg-[#587a40] px-2 py-1"><Text className="text-sm font-medium leading-5 room-hud-text">{'剩余 ' + Math.max(0, Math.ceil((data.views.play.duration - game.elapsed) / 1000)) + '秒'}</Text></View></View> : null}
          <View className="room-bubble px-3 py-2"><Text className="text-sm font-medium leading-5 room-bubble-text">{stageMessage}</Text></View>
          {profile && !playing ? <View className="room-backpack" onClick={() => open('bag')} ariaLabel="打开背包">{picture('backpack')}<Text className="text-xs leading-4 room-backpack-label">背包</Text></View> : null}
          <View className="room-pet-spot"><View className="room-pet-square">{definition ? <PetPortrait pet={definition} outfit={outfit} mood={game.mood} warm={panel === 'feed' ? 'fed' : panel === 'wardrobe' || game.pendingAction.startsWith('play') ? 'play' : ''} onPat={() => { if (profile && !locked) void run({ action: 'pat' }); }} /> : null}</View></View>
          {game.mood === 'fed' ? <View className="room-food-bowl">{picture('bowl')}</View> : null}
          {game.gain ? <View className="room-floating-gain"><Text className="text-base font-semibold leading-6 room-gain-text">{game.gain}</Text></View> : null}
          {previewing ? <View className="room-preview-chip"><Text className="text-xs font-medium leading-4 room-preview-label">试穿中</Text></View> : null}
          {playing && !game.roundHit && target && game.elapsed < data.views.play.duration ? <View className="room-star-target" style={{ left: target.left + '%', top: target.top + '%' }} onClick={game.catchStar} ariaLabel="接住好运星">{activeToy ? <Text className="text-3xl leading-8 room-toy-symbol">{activeToy.symbol}</Text> : picture('starball', '★')}</View> : null}
          {panel === 'fortune' && today ? <View className="room-sign-prop">{picture('fortune')}</View> : null}
        </View>

        <View className={'room-context px-4 pt-2 pb-1 shrink-0 ' + (!profile ? 'room-context-adopt' : playing ? 'room-context-home' : 'room-context-' + panel)}>
          {error ? <View className="room-error"><Text className="text-xs leading-4 room-error-text">{error}</Text><View className="room-sync" onClick={() => void game.refresh()}><Text className="text-xs font-medium leading-4 room-error-text">同步</Text></View></View> : home?.safetyNotice ? <View className="room-error"><Text className="text-xs leading-4 room-error-text">{home.safetyNotice}</Text></View> : null}
          {!profile ? <>
            <View className="room-pet-choices">{data.views.adopt.pets.map(option => <View key={option.id} className={'room-pet-choice ' + (species === option.id ? 'room-choice-selected' : '')} onClick={() => changeSpecies(option.id)}><Image className="room-choice-image" src={option.image} mode="aspectFit" /><Text className="text-xs leading-4 room-choice-label">{option.label}</Text></View>)}</View>
            <View className="room-name-row"><Input className="room-name-input text-base leading-6" type="text" value={nameDraft} maxlength={16} placeholder="给它起个名字" placeholderStyle="color:#8e8475" confirmType="done" disabled={busy} onInput={event => { setNameDraft(event.detail.value); setLocalError(''); }} onConfirm={() => void submitName()} /><View className={'room-solid-button room-name-submit ' + (busy ? 'room-disabled' : '')} onClick={() => void submitName()}><Text className="text-sm font-medium leading-5 room-white-text">{busy ? '检测中…' : '领养并命名'}</Text></View></View>
            <Text className="text-xs leading-4 room-help-text">内置宠物 · 名字1–8字 · 免费领养</Text>
          </> : playing ? <View className="room-play-instruction"><Text className="text-sm leading-5 room-panel-title">{busy ? '正在收好快乐…' : '点亮星星，和' + pet?.name + '一起跳'}</Text><View className="room-soft-button" onClick={() => { if (!busy) void game.cancel(); }}><Text className="text-xs font-medium leading-4 room-green-text">结束陪玩</Text></View></View>
          : panel === 'home' ? <View className="room-home-prompt">{picture('fortune')}<View className="room-home-copy"><Text className="text-base font-semibold leading-6 room-panel-title">{profile.daily.draw ? '今日祝福已收好' : '每日首签 +20好运值'}</Text><Text className="text-xs leading-4 room-help-text">{profile.daily.draw ? '点抽签，和小伙伴再看一遍' : '点下方抽签，接住今天的小美好'}</Text></View></View>
          : panel === 'fortune' ? <>
            {header(busy && !today ? '小伙伴正在递来祝福…' : '小伙伴送你的今日祝福')}
            {today ? <View className="room-fortune-content"><Text className="text-lg font-semibold leading-7 room-fortune-title">{today.title}</Text><Text className="text-sm leading-5 room-fortune-blessing">{today.blessing}</Text><View className="room-fortune-detail" onClick={() => { setHistoryPage(0); setHistoryDetail(true); open('history'); }}><Text className="text-xs leading-4 room-green-text">{'幸运色 · ' + today.color + '    查看小建议 ›'}</Text></View></View> : <Text className="text-sm leading-5 room-help-text">{busy ? '正在抽取今天的祝福…' : '再点一次抽签试试'}</Text>}
          </> : panel === 'feed' ? <>
            {header('喂一口，快乐就多一点')}
            <View className="room-food-options">
              <View className={'room-item-tile ' + (profile.daily.meal || busy ? 'room-item-muted' : '')} onClick={() => { if (!locked && !profile.daily.meal) void run({ action: 'meal' }); }}>{picture('bowl')}<Text className="text-sm font-medium leading-5 room-tile-name">主粮</Text><Text className="text-xs leading-4 room-tile-detail">{profile.daily.meal ? '今日已喂' : '每日免费'}</Text></View>
              {data.views.feed.items.map(item => <View key={item.id} className={'room-item-tile ' + (profile.daily.snacks >= data.views.feed.limit || busy ? 'room-item-muted' : '')} onClick={() => { if (locked || profile.daily.snacks >= data.views.feed.limit) return; if ((profile.inventory[item.id] ?? 0) > 0) void run({ action: 'snack', item: item.id }); else { setBagTab('snacks'); open('bag'); } }}>{picture(item.id)}<Text className="text-sm font-medium leading-5 room-tile-name">{item.id === 'cookie' ? '饼干' : '布丁'}</Text><Text className="text-xs leading-4 room-tile-detail">{profile.daily.snacks >= data.views.feed.limit ? '明天再喂' : (profile.inventory[item.id] ?? 0) > 0 ? '×' + profile.inventory[item.id] : '去兑换'}</Text></View>)}
            </View>
          </> : panel === 'wardrobe' ? <>
            <View className="room-wardrobe-top"><View className="room-small-tabs">{(['head','neck','toy'] as Slot[]).map(value => <View key={value} className={'room-small-tab ' + (slot === value ? 'room-tab-active' : '')} onClick={() => { if (!locked) { setSlot(value); setSelected(null); } }}><Text className="text-xs font-medium leading-4 room-tab-label">{value === 'head' ? '头饰' : value === 'neck' ? '领饰' : '玩具'}</Text></View>)}</View><View className="room-close" onClick={() => open('home')}><Text className="text-base leading-5 room-close-text">×</Text></View></View>
            <View className="room-garment-options">{wardrobeItems.map(item => <View key={item.id} className={'room-garment ' + (selected?.id === item.id ? 'room-choice-selected' : '')} onClick={() => { if (!locked) setSelected(item); }}><Text className="text-lg leading-6 room-garment-icon">{item.symbol}</Text><View className="room-garment-copy"><Text className="text-xs font-medium leading-4 room-tile-name">{item.name}</Text><Text className="text-xs leading-4 room-tile-detail">{profile.owned.includes(item.id) ? '已拥有' : item.price + ' 好运'}</Text></View></View>)}<View className="room-garment room-undress" onClick={() => { if (!locked) { setSelected(null); void run({ action: 'equip', slot }); } }}><Text className="text-base leading-5 room-garment-icon">⊘</Text><Text className="text-xs leading-4 room-tile-name">{slot === 'toy' ? '免费球' : '不戴'}</Text></View></View>
            <View className={'room-solid-button room-wear-confirm ' + (!selected || busy || !canWear || selectionEquipped ? 'room-disabled' : '')} onClick={() => { if (selected && !locked && !selectionEquipped) void run({ action: ownsSelection ? 'equip' : 'buy', item: selected.id }); }}><Text className="text-sm font-medium leading-5 room-white-text">{busy ? '正在准备…' : selectionLabel}</Text></View>
          </> : panel === 'name' ? <>
            {header(pet?.named ? '给小伙伴换个名字' : '给小伙伴起个专属名字', 'pets')}
            <View className="room-name-row"><Input className="room-name-input text-base leading-6" type="text" value={nameDraft} maxlength={16} placeholder="输入宠物名字" placeholderStyle="color:#8e8475" disabled={busy} confirmType="done" onInput={event => { setNameDraft(event.detail.value); setLocalError(''); }} onConfirm={() => void submitName()} /><View className={'room-solid-button room-name-submit ' + (busy ? 'room-disabled' : '')} onClick={() => void submitName()}><Text className="text-sm font-medium leading-5 room-white-text">{busy ? '检测中…' : '确认名字'}</Text></View></View>
            <Text className="text-xs leading-4 room-help-text">1–8个汉字、字母或数字 · 检测后保存</Text>
          </> : panel === 'pets' ? <>
            {header('我的小伙伴')}
            <View className="room-pet-choices">{data.views.adopt.pets.map(option => <View key={option.id} className={'room-pet-choice ' + (profile.active === option.id ? 'room-choice-selected' : '')} onClick={() => changeSpecies(option.id)}><Image className="room-choice-image" src={option.image} mode="aspectFit" /><Text className="text-xs leading-4 room-choice-label">{option.label}</Text></View>)}</View>
            <View className="room-pets-bottom"><Text className="text-xs leading-4 room-help-text">{pet?.name + ' · ' + home?.level.name}</Text><View className="room-soft-button" onClick={() => open('name')}><Text className="text-sm font-medium leading-5 room-green-text">修改名字</Text></View></View>
          </> : panel === 'bag' ? <>
            <View className="room-wardrobe-top"><View className="room-small-tabs">{(['snacks','toys','history','growth'] as const).map(value => <View key={value} className={'room-small-tab ' + (value === bagTab ? 'room-tab-active' : '')} onClick={() => { if (value === 'history' || value === 'growth') open(value); else setBagTab(value); }}><Text className="text-xs font-medium leading-4 room-tab-label">{value === 'snacks' ? '零食' : value === 'toys' ? '玩具' : value === 'history' ? '签册' : '成长'}</Text></View>)}</View><View className="room-close" onClick={() => open('home')}><Text className="text-base leading-5 room-close-text">×</Text></View></View>
            <View className="room-bag-goods">{(bagTab === 'snacks' ? data.views.feed.items : data.views.shop.items.filter(item => item.kind === 'toy' && item.pet === profile.active)).map(item => <View key={item.id} className="room-bag-good">{picture(item.kind === 'toy' ? 'starball' : item.id)}<View className="room-bag-copy"><Text className="text-sm font-medium leading-5 room-tile-name">{item.name}</Text><Text className="text-xs leading-4 room-help-text">{item.kind === 'snack' ? '背包 ' + (profile.inventory[item.id] ?? 0) + '份' : profile.owned.includes(item.id) ? '永久拥有' : '伙伴专属'}</Text></View><View className="room-soft-button" onClick={() => { if (!locked) void run({ action: item.kind === 'toy' && profile.owned.includes(item.id) ? 'equip' : 'buy', item: item.id }); }}><Text className="text-xs font-medium leading-4 room-green-text">{item.kind === 'toy' && profile.owned.includes(item.id) ? '使用' : item.price + '点兑换'}</Text></View></View>)}</View>
          </> : panel === 'growth' ? <>
            {header('和' + pet?.name + '一起长大', 'bag')}
            <View className="room-growth-content"><Text className="text-base font-semibold leading-6 room-panel-title">{data.views.growth.levels[growthPage]?.name + ' · ' + data.views.growth.levels[growthPage]?.threshold + '亲密'}</Text><Text className="text-sm leading-5 room-help-text">{data.views.growth.levels[growthPage]?.description}</Text><View className="room-pages"><View onClick={() => setGrowthPage(Math.max(0, growthPage - 1))}><Text className="text-xs leading-4 room-green-text">上一阶段</Text></View><Text className="text-xs leading-4 room-help-text">{growthPage + 1 + '/' + data.views.growth.levels.length}</Text><View onClick={() => setGrowthPage(Math.min(data.views.growth.levels.length - 1, growthPage + 1))}><Text className="text-xs leading-4 room-green-text">下一阶段</Text></View></View></View>
          </> : <>
            {header(sign ? sign.date + ' · 好运签册' : '第一支好运签正在等你', 'bag')}
            {sign ? <View className="room-history-content"><Text className="text-base font-semibold leading-6 room-panel-title">{sign.title}</Text><Text className="text-sm leading-5 room-help-text">{historyDetail ? sign.suggestion : sign.blessing}</Text><View className="room-pages"><View onClick={() => { setHistoryPage(Math.max(0, historyPage - 1)); setHistoryDetail(false); }}><Text className="text-xs leading-4 room-green-text">上一签</Text></View><View onClick={() => setHistoryDetail(!historyDetail)}><Text className="text-xs leading-4 room-green-text">{historyDetail ? '看祝福' : '看建议'}</Text></View><View onClick={() => { setHistoryPage(Math.min(history.length - 1, historyPage + 1)); setHistoryDetail(false); }}><Text className="text-xs leading-4 room-green-text">下一签</Text></View></View></View> : <Text className="text-sm leading-5 room-help-text">点下方抽签，收好今天的祝福。</Text>}
          </>}
        </View>
      </>}
    </View>

    {profile ? <View className="room-footer px-4 pt-2 pb-7 shrink-0"><View className="room-main-actions">{(['fortune','feed','play','wardrobe'] as const).map((value, index) => <View key={value} className={'room-main-action room-action-' + value + ' ' + ((playing && value === 'play') || (!playing && panel === value) ? 'room-action-active' : '') + (locked && value !== 'play' ? ' room-action-disabled' : '')} onClick={() => action(value)} ariaLabel={['抽签','喂养','陪玩','换装'][index]}>{value === 'wardrobe' ? <View className="room-shirt"><View className="room-shirt-left" /><View className="room-shirt-right" /><View className="room-shirt-body" /><View className="room-shirt-neck" /></View> : picture(value === 'fortune' ? 'fortune' : value === 'feed' ? 'bowl' : 'starball')}<Text className="text-sm font-semibold leading-5 room-action-label">{['抽签','喂养','陪玩','换装'][index]}</Text></View>)}</View></View> : null}
  </RoomSurface>;
}





