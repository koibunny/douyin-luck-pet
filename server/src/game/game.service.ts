import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { ActionInput, GameAction } from '../card-data/card-data.types';
import { GameRepository } from './game.repository';
import { buildGameViews } from './game-views';

const ACTIONS: GameAction[] = ['adopt','switch','rename','draw','meal','snack','pat','buy','equip','play-start','play-finish','play-cancel'];
@Injectable()
export class GameService {
  constructor(private readonly repository: GameRepository) {}
  private owner(openId?: string) {
    if (!openId || openId.length > 256) throw new UnauthorizedException('请登录抖音后重新进入兴趣卡');
    return createHash('sha256').update((process.env.APP_ID ?? '') + ':' + openId).digest('hex');
  }
  async read(openId?: string) { const owner = this.owner(openId); return buildGameViews(await this.repository.read(owner), Date.now()); }
  async action(openId: string | undefined, input: ActionInput) {
    const owner = this.owner(openId);
    if (!input || !ACTIONS.includes(input.action) || typeof input.operationId !== 'string' || !/^[a-z0-9-]{1,80}$/i.test(input.operationId)) throw new BadRequestException('操作参数不完整，请重试');
    if (input.hits !== undefined && (!Array.isArray(input.hits) || input.hits.length > 5 || input.hits.some(x => !x || typeof x.slot !== 'number' || typeof x.elapsed !== 'number'))) throw new BadRequestException('陪玩记录格式不正确');
    return this.repository.apply(owner, input);
  }
}
