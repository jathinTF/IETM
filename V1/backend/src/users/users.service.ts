import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';

const publicUser = {
  id: true,
  email: true,
  username: true,
  fullName: true,
  role: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export interface UpdateUserInput {
  fullName?: string;
  email?: string;
  username?: string;
  role?: Role;
  isActive?: boolean;
  password?: string;
}

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.user.findMany({
      select: publicUser,
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(input: {
    email: string;
    username: string;
    fullName: string;
    password: string;
    role?: Role;
  }) {
    await this.ensureUnique(input.email, input.username);
    const passwordHash = await bcrypt.hash(input.password, 10);
    return this.prisma.user.create({
      data: {
        email: input.email.trim(),
        username: input.username.trim(),
        fullName: input.fullName.trim(),
        passwordHash,
        role: input.role ?? Role.VIEWER,
      },
      select: publicUser,
    });
  }

  async update(id: string, input: UpdateUserInput, actorId: string) {
    if (actorId === id && input.isActive === false) {
      throw new BadRequestException('You cannot disable your own account');
    }
    await this.keepAnActiveAdmin(id, input);
    if (input.email || input.username) {
      await this.ensureUnique(input.email, input.username, id);
    }

    const data: Prisma.UserUpdateInput = {};
    if (input.fullName !== undefined) data.fullName = input.fullName.trim();
    if (input.email !== undefined) data.email = input.email.trim();
    if (input.username !== undefined) data.username = input.username.trim();
    if (input.role !== undefined) data.role = input.role;
    if (input.isActive !== undefined) data.isActive = input.isActive;
    if (input.password) data.passwordHash = await bcrypt.hash(input.password, 10);

    try {
      return await this.prisma.user.update({ where: { id }, data, select: publicUser });
    } catch (error) {
      this.rethrowKnown(error);
    }
  }

  async remove(id: string, actorId: string) {
    if (actorId === id) {
      throw new BadRequestException('You cannot remove your own account');
    }
    await this.keepAnActiveAdmin(id, { isActive: false });
    try {
      await this.prisma.user.delete({ where: { id } });
    } catch (error) {
      this.rethrowKnown(error, 'This account is still in use. Disable it instead of removing it.');
    }
    return { id };
  }

  private async ensureUnique(email?: string, username?: string, exceptId?: string) {
    const or = [
      email ? { email: email.trim() } : undefined,
      username ? { username: username.trim() } : undefined,
    ].filter(Boolean) as Prisma.UserWhereInput[];
    if (!or.length) return;
    const existing = await this.prisma.user.findFirst({
      where: { OR: or, ...(exceptId ? { NOT: { id: exceptId } } : {}) },
      select: { id: true },
    });
    if (existing) throw new ConflictException('Email or username already in use');
  }

  private async keepAnActiveAdmin(id: string, next: { role?: Role; isActive?: boolean }) {
    const current = await this.prisma.user.findUnique({ where: { id }, select: { role: true, isActive: true } });
    if (!current) throw new NotFoundException('User not found');
    const staysAdmin = (next.role ?? current.role) === Role.ADMIN && (next.isActive ?? current.isActive);
    if (current.role === Role.ADMIN && current.isActive && !staysAdmin) {
      const others = await this.prisma.user.count({
        where: { role: Role.ADMIN, isActive: true, NOT: { id } },
      });
      if (others === 0) {
        throw new BadRequestException('The last active administrator cannot be removed, disabled, or demoted');
      }
    }
  }

  private rethrowKnown(error: unknown, inUseMessage?: string): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') throw new ConflictException('Email or username already in use');
      if (error.code === 'P2025') throw new NotFoundException('User not found');
      if (error.code === 'P2003' && inUseMessage) throw new BadRequestException(inUseMessage);
    }
    throw error;
  }
}
