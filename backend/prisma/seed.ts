import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const seedProducts = [
  {
    name: 'MacBook Pro 14"',
    sku: 'laptops-MBP14',
    category: 'Laptops',
    imageUrl: '/images/products/laptop.svg',
    offers: [
      {
        merchant: 'AliExpress Tech Store',
        url: 'https://www.aliexpress.com',
        prices: [
          { price: 2100, date: new Date('2026-01-15T00:00:00.000Z') },
          { price: 2050, date: new Date('2026-02-15T00:00:00.000Z') },
          { price: 1950, date: new Date('2026-03-15T00:00:00.000Z') },
          { price: 1899, date: new Date('2026-04-15T00:00:00.000Z') },
        ],
      },
      {
        merchant: 'Amazon FR',
        url: 'https://www.amazon.fr',
        prices: [{ price: 1999, date: new Date('2026-04-15T00:00:00.000Z') }],
      },
      {
        merchant: 'Fnac',
        url: 'https://www.fnac.com',
        prices: [{ price: 2049, date: new Date('2026-04-14T00:00:00.000Z') }],
      },
    ],
  },
  {
    name: 'Sony WH-1000XM5',
    sku: 'headphones-SONYXM5',
    category: 'Headphones',
    imageUrl: '/images/products/headphones.svg',
    offers: [
      {
        merchant: 'Amazon FR',
        url: 'https://www.amazon.fr',
        prices: [
          { price: 320, date: new Date('2026-01-15T00:00:00.000Z') },
          { price: 335, date: new Date('2026-02-15T00:00:00.000Z') },
          { price: 342, date: new Date('2026-03-15T00:00:00.000Z') },
          { price: 349, date: new Date('2026-04-15T00:00:00.000Z') },
        ],
      },
      {
        merchant: 'AliExpress Audio Hub',
        url: 'https://www.aliexpress.com',
        prices: [{ price: 365, date: new Date('2026-04-14T00:00:00.000Z') }],
      },
    ],
  },
  {
    name: 'Dell XPS 13',
    sku: 'laptops-DELLXPS13',
    category: 'Laptops',
    imageUrl: '/images/products/laptop.svg',
    offers: [
      {
        merchant: 'AliExpress Direct EU',
        url: 'https://www.aliexpress.com',
        prices: [
          { price: 1450, date: new Date('2026-01-15T00:00:00.000Z') },
          { price: 1380, date: new Date('2026-02-15T00:00:00.000Z') },
          { price: 1250, date: new Date('2026-03-15T00:00:00.000Z') },
          { price: 1199, date: new Date('2026-04-15T00:00:00.000Z') },
        ],
      },
      {
        merchant: 'Amazon FR',
        url: 'https://www.amazon.fr',
        prices: [{ price: 1299, date: new Date('2026-04-15T00:00:00.000Z') }],
      },
    ],
  },
  {
    name: 'Shure MV7+ Podcast Microphone',
    sku: 'microphones-SHUREMV7P',
    category: 'Microphones',
    imageUrl: '/images/products/microphone.svg',
    offers: [
      {
        merchant: 'AliExpress Studio Pro',
        url: 'https://www.aliexpress.com',
        prices: [
          { price: 299, date: new Date('2026-01-15T00:00:00.000Z') },
          { price: 279, date: new Date('2026-02-15T00:00:00.000Z') },
          { price: 265, date: new Date('2026-03-15T00:00:00.000Z') },
          { price: 249, date: new Date('2026-04-15T00:00:00.000Z') },
        ],
      },
      {
        merchant: 'Amazon FR',
        url: 'https://www.amazon.fr',
        prices: [{ price: 269, date: new Date('2026-04-15T00:00:00.000Z') }],
      },
      {
        merchant: 'Thomann',
        url: 'https://www.thomann.de',
        prices: [{ price: 275, date: new Date('2026-04-15T00:00:00.000Z') }],
      },
    ],
  },
  {
    name: 'Blue Yeti USB Microphone',
    sku: 'microphones-BLUEYETI',
    category: 'Microphones',
    imageUrl: '/images/products/microphone.svg',
    offers: [
      {
        merchant: 'Amazon FR',
        url: 'https://www.amazon.fr',
        prices: [
          { price: 139, date: new Date('2026-01-15T00:00:00.000Z') },
          { price: 129, date: new Date('2026-02-15T00:00:00.000Z') },
          { price: 119, date: new Date('2026-03-15T00:00:00.000Z') },
          { price: 109, date: new Date('2026-04-15T00:00:00.000Z') },
        ],
      },
      {
        merchant: 'AliExpress Creators',
        url: 'https://www.aliexpress.com',
        prices: [{ price: 115, date: new Date('2026-04-15T00:00:00.000Z') }],
      },
      {
        merchant: 'Fnac',
        url: 'https://www.fnac.com',
        prices: [{ price: 129.99, date: new Date('2026-04-14T00:00:00.000Z') }],
      },
    ],
  },
  {
    name: 'LG UltraGear 27" 4K',
    sku: 'monitors-LG27UK',
    category: 'Monitors',
    imageUrl: '/images/products/monitor.svg',
    offers: [
      {
        merchant: 'Amazon FR',
        url: 'https://www.amazon.fr',
        prices: [
          { price: 549, date: new Date('2026-01-15T00:00:00.000Z') },
          { price: 529, date: new Date('2026-02-15T00:00:00.000Z') },
          { price: 499, date: new Date('2026-03-15T00:00:00.000Z') },
          { price: 479, date: new Date('2026-04-15T00:00:00.000Z') },
        ],
      },
      {
        merchant: 'Boulanger',
        url: 'https://www.boulanger.com',
        prices: [{ price: 519, date: new Date('2026-04-15T00:00:00.000Z') }],
      },
    ],
  },
];

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seeding is disabled in production');
  }
  const existing =
    (await prisma.product.count()) + (await prisma.priceAlert.count());
  if (existing > 0 && process.env.SEED_RESET !== 'true') {
    console.log(
      'Database not empty: seed skipped. SEED_RESET=true erases products, prices and alerts.',
    );
    return;
  }

  console.log('Seeding database...');

  await prisma.priceAlert.deleteMany();
  await prisma.priceHistory.deleteMany();
  await prisma.offer.deleteMany();
  await prisma.product.deleteMany();

  for (const { offers, ...product } of seedProducts) {
    await prisma.product.create({
      data: {
        ...product,
        offers: {
          create: offers.map((offer) => ({
            merchant: offer.merchant,
            url: offer.url,
            prices: { create: offer.prices },
          })),
        },
      },
    });
  }

  console.log(`Seeded ${seedProducts.length} products with multi-merchant offers.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
