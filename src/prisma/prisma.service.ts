import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { VaultService } from '../vault/vault.service';

@Injectable()
export class PrismaService implements OnModuleInit {
  private prismaClient: PrismaClient | null = null;

  constructor(private vaultService: VaultService) {}

  async onModuleInit() {
    await this.connectWithDynamicCredentials();
  }

  private async connectWithDynamicCredentials() {
    try {
      await this.vaultService.getDatabaseCredentials();
      const databaseUrl = this.vaultService.getDatabaseUrl();
      
      // Create new PrismaClient with dynamic credentials
      this.prismaClient = new PrismaClient({
        datasources: {
          db: {
            url: databaseUrl,
          },
        },
      });

      // Test connection
      await this.prismaClient.$connect();
      
      console.log('✅ Connected to PostgreSQL with dynamic credentials from Vault');
    } catch (error) {
      console.error('❌ Failed to connect to database:', error);
      throw error;
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      if (!this.prismaClient) {
        await this.connectWithDynamicCredentials();
      }
      await this.prismaClient!.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      console.error('Database connection test failed:', error);
      
      if (error.message?.includes('password') || error.message?.includes('authentication')) {
        console.log('🔄 Attempting to refresh credentials...');
        await this.connectWithDynamicCredentials();
        return await this.testConnection();
      }
      
      return false;
    }
  }

  get client() {
    if (!this.prismaClient) {
      throw new Error('Database not connected. Please call connectWithDynamicCredentials() first.');
    }
    return this.prismaClient!;
  }

  get user() {
    return this.client.user;
  }

  get queryRaw() {
    return this.client.$queryRaw;
  }

  async onModuleDestroy() {
    if (this.prismaClient) {
      await this.prismaClient.$disconnect();
    }
  }
}
