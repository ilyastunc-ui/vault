import { Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { VaultModule } from '../vault/vault.module';

@Module({
  imports: [VaultModule],
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
