import { IngestionService } from './ingestion.service';
import { ProductsService } from './products.service';
import { AlertEvaluationService } from '../alerts/alert-evaluation.service';
import { PrismaService } from '../prisma/prisma.service';

describe('IngestionService', () => {
  it('reports saved prices even when the alert evaluation fails', async () => {
    const prisma = {
      product: { findUnique: jest.fn().mockResolvedValue({ id: 1 }) },
      offer: { upsert: jest.fn().mockResolvedValue({ id: 2 }) },
      priceHistory: {
        create: jest
          .fn()
          .mockResolvedValue({ id: 3, price: 9, date: new Date() }),
      },
    };
    const service = new IngestionService(
      prisma as unknown as PrismaService,
      {
        checkAlerts: jest.fn().mockRejectedValue(new Error('database gone')),
      } as unknown as AlertEvaluationService,
      { invalidateCache: jest.fn() } as unknown as ProductsService,
    );

    await expect(service.recordPrice(1, 9)).resolves.toMatchObject({
      priceHistoryId: 3,
      alertsTriggered: 0,
      alertsEvaluated: false,
    });
  });
});
