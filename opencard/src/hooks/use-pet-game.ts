import { useCallback, useRef } from 'react';
import { useLoad, useCardTaro, useDidShow, useDidHide } from '@tarojs/taro';
import { Network } from '@/network';
import { extractOpenCardLoadData, resolveCardData, fetchCardData, type OpenCardLoadData, type ActionInput } from '@/services/card-data';
import { useGameController, type GameReply } from './game-controller';

export function usePetGame() {
  const taro = useRef<openCardTaro>(), loadData = useRef<OpenCardLoadData>(), booted = useRef(false);
  const read = useCallback(async () => { if (!taro.current) throw new Error('兴趣卡正在准备'); return fetchCardData(taro.current); }, []);
  const send = useCallback(async (input: ActionInput) => {
    if (!taro.current) throw new Error('兴趣卡正在准备');
    const response = await Network.request<GameReply>(taro.current, { url: '/api/pet/action', method: 'POST', data: input });
    return response.data;
  }, []);
  const game = useGameController(read, send);
  const bootstrap = () => {
    if (booted.current || !taro.current) return;
    booted.current = true;
    void resolveCardData(taro.current, loadData.current).then(next => { if (next) game.accept(next); else void game.refresh(); }).catch(() => void game.refresh());
  };
  useLoad((...args: unknown[]) => { loadData.current = extractOpenCardLoadData(args[0] as Record<string, unknown> | undefined, args[1] as OpenCardLoadData | undefined); bootstrap(); });
  useCardTaro(instance => { taro.current = instance; bootstrap(); });
  useDidShow(() => { if (game.dataRef.current) game.resume(); else bootstrap(); });
  useDidHide(game.hide);
  return game;
}
