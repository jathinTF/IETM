import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { PublicationStatus, SecurityClass } from '@prisma/client';

export class CreatePublicationDto {
  @IsString() code: string;
  @IsString() title: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() modelIdent?: string;
  @IsOptional() @IsString() issueNumber?: string;
  @IsOptional() @IsString() language?: string;
  @IsOptional() @IsString() applicability?: string;
  @IsOptional() @IsEnum(SecurityClass) security?: SecurityClass;
  @IsOptional() @IsEnum(PublicationStatus) status?: PublicationStatus;
}

export class UpdatePublicationDto {
  @ApiPropertyOptional() @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() modelIdent?: string;
  @IsOptional() @IsString() issueNumber?: string;
  @IsOptional() @IsString() language?: string;
  @IsOptional() @IsString() applicability?: string;
  @IsOptional() @IsEnum(SecurityClass) security?: SecurityClass;
  @IsOptional() @IsEnum(PublicationStatus) status?: PublicationStatus;
}
