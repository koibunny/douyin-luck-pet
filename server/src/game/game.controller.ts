import { Body, Controller, Headers, HttpCode, Post } from '@nestjs/common';
import type { ActionInput } from '../card-data/card-data.types';
import { GameService } from './game.service';
@Controller('api/pet')
export class GameController {
  constructor(private readonly game: GameService) {}
  @Post('action')
  @HttpCode(200)
  action(@Headers('x-tt-openid') openId: string | undefined, @Headers('openid') sdkOpenId: string | undefined, @Headers('x-dy-delegatetoken') delegateToken: string | undefined, @Headers('x-tt-logid') logid: string | undefined, @Body() input: ActionInput) { return this.game.action(openId || sdkOpenId, input, { delegateToken, logid }); }
}
