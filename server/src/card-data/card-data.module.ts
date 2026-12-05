import { Module } from '@nestjs/common';
import { CardDataController } from './card-data.controller';
import { CardDataService } from './card-data.service';
import { GameModule } from '../game/game.module';

@Module({
  imports: [GameModule],
  controllers: [CardDataController],
  providers: [CardDataService],
  exports: [CardDataService],
})
export class CardDataModule {}
