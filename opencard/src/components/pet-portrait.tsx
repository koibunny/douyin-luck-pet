import { Image, View, Text } from '@tarojs/components';
import { useState } from 'react';
import type { PetDefinition, PetState } from '../../card-data/types';
import './pet-portrait.css';
export function PetPortrait({ pet, outfit, mood = '', warm = '', onPat }: { pet: PetDefinition; outfit?: Pick<PetState, 'head' | 'neck'>; mood?: string; warm?: string; onPat?: () => void }) {
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  const pose = mood === 'fed' ? pet.reactions?.fed : mood === 'play' || mood === 'celebrate' ? pet.reactions?.play : undefined;
  const warmPose = pose || (warm === 'fed' ? pet.reactions?.fed : warm === 'play' ? pet.reactions?.play : undefined);
  return <View className={`portrait portrait-${pet.id} ${mood ? `portrait-${mood}` : ''}`} onClick={onPat} ariaLabel={`摸摸${pet.name}`}>
    <Image className="portrait-image" style={{ opacity: pose && loaded[pose] ? 0 : 1 }} src={pet.image} mode="aspectFit" />
    {warmPose ? <Image className="portrait-reaction-image" style={{ opacity: pose === warmPose && loaded[warmPose] ? 1 : 0 }} src={warmPose} mode="aspectFit" onLoad={() => setLoaded(previous => ({ ...previous, [warmPose]: true }))} /> : null}
    {outfit?.head === 'sunhat' ? <View className="pet-hat"><View className="pet-hat-top" /><View className="pet-hat-brim" /></View> : null}
    {outfit?.head === 'starcrown' ? <View className="pet-crown"><Text className="pet-crown-star text-xl leading-6">★</Text><Text className="pet-crown-star crown-high text-xl leading-6">★</Text><Text className="pet-crown-star text-xl leading-6">★</Text></View> : null}
    {outfit?.neck === 'redbow' ? <View className="pet-bow"><View className="pet-bow-left" /><View className="pet-bow-right" /><View className="pet-bow-knot" /></View> : null}
    {outfit?.neck === 'greenscarf' ? <View className="pet-scarf"><View className="pet-scarf-tail" /></View> : null}
    {mood === 'fed' ? <View className="pet-heart"><Text className="pet-heart-text text-3xl leading-8">♥</Text></View> : null}
  </View>;
}


