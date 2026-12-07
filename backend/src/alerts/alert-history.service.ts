import { PrismaService } from '../prisma/prisma.service';
import { ALERTS_PAGE_SIZE, HISTORY_PAGE_SIZE } from '../common/constants';

/** Read access for administrators. */
export class AlertHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(email?: string, page = 1) {
    return this.prisma.priceAlert.findMany({
      where: email ? { email } : {},
      take: ALERTS_PAGE_SIZE,
      skip: (page - 1) * ALERTS_PAGE_SIZE,
      orderBy: { createdAt: 'desc' },
      include: {
        notifications: {
          orderBy: { sentAt: 'desc' },
          take: 3,
        },
      },
    });
  }

  getNotificationHistory(email?: string, page = 1) {
    return this.prisma.notificationLog.findMany({
      where: email ? { email } : {},
      orderBy: { sentAt: 'desc' },
      take: HISTORY_PAGE_SIZE,
      skip: (page - 1) * HISTORY_PAGE_SIZE,
    });
  }
}
