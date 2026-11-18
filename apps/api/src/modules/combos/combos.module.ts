import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CombosController } from './combos.controller';
import { CombosService } from './combos.service';
import { ComboItem } from './entities/combo-item.entity';
import { Combo } from './entities/combo.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Combo, ComboItem])],
  controllers: [CombosController],
  providers: [CombosService],
  exports: [CombosService, TypeOrmModule],
})
export class CombosModule {}
