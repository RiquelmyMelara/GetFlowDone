import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { VaultService } from '../vault/vault.service';
import { SaveIntegrationsDto } from './dto/save-integrations.dto';

/**
 * The credential fields that are encrypted at rest. `ghlLocationId` is
 * deliberately absent — it is an account identifier, not a secret, so it is
 * stored and displayed in the clear.
 */
export const SECRET_FIELDS = [
  'stripeApiKey',
  'stripeWebhookSecret',
  'pandadocApiKey',
  'ghlApiKey',
  'slackWebhookUrl',
] as const;

export type SecretField = (typeof SECRET_FIELDS)[number];

/** Decrypted credentials, as handed to the agent's tools. */
export interface UserKeys {
  stripeApiKey: string | null;
  stripeWebhookSecret: string | null;
  pandadocApiKey: string | null;
  ghlApiKey: string | null;
  ghlLocationId: string | null;
  slackWebhookUrl: string | null;
}

@Injectable()
export class IntegrationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vault: VaultService,
  ) {}

  /** Masked view for the dashboard. Never returns plaintext secrets. */
  async getMasked(userId: string): Promise<Record<string, string>> {
    const keys = await this.getKeys(userId);

    const masked: Record<string, string> = {};
    for (const field of SECRET_FIELDS) {
      masked[field] = VaultService.mask(keys[field]);
    }
    masked.ghlLocationId = keys.ghlLocationId ?? '';

    return masked;
  }

  /** Decrypts every stored credential for this user. */
  async getKeys(userId: string): Promise<UserKeys> {
    const row = await this.prisma.integration.findUnique({ where: { userId } });

    return {
      stripeApiKey: this.vault.tryDecrypt(row?.stripeApiKey),
      stripeWebhookSecret: this.vault.tryDecrypt(row?.stripeWebhookSecret),
      pandadocApiKey: this.vault.tryDecrypt(row?.pandadocApiKey),
      ghlApiKey: this.vault.tryDecrypt(row?.ghlApiKey),
      slackWebhookUrl: this.vault.tryDecrypt(row?.slackWebhookUrl),
      ghlLocationId: row?.ghlLocationId ?? null,
    };
  }

  /**
   * Merges the submitted fields into the stored set. Fields the caller omits
   * keep their existing value — the dashboard sends only what the user edited,
   * so a partial save must not wipe the rest.
   */
  async save(userId: string, dto: SaveIntegrationsDto): Promise<void> {
    const data: Prisma.IntegrationUncheckedUpdateInput = {};

    for (const field of SECRET_FIELDS) {
      const value = dto[field];
      if (value !== undefined) {
        data[field] = value === '' ? null : this.vault.encrypt(value);
      }
    }

    if (dto.ghlLocationId !== undefined) {
      data.ghlLocationId = dto.ghlLocationId === '' ? null : dto.ghlLocationId;
    }

    await this.prisma.integration.upsert({
      where: { userId },
      create: { ...data, userId } as Prisma.IntegrationUncheckedCreateInput,
      update: data,
    });
  }
}
