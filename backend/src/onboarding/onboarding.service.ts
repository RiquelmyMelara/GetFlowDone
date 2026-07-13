import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { OnboardingLog, OnboardingStatus, Product } from '@prisma/client';
import { OrchestratorService } from '../agent/orchestrator.service';
import { IntegrationsService } from '../integrations/integrations.service';
import { PrismaService } from '../prisma/prisma.service';

export interface LogView {
  logId: string;
  clientName: string;
  clientEmail: string;
  stripeProductId: string;
  productName: string;
  /** Lowercased for the UI, which keys its status colours off these strings. */
  status: Lowercase<keyof typeof OnboardingStatus>;
  steps: Array<{ step: string; status: string; result: string; timestamp: string }>;
  createdAt: string;
}

@Injectable()
export class OnboardingService {
  private readonly logger = new Logger(OnboardingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly orchestrator: OrchestratorService,
    private readonly integrations: IntegrationsService,
  ) {}

  /** History for the dashboard, newest first. */
  async list(userId: string): Promise<LogView[]> {
    const logs = await this.prisma.onboardingLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        product: true,
        steps: { orderBy: { createdAt: 'asc' } },
      },
    });

    return logs.map((log) => ({
      logId: log.id,
      clientName: log.clientName,
      clientEmail: log.clientEmail,
      stripeProductId: log.stripeProductId,
      productName: log.product?.productName ?? log.stripeProductId,
      status: log.status.toLowerCase() as LogView['status'],
      steps: log.steps.map((s) => ({
        step: s.name,
        status: s.status.toLowerCase(),
        result: s.result,
        timestamp: s.createdAt.toISOString(),
      })),
      createdAt: log.createdAt.toISOString(),
    }));
  }

  /**
   * Runs the onboarding sequence for an existing log and records what happened.
   * Called by the Stripe webhook directly, or by the Slack callback once the
   * owner approves.
   */
  async execute(logId: string): Promise<OnboardingStatus> {
    const log = await this.prisma.onboardingLog.findUnique({
      where: { id: logId },
      include: { product: true },
    });

    if (!log) {
      throw new NotFoundException(`Onboarding log ${logId} not found`);
    }

    await this.prisma.onboardingLog.update({
      where: { id: logId },
      data: { status: OnboardingStatus.RUNNING },
    });

    const keys = await this.integrations.getKeys(log.userId);
    const product: Product | null = log.product;

    try {
      const run = await this.orchestrator.runOnboarding({
        clientName: log.clientName,
        clientEmail: log.clientEmail,
        productName: product?.productName || log.stripeProductId,
        contractTemplateId: product?.contractTemplateId ?? null,
        ghlTag: product?.ghlTag ?? null,
        welcomeEmailTemplateId: product?.welcomeEmailTemplateId ?? null,
        keys,
      });

      const failed = run.steps.some((s) => s.status === 'FAILED');
      const status =
        failed || run.exhausted ? OnboardingStatus.FAILED : OnboardingStatus.COMPLETED;

      await this.prisma.$transaction([
        this.prisma.onboardingStep.createMany({
          data: run.steps.map((s) => ({
            logId,
            name: s.name,
            status: s.status,
            result: s.result,
          })),
        }),
        this.prisma.onboardingLog.update({ where: { id: logId }, data: { status } }),
      ]);

      return status;
    } catch (error) {
      // The agent itself blew up (Anthropic API down, bad key). Record it so
      // the run doesn't sit at RUNNING forever.
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Onboarding run ${logId} failed: ${message}`);

      await this.prisma.$transaction([
        this.prisma.onboardingStep.create({
          data: { logId, name: 'agent_run', status: 'FAILED', result: message.slice(0, 2000) },
        }),
        this.prisma.onboardingLog.update({
          where: { id: logId },
          data: { status: OnboardingStatus.FAILED },
        }),
      ]);

      return OnboardingStatus.FAILED;
    }
  }

  /** Marks an approval-mode run as skipped, when the owner clicks "Skip". */
  async skip(logId: string): Promise<OnboardingLog> {
    return this.prisma.onboardingLog.update({
      where: { id: logId },
      data: {
        status: OnboardingStatus.SKIPPED,
        steps: {
          create: {
            name: 'owner_decision',
            status: 'COMPLETED',
            result: JSON.stringify({ decision: 'skipped' }),
          },
        },
      },
    });
  }
}
