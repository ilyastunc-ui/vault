import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(private prisma: PrismaService) {}

  async create(createUserDto: CreateUserDto) {
    try {
      const user = await this.prisma.user.create({
        data: createUserDto,
      });
      
      this.logger.log(`Created user: ${user.email}`);
      return user;
    } catch (error) {
      if (error.code === 'P2002') {
        throw new Error('User with this email already exists');
      }
      
      this.logger.error('Failed to create user', error);
      throw error;
    }
  }

  async findAll() {
    try {
      const users = await this.prisma.user.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      
      this.logger.log(`Retrieved ${users.length} users`);
      return users;
    } catch (error) {
      this.logger.error('Failed to retrieve users', error);
      throw error;
    }
  }

  async findOne(id: number) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      if (!user) {
        throw new Error('User not found');
      }

      this.logger.log(`Retrieved user: ${user.email}`);
      return user;
    } catch (error) {
      this.logger.error(`Failed to retrieve user with id: ${id}`, error);
      throw error;
    }
  }

  async update(id: number, updateUserDto: Partial<CreateUserDto>) {
    try {
      const user = await this.prisma.user.update({
        where: { id },
        data: updateUserDto,
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      this.logger.log(`Updated user: ${user.email}`);
      return user;
    } catch (error) {
      if (error.code === 'P2025') {
        throw new Error('User not found');
      }
      
      this.logger.error(`Failed to update user with id: ${id}`, error);
      throw error;
    }
  }

  async remove(id: number) {
    try {
      const user = await this.prisma.user.delete({
        where: { id },
        select: {
          id: true,
          name: true,
          email: true,
        },
      });

      this.logger.log(`Deleted user: ${user.email}`);
      return user;
    } catch (error) {
      if (error.code === 'P2025') {
        throw new Error('User not found');
      }
      
      this.logger.error(`Failed to delete user with id: ${id}`, error);
      throw error;
    }
  }

  async testDatabaseConnection(): Promise<{ status: string; timestamp: string }> {
    try {
      const isConnected = await this.prisma.testConnection();
      
      return {
        status: isConnected ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error('Database connection test failed', error);
      return {
        status: 'error',
        timestamp: new Date().toISOString(),
      };
    }
  }
}
