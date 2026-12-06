import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { censorText, type CallOptions } from '@open-dy/ai_coding_sdk/openapi';
import { normalizePetName, normalizeState } from './game-engine';
import { PETS } from './catalog';
import type { GameState } from '../card-data/card-data.types';

export type NameDecision = 'pass' | 'blocked' | 'unavailable';
type RecordValue = Record<string, unknown>;
const record = (value: unknown): RecordValue | null => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as RecordValue : null;

/** Only an explicit successful envelope AND completed, negative predictions allow display. */
export function parseNameDecision(response: unknown): NameDecision {
  const outer = record(response);
  if (!outer || outer.err_no !== 0) return 'unavailable';
  const body = record(outer.data);
  const rows = Array.isArray(outer.data) ? outer.data : body?.data;
  if (body?.err_no !== undefined && body.err_no !== 0) return 'unavailable';
  if (!Array.isArray(rows) || rows.length !== 1) return 'unavailable';
  const row = record(rows[0]);
  if (!row || row.code !== 0 || !Array.isArray(row.predicts) || row.predicts.length === 0) return 'unavailable';
  if (row.predicts.some(value => record(value)?.hit === true)) return 'blocked';
  return row.predicts.every(value => record(value)?.hit === false) ? 'pass' : 'unavailable';
}

async function bounded<T>(task: Promise<T>, milliseconds: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([task, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('NAME_CHECK_TIMEOUT')), milliseconds); })]);
  } finally { if (timer) clearTimeout(timer); }
}

@Injectable()
export class NameSafetyService {
  private readonly decisions = new Map<string, { decision: NameDecision; expires: number }>();
  private appCredential?: { appId: string; token: string; expires: number };
  private credentialRequest?: Promise<string>;

  private async developmentCredential(): Promise<string> {
    const appId = process.env.APP_ID ?? '', secret = process.env.APP_ID_SECRET;
    if (!appId || !secret) throw new Error('NAME_CHECK_CREDENTIAL_UNAVAILABLE');
    if (this.appCredential?.appId === appId && this.appCredential.expires > Date.now()) return this.appCredential.token;
    if (this.credentialRequest) return this.credentialRequest;
    this.credentialRequest = (async () => {
      const response = await fetch('https://open.douyin.com/oauth/client_token/', {
        method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_key: appId, client_secret: secret, grant_type: 'client_credential' }),
        signal: AbortSignal.timeout(3500),
      });
      const body = record(await response.json()), data = record(body?.data);
      const token = data?.access_token;
      if (!response.ok || data?.error_code !== 0 || typeof token !== 'string' || !token.startsWith('clt.')) throw new Error('NAME_CHECK_CREDENTIAL_UNAVAILABLE');
      const duration = typeof data.expires_in === 'number' ? data.expires_in : 7200;
      this.appCredential = { appId, token, expires: Date.now() + Math.max(0, duration - 300) * 1000 };
      return token;
    })();
    try { return await this.credentialRequest; } finally { this.credentialRequest = undefined; }
  }

  private async call(name: string, options: CallOptions): Promise<unknown> {
    const dev = process.env.APP_ENV?.trim().toUpperCase() === 'DEV';
    const current = { ...options };
    if (dev && !current.delegateToken) current.delegateToken = await this.developmentCredential();
    try {
      return await censorText({ app_id: process.env.APP_ID ?? '', content: [name] }, current);
    } catch (error) {
      const code = record(error)?.err_no;
      // DEV gateway tokens can be sandbox JWTs. Retry only the documented application-token flow.
      if (!dev || (code !== 28001007 && code !== 28001008 && code !== 28001003)) throw error;
      this.appCredential = undefined;
      return censorText({ app_id: process.env.APP_ID ?? '', content: [name] }, { ...options, delegateToken: await this.developmentCredential() });
    }
  }

  private async check(owner: string, name: string, options: CallOptions, allowCached: boolean): Promise<NameDecision> {
    const key = createHash('sha256').update(`${process.env.APP_ID ?? ''}:${owner}:${name}`).digest('hex');
    const cached = this.decisions.get(key);
    if (allowCached && cached && cached.expires > Date.now()) return cached.decision;
    let decision: NameDecision = 'unavailable';
    try {
      const result = await bounded(this.call(name, options), 6000);
      decision = parseNameDecision(result);
      const outer = record(result);
      console.log('[pet-name-safety]', { decision, code: outer?.err_no, logid: outer?.log_id ?? options.logid });
    } catch { console.error('[pet-name-safety]', { decision: 'unavailable', logid: options.logid }); }
    if (decision !== 'unavailable') {
      if (this.decisions.size >= 500) {
        const oldest = this.decisions.keys().next().value;
        if (oldest !== undefined) this.decisions.delete(oldest);
      }
      this.decisions.set(key, { decision, expires: Date.now() + 60000 });
    } else this.decisions.delete(key);
    return decision;
  }

  async approve(owner: string, input: unknown, options: CallOptions): Promise<string> {
    const name = normalizePetName(input);
    const decision = await this.check(owner, name, options, false);
    if (decision === 'blocked') throw new BadRequestException('文字存在风险，请重新输入宠物名字');
    if (decision !== 'pass') throw new ServiceUnavailableException('名字安全检测暂时不可用，尚未保存，请稍后重试');
    return name;
  }

  async display(owner: string, source: GameState | null, options: CallOptions): Promise<{ state: GameState | null; notice?: string }> {
    if (!source) return { state: null };
    const state = normalizeState(source, Date.now());
    let blocked = false, unavailable = false;
    await Promise.all(Object.values(state.pets).map(async pet => {
      if (!pet) return;
      const fallback = PETS.find(value => value.id === pet.id)?.name ?? '小伙伴';
      if (pet.name === fallback) return;
      let decision: NameDecision = 'blocked';
      try {
        const name = normalizePetName(pet.name);
        decision = await this.check(owner, name, options, true);
        if (decision === 'pass') pet.name = name;
      } catch { /* Invalid legacy format is withheld too. */ }
      if (decision !== 'pass') {
        pet.name = fallback; pet.named = false;
        if (decision === 'blocked') blocked = true; else unavailable = true;
      }
    }));
    return { state, ...(blocked ? { notice: '部分名字存在风险，暂用默认称呼，请重新命名。' } : unavailable ? { notice: '名字安全检测暂不可用，先用默认称呼，稍后可重试。' } : {}) };
  }
}
