import { HttpException, Injectable } from '@nestjs/common';
import { GameService } from '../game/game.service';

@Injectable()
export class CardDataService {
  constructor(private readonly game: GameService) {}
  async buildDyCardResponse(openId?: string, delegateToken?: string, logid?: string): Promise<{ success: boolean; data: string; message?: string }> {
    try {
      const payload = await this.game.read(openId, { delegateToken, logid });
      return { success: true, data: JSON.stringify(payload) };
    } catch (error: unknown) {
      if (error instanceof HttpException) throw error;
      console.error('[pet-card-data] read failed', { message: error instanceof Error ? error.message : 'unknown' });
      return { success: false, data: '', message: '宠物存档暂时没连上，请稍后重试' };
    }
  }
}

