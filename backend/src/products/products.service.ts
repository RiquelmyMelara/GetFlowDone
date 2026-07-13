import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Prisma, Product } from '@prisma/client';
import Stripe from 'stripe';
import { stripeClient } from '../common/stripe.util';
import { IntegrationsService } from '../integrations/integrations.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigureProductDto } from './dto/configure-product.dto';

export interface ProductView {
  stripeProductId: string;
  productName: string;
  description: string;
  contractTemplateId: string;
  ghlTag: string;
  welcomeEmailTemplateId: string;
  approvalMode: boolean;
  configured: boolean;
}

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly integrations: IntegrationsService,
  ) {}

  /** Live Stripe products, joined with whatever onboarding config exists for each. */
  async list(userId: string): Promise<ProductView[]> {
    const keys = await this.integrations.getKeys(userId);

    if (!keys.stripeApiKey) {
      throw new BadRequestException('Stripe API key not configured');
    }

    const stripe = stripeClient(keys.stripeApiKey);

    let stripeProducts: Stripe.Product[];
    try {
      const page = await stripe.products.list({ limit: 100, active: true });
      stripeProducts = page.data;
    } catch (error) {
      if (error instanceof Stripe.errors.StripeAuthenticationError) {
        throw new UnauthorizedException('Invalid Stripe API key');
      }
      throw error;
    }

    const configs = await this.prisma.product.findMany({ where: { userId } });
    const byStripeId = new Map(configs.map((c) => [c.stripeProductId, c]));

    return stripeProducts.map((p) => {
      const config = byStripeId.get(p.id);
      return {
        stripeProductId: p.id,
        productName: p.name,
        description: p.description ?? '',
        contractTemplateId: config?.contractTemplateId ?? '',
        ghlTag: config?.ghlTag ?? '',
        welcomeEmailTemplateId: config?.welcomeEmailTemplateId ?? '',
        approvalMode: config?.approvalMode ?? false,
        configured: Boolean(config),
      };
    });
  }

  /**
   * Upserts the config for one product. Only the fields present in the request
   * are written, so saving one field can't blank out the others.
   */
  async configure(userId: string, dto: ConfigureProductDto): Promise<Product> {
    const data: Prisma.ProductUpdateInput = {};

    if (dto.productName !== undefined) data.productName = dto.productName;
    if (dto.contractTemplateId !== undefined) data.contractTemplateId = dto.contractTemplateId || null;
    if (dto.ghlTag !== undefined) data.ghlTag = dto.ghlTag || null;
    if (dto.welcomeEmailTemplateId !== undefined) {
      data.welcomeEmailTemplateId = dto.welcomeEmailTemplateId || null;
    }
    if (dto.approvalMode !== undefined) data.approvalMode = dto.approvalMode;

    return this.prisma.product.upsert({
      where: {
        userId_stripeProductId: { userId, stripeProductId: dto.stripeProductId },
      },
      create: {
        userId,
        stripeProductId: dto.stripeProductId,
        productName: dto.productName ?? '',
        contractTemplateId: dto.contractTemplateId || null,
        ghlTag: dto.ghlTag || null,
        welcomeEmailTemplateId: dto.welcomeEmailTemplateId || null,
        approvalMode: dto.approvalMode ?? false,
      },
      update: data,
    });
  }
}
