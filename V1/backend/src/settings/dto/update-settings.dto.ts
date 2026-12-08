import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsHexColor,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

class BrandingDto {
  @IsOptional() @IsString() @MaxLength(160) org?: string;
  @IsOptional() @IsString() @MaxLength(40) orgShort?: string;
  @IsOptional() @IsString() @MaxLength(80) product?: string;
  @IsOptional() @IsString() @MaxLength(240) tagline?: string;
  @IsOptional() @IsString() @MaxLength(240) footerCredit?: string;
  @IsOptional() @IsHexColor() primaryColor?: string;
  @IsOptional() @IsBoolean() showDemoLogins?: boolean;
}

class FeaturesDto {
  @IsOptional() @IsBoolean() search?: boolean;
  @IsOptional() @IsBoolean() parts?: boolean;
  @IsOptional() @IsBoolean() media?: boolean;
  @IsOptional() @IsBoolean() bookmarks?: boolean;
  @IsOptional() @IsBoolean() annotations?: boolean;
  @IsOptional() @IsBoolean() glossary?: boolean;
  @IsOptional() @IsBoolean() commandPalette?: boolean;
  @IsOptional() @IsBoolean() print?: boolean;
}

class AuthoringDto {
  @IsOptional() @IsString() @MaxLength(40) dmcPrefix?: string;
  @IsOptional() @IsBoolean() autoDmc?: boolean;
  @IsOptional() @IsBoolean() seedTemplate?: boolean;
  @IsOptional()
  @IsIn(['UNCLASSIFIED', 'RESTRICTED', 'CONFIDENTIAL', 'SECRET'])
  defaultSecurity?: string;
  @IsOptional() @IsBoolean() showModuleCodes?: boolean;
  @IsOptional() @IsIn(['serif', 'sans']) contentFont?: 'serif' | 'sans';
}

export class UpdateSettingsDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => BrandingDto)
  branding?: BrandingDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => FeaturesDto)
  features?: FeaturesDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => AuthoringDto)
  authoring?: AuthoringDto;
}
