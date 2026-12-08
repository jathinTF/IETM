import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { Role } from '@prisma/client';

export class LoginDto {
  @ApiProperty({ example: 'admin@ietm.local' })
  @IsString()
  identifier: string; // email or username

  @ApiProperty({ example: 'admin123' })
  @IsString()
  password: string;
}

export class RegisterDto {
  @ApiProperty({ example: 'jane@ietm.local' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'jane' })
  @IsString()
  @MinLength(3)
  username: string;

  @ApiProperty({ example: 'Jane Author' })
  @IsString()
  fullName: string;

  @ApiProperty({ example: 'secret123' })
  @IsString()
  @MinLength(6)
  password: string;

  @ApiProperty({ enum: Role, required: false, default: Role.VIEWER })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;
}
