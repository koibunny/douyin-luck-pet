import { All, Controller, Headers, HttpCode, Req } from '@nestjs/common';
import { CardDataService } from './card-data.service';

/**
 * 平台 Feed 卡 / OpenCard 唯一渲染读接口。
 * 返回体 data 为 JSON.stringify(CardData)，须符合 opencard/card-data/types.ts。
 */
@Controller('api')
export class CardDataController {
  constructor(private readonly cardDataService: CardDataService) {}

  @All('dy_card/data')
  @HttpCode(200)
  getDyCardData(
    @Headers('x-tt-openid') openId?: string,
    @Headers('x-dy-delegatetoken') delegateToken?: string,
    @Headers('openid') sdkOpenId?: string,
    @Headers('x-tt-logid') logid?: string,
    @Req() request?: { raw: { socket: { remoteAddress?: string } }; headers: Record<string, unknown> },
  ): Promise<{ success: boolean; data: string; message?: string }> {
    // CLI 的本机预取不经过登录网关。仅开发环境的回环读请求使用平台注入的
    // 真实预览账号；线上及所有写操作仍必须携带 SDK / 网关身份。
    const remote = request?.raw.socket.remoteAddress;
    const loopback = remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1';
    const localPreview = process.env.APP_ENV?.trim().toUpperCase() === 'DEV'
      && loopback
      && !request?.headers['x-forwarded-for'] && !request?.headers.origin;
    const previewOpenId = localPreview ? process.env.DOUYIN_OPENID : undefined;
    if (!openId && !sdkOpenId) console.log('[pet-preview-identity]', { environment: process.env.APP_ENV, loopback, forwarded: Boolean(request?.headers['x-forwarded-for']), origin: Boolean(request?.headers.origin), configured: Boolean(process.env.DOUYIN_OPENID) });
    return this.cardDataService.buildDyCardResponse(openId || sdkOpenId || previewOpenId, delegateToken, logid);
  }
}
