import { Injectable, Logger } from '@nestjs/common';
import * as vault from 'node-vault';
import { ConfigService } from '@nestjs/config';

export interface DatabaseCredentials {
  username: string;
  password: string;
  lease_id: string;
  lease_duration: number;
  renewable: boolean;
}

@Injectable()
export class VaultService {
  private readonly logger = new Logger(VaultService.name);
  private vaultClient: any;
  private currentCredentials: DatabaseCredentials | null = null;
  private refreshTimer: NodeJS.Timeout | null = null;

  constructor(private configService: ConfigService) {
    this.initializeVault();
  }

  private initializeVault() {
    this.vaultClient = vault({
      apiVersion: 'v1',
      endpoint: this.configService.get<string>('VAULT_ADDR') || 'http://vault-server:8200',
    });
  }

  async authenticate(): Promise<string> {
    try {
      const roleId = this.configService.get<string>('VAULT_ROLE_ID');
      const secretId = this.configService.get<string>('VAULT_SECRET_ID');

      if (!roleId || !secretId) {
        throw new Error('VAULT_ROLE_ID and VAULT_SECRET_ID must be set');
      }

      const response = await this.vaultClient.write('auth/approle/login', {
        role_id: roleId,
        secret_id: secretId,
      });

      const token = response.auth.client_token;
      this.vaultClient.token = token;
      
      this.logger.log('Successfully authenticated with Vault using AppRole');
      return token;
    } catch (error) {
      this.logger.error('Failed to authenticate with Vault', error);
      throw error;
    }
  }

  async getDatabaseCredentials(): Promise<DatabaseCredentials> {
    try {
      if (!this.vaultClient.token) {
        await this.authenticate();
      }

      const response = await this.vaultClient.read('database/creds/dynamic-db-role');
      
      const credentials: DatabaseCredentials = {
        username: response.data.username,
        password: response.data.password,
        lease_id: response.lease_id,
        lease_duration: response.lease_duration,
        renewable: response.renewable,
      };

      this.currentCredentials = credentials;
      this.scheduleCredentialRefresh(credentials.lease_duration);
      
      this.logger.log(`Successfully retrieved database credentials for user: ${credentials.username}`);
      return credentials;
    } catch (error) {
      this.logger.error('Failed to get database credentials from Vault', error);
      throw error;
    }
  }

  private scheduleCredentialRefresh(leaseDuration: number) {
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
    }

    const refreshTime = (leaseDuration - 10) * 1000;
    
    this.refreshTimer = setTimeout(async () => {
      this.logger.log('Refreshing database credentials...');
      try {
        await this.getDatabaseCredentials();
      } catch (error) {
        this.logger.error('Failed to refresh credentials, will retry on next request', error);
      }
    }, refreshTime);
  }

  async renewLease(leaseId: string): Promise<void> {
    try {
      await this.vaultClient.write(`sys/renew/${leaseId}`, {
        increment: 60,
      });
      this.logger.log(`Successfully renewed lease: ${leaseId}`);
    } catch (error) {
      this.logger.error(`Failed to renew lease: ${leaseId}`, error);
      throw error;
    }
  }

  async revokeLease(leaseId: string): Promise<void> {
    try {
      await this.vaultClient.write(`sys/revoke/${leaseId}`);
      this.logger.log(`Successfully revoked lease: ${leaseId}`);
    } catch (error) {
      this.logger.error(`Failed to revoke lease: ${leaseId}`, error);
      throw error;
    }
  }

  getDatabaseUrl(): string {
    if (!this.currentCredentials) {
      throw new Error('No database credentials available. Call getDatabaseCredentials() first.');
    }

    return `postgresql://${this.currentCredentials.username}:${this.currentCredentials.password}@localhost:5434/vault_demo`;
  }

  async onModuleDestroy() {
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
    }
    
    if (this.currentCredentials) {
      try {
        await this.revokeLease(this.currentCredentials.lease_id);
      } catch (error) {
        this.logger.error('Failed to revoke credentials on shutdown', error);
      }
    }
  }
}
