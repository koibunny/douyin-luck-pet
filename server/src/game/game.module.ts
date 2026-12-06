import { Module } from '@nestjs/common';
import { GameController } from './game.controller';
import { GameService } from './game.service';
import { GameRepository } from './game.repository';
import { NameSafetyService } from './name-safety.service';
@Module({ controllers: [GameController], providers: [GameService,GameRepository,NameSafetyService], exports: [GameService] })
export class GameModule {}
