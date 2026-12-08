import { Module } from '@nestjs/common';
import { IpcService } from './ipc.service';
import { IpcController } from './ipc.controller';

@Module({
  controllers: [IpcController],
  providers: [IpcService],
})
export class IpcModule {}
