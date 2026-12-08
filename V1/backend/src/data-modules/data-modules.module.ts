import { Module } from '@nestjs/common';
import { DataModulesService } from './data-modules.service';
import { DataModulesController } from './data-modules.controller';

@Module({
  controllers: [DataModulesController],
  providers: [DataModulesService],
})
export class DataModulesModule {}
