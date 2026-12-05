import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActionInput, CardData } from '../../card-data/types';

export type GameReply = { success?: boolean; message?: string; sessionId?: string };
type Command = Omit<ActionInput, 'operationId'>;
type Session = { id: string; started: number; hits: { slot: number; elapsed: number }[]; finishing: boolean };
const operationId = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);

export function useGameController(read: () => Promise<CardData | null>, send: (input: ActionInput) => Promise<GameReply>) {
  const [data, setData] = useState<CardData | null>(null);
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), [pendingAction, setPendingAction] = useState('');
  const [mood, setMood] = useState(''), [gain, setGain] = useState('');
  const [playing, setPlaying] = useState(false), [elapsed, setElapsed] = useState(0), [hitCount, setHitCount] = useState(0), [roundHit, setRoundHit] = useState(false);
  const dataRef = useRef<CardData | null>(null), busyRef = useRef(false), mounted = useRef(true), visible = useRef(true), readSequence = useRef(0);
  const session = useRef<Session>(), playTimer = useRef<ReturnType<typeof setInterval>>(), moodTimer = useRef<ReturnType<typeof setTimeout>>();
  const sendRef = useRef(send); sendRef.current = send;

  const accept = useCallback((next: CardData) => { dataRef.current = next; if (mounted.current) { setData(next); setError(''); } }, []);
  const refresh = useCallback(async () => {
    const sequence = ++readSequence.current;
    try {
      const next = await read();
      if (!next) throw new Error('暂时没读到小伙伴，请重新同步');
      if (sequence !== readSequence.current || !mounted.current) return null;
      accept(next); return next;
    } catch (reason) {
      console.error('[pet-game] read failed', reason);
      if (mounted.current && sequence === readSequence.current) setError(reason instanceof Error ? reason.message : '存档暂时没连上');
      return null;
    }
  }, [read, accept]);
  const animate = useCallback((nextMood: string, nextGain = '', duration = 2800) => {
    if (moodTimer.current) clearTimeout(moodTimer.current);
    if (mounted.current) { setMood(nextMood); setGain(nextGain); }
    moodTimer.current = setTimeout(() => { if (mounted.current) { setMood(''); setGain(''); } }, duration);
  }, []);
  const showResult = useCallback((action: string, before: CardData | null, next: CardData) => {
    const oldPet = before?.views.home.pet, pet = next.views.home.pet;
    const affinity = pet && oldPet?.id === pet.id ? pet.affection - oldPet.affection : 0;
    const coins = (next.views.home.profile?.balance ?? 0) - (before?.views.home.profile?.balance ?? 0);
    const label = affinity > 0 ? '亲密 +' + affinity : coins > 0 ? '好运 +' + coins : '';
    animate(action === 'meal' || action === 'snack' ? 'fed' : action === 'pat' ? 'pat' : 'celebrate', label, action === 'meal' || action === 'snack' ? 4200 : 2800);
  }, [animate]);
  const request = useCallback(async (input: Command) => {
    const response = await sendRef.current({ ...input, operationId: operationId() });
    if (!response.success) throw new Error(response.message || '这次操作未完成，请重试');
    return response;
  }, []);
  const perform = useCallback(async (input: Command) => {
    if (busyRef.current || session.current) return null;
    const before = dataRef.current;
    busyRef.current = true; ++readSequence.current;
    setBusy(true); setPendingAction(input.action); setError('');
    try {
      await request(input);
      const next = await refresh();
      if (!next) return null;
      if (visible.current) showResult(input.action, before, next);
      return next;
    } catch (reason) {
      console.error('[pet-game] action failed', reason);
      if (mounted.current) setError(reason instanceof Error ? reason.message : '操作未完成，请同步后重试');
      return null;
    } finally { busyRef.current = false; if (mounted.current) { setBusy(false); setPendingAction(''); } }
  }, [request, refresh, showResult]);

  const cancel = useCallback(async () => {
    const current = session.current;
    if (!current) return;
    session.current = undefined;
    if (playTimer.current) clearInterval(playTimer.current);
    if (mounted.current) { setPlaying(false); setBusy(true); setPendingAction('play-cancel'); }
    try { await request({ action: 'play-cancel', sessionId: current.id }); if (visible.current) await refresh(); }
    catch (reason) { console.error('[pet-game] cancel failed', reason); if (mounted.current && visible.current) setError('陪玩结果未同步，请点同步存档'); }
    finally { busyRef.current = false; if (mounted.current) { setBusy(false); setPendingAction(''); } }
  }, [request, refresh]);
  const startPlay = useCallback(async () => {
    const currentData = dataRef.current;
    if (busyRef.current || session.current || !currentData) return;
    busyRef.current = true; ++readSequence.current;
    setBusy(true); setPendingAction('play-start'); setError('');
    try {
      const response = await request({ action: 'play-start' });
      if (!response.sessionId) throw new Error('陪玩还没开始，请重试');
      if (!visible.current || !mounted.current) { await request({ action: 'play-cancel', sessionId: response.sessionId }); busyRef.current = false; if (mounted.current) { setBusy(false); setPendingAction(''); } return; }
      const current: Session = { id: response.sessionId, started: Date.now(), hits: [], finishing: false };
      session.current = current; setPlaying(true); setElapsed(0); setHitCount(0); setRoundHit(false); setBusy(false); setPendingAction('');
      let previousSlot = 0;
      playTimer.current = setInterval(() => {
        if (session.current !== current || current.finishing) return;
        const time = Date.now() - current.started, slot = Math.min(4, Math.floor(time / 2000));
        if (slot !== previousSlot) { previousSlot = slot; setRoundHit(false); }
        setElapsed(time);
        if (time >= currentData.views.play.duration) {
          current.finishing = true; if (playTimer.current) clearInterval(playTimer.current);
          setBusy(true); setPendingAction('play-finish');
          void request({ action: 'play-finish', sessionId: current.id, hits: current.hits })
            .then(async () => { if (session.current !== current) return; const next = await refresh(); if (next && visible.current) showResult('play-finish', currentData, next); })
            .catch(reason => { console.error('[pet-game] finish failed', reason); if (mounted.current && visible.current) setError(reason instanceof Error ? reason.message : '陪玩结果暂未同步'); })
            .finally(() => { if (session.current !== current) return; session.current = undefined; busyRef.current = false; if (mounted.current) { setPlaying(false); setBusy(false); setPendingAction(''); } });
        }
      }, 100);
    } catch (reason) {
      console.error('[pet-game] start failed', reason); busyRef.current = false;
      if (mounted.current) { setBusy(false); setPendingAction(''); setError(reason instanceof Error ? reason.message : '陪玩还没开始'); }
    }
  }, [request, refresh, showResult]);
  const catchStar = useCallback(() => {
    const current = session.current;
    if (!current || current.finishing) return;
    const time = Date.now() - current.started, slot = Math.floor(time / 2000);
    if (slot >= 5 || current.hits.some(hit => hit.slot === slot)) return;
    current.hits.push({ slot, elapsed: time }); setHitCount(current.hits.length); setRoundHit(true); animate('play', '', 700);
  }, [animate]);
  const resume = useCallback(() => { visible.current = true; if (!busyRef.current && !session.current) void refresh(); }, [refresh]);
  const hide = useCallback(() => { visible.current = false; void cancel(); }, [cancel]);
  useEffect(() => () => {
    mounted.current = false; visible.current = false; ++readSequence.current;
    if (playTimer.current) clearInterval(playTimer.current);
    if (moodTimer.current) clearTimeout(moodTimer.current);
    const current = session.current; session.current = undefined;
    if (current) void sendRef.current({ action: 'play-cancel', sessionId: current.id, operationId: operationId() }).catch(() => undefined);
  }, []);
  return { data, dataRef, error, busy, busyRef, pendingAction, mood, gain, refresh, accept, perform, playing, elapsed, hitCount, roundHit, startPlay, cancel, catchStar, resume, hide, clearError: () => setError('') };
}


