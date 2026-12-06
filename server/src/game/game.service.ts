import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { ActionInput, GameAction } from '../card-data/card-data.types';
import { GameRepository } from './game.repository';
import { buildGameViews } from './game-views';
import type { CallOptions } from '@open-dy/ai_coding_sdk/openapi';
import { NameSafetyService } from './name-safety.service';

const ACTIONS: GameAction[] = ['adopt','switch','rename','draw','meal','snack','pat','buy','equip','play-start','play-finish','play-cancel'];
@Injectable()
export class GameService {
  constructor(private readonly repository: GameRepository, private readonly safety: NameSafetyService) {}
  private owner(openId?: string) {
    if (!openId || openId.length > 256) throw new UnauthorizedException('请登录抖音后重新进入兴趣卡');
    return createHash('sha256').update((process.env.APP_ID ?? '') + ':' + openId).digest('hex');
  }
  async read(openId?: string, options: CallOptions = {}) {
    const owner = this.owner(openId);
    const safe = await this.safety.display(owner, await this.repository.read(owner), options);
    return buildGameViews(safe.state, Date.now(), safe.notice);
  }
  async action(openId: string | undefined, input: ActionInput, options: CallOptions = {}) {
    const owner = this.owner(openId);
    if (!input || !ACTIONS.includes(input.action) || typeof input.operationId !== 'string' || !/^[a-z0-9-]{1,80}$/i.test(input.operationId)) throw new BadRequestException('操作参数不完整，请重试');
    if (input.hits !== undefined && (!Array.isArray(input.hits) || input.hits.length > 5 || input.hits.some(x => !x || typeof x.slot !== 'number' || typeof x.elapsed !== 'number'))) throw new BadRequestException('陪玩记录格式不正确');
    const naming = input.action === 'rename' || ((input.action === 'adopt' || input.action === 'switch') && input.name !== undefined);
    const approvedName = naming ? await this.safety.approve(owner, input.name, options) : undefined;
    return this.repository.apply(owner, approvedName === undefined ? input : { ...input, name: approvedName }, approvedName);
  }
}
