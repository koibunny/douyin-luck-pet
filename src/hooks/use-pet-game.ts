import { useCallback } from 'react';
import { useDidHide, useDidShow } from '@tarojs/taro';
import { Network } from '@/network';
import type { ActionInput, CardData, DyCardApiResponse } from '@/types/game';
import { useGameController, type GameReply } from './game-controller';

export function usePetGame() {
  const read = useCallback(async () => {
    const response = await Network.request<DyCardApiResponse>({ url: '/api/dy_card/data', method: 'GET' });
    if (!response.data?.success) throw new Error(response.data?.message || '宠物存档暂时没连上');
    const next = JSON.parse(response.data.data) as CardData;
    if (next.contractVersion !== 'luck-pet-2.0.0') throw new Error('宠物屋已更新，请重新进入');
    return next;
  }, []);
  const send = useCallback(async (input: ActionInput) => {
    const response = await Network.request<GameReply>({ url: '/api/pet/action', method: 'POST', data: input });
    return response.data;
  }, []);
  const game = useGameController(read, send);
  useDidShow(game.resume); useDidHide(game.hide);
  return game;
}
