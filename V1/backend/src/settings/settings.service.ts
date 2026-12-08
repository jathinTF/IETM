import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AppSettings, DEFAULT_SETTINGS, mergeSettings } from './settings.defaults';
import { UpdateSettingsDto } from './dto/update-settings.dto';

const CONFIG_ID = 'default';

@Injectable()
export class SettingsService {
  constructor(private prisma: PrismaService) {}

  async get(): Promise<AppSettings> {
    try {
      const row = await this.prisma.appConfig.findUnique({ where: { id: CONFIG_ID } });
      if (!row) return DEFAULT_SETTINGS;
      return mergeSettings(DEFAULT_SETTINGS, row.data as Partial<AppSettings>);
    } catch (error) {
      if (this.missingTable(error)) return DEFAULT_SETTINGS;
      throw error;
    }
  }

  async update(patch: UpdateSettingsDto): Promise<AppSettings> {
    const next = mergeSettings(await this.get(), patch);
    try {
      await this.prisma.appConfig.upsert({
        where: { id: CONFIG_ID },
        create: { id: CONFIG_ID, data: next as unknown as Prisma.InputJsonValue },
        update: { data: next as unknown as Prisma.InputJsonValue },
      });
    } catch (error) {
      if (this.missingTable(error)) {
        throw new BadRequestException(
          'Settings storage is not ready. Apply the latest database migration, then try again.',
        );
      }
      throw error;
    }
    return next;
  }

  private missingTable(error: unknown) {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2021';
  }
}
