import { IsArray, IsEnum, IsInt, IsOptional, IsString } from 'class-validator';
import { DataModuleStatus, DataModuleType, SecurityClass } from '@prisma/client';

export class CreateDataModuleDto {
  @IsString() dmc: string;
  @IsString() title: string;
  @IsString() publicationId: string;
  @IsOptional() @IsEnum(DataModuleType) type?: DataModuleType;
  @IsOptional() @IsEnum(DataModuleStatus) status?: DataModuleStatus;
  @IsOptional() @IsEnum(SecurityClass) security?: SecurityClass;
  @IsOptional() @IsString() applicability?: string;
  @IsOptional() @IsString() parentId?: string;
  @IsOptional() @IsInt() orderIndex?: number;
  @IsOptional() content?: any;
}

export class UpdateDataModuleDto {
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsEnum(DataModuleType) type?: DataModuleType;
  @IsOptional() @IsEnum(DataModuleStatus) status?: DataModuleStatus;
  @IsOptional() @IsEnum(SecurityClass) security?: SecurityClass;
  @IsOptional() @IsString() applicability?: string;
  @IsOptional() @IsString() parentId?: string;
  @IsOptional() @IsInt() orderIndex?: number;
  @IsOptional() content?: any;
  @IsOptional() @IsString() changeReason?: string;
}

export class ReorderDto {
  @IsArray() items: { id: string; parentId?: string | null; orderIndex: number }[];
}
