import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { RolesGuard } from './auth/roles.guard';
import { UsersModule } from './users/users.module';
import { PublicationsModule } from './publications/publications.module';
import { DataModulesModule } from './data-modules/data-modules.module';
import { SearchModule } from './search/search.module';
import { MediaModule } from './media/media.module';
import { IpcModule } from './ipc/ipc.module';
import { FaultsModule } from './faults/faults.module';
import { CollaborationModule } from './collaboration/collaboration.module';
import { GlossaryModule } from './glossary/glossary.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { SettingsModule } from './settings/settings.module';
import { AuditModule } from './audit/audit.module';
import { ApprovalsModule } from './approvals/approvals.module';
import { AuditInterceptor } from './audit/audit.interceptor';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuditModule,
    AuthModule,
    UsersModule,
    PublicationsModule,
    DataModulesModule,
    SearchModule,
    MediaModule,
    IpcModule,
    FaultsModule,
    CollaborationModule,
    GlossaryModule,
    DashboardModule,
    SettingsModule,
    ApprovalsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
  ],
})
export class AppModule {}
