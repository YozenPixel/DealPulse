import { Hono } from 'hono';
import type { MiddlewareHandler } from 'hono';
import { MAX_LIST_PRICE_POINTS, MAX_PRICE_POINTS } from '../common/constants';
import { NotFoundError } from '../common/errors';
import { requireApiKey } from '../common/guards/api-key.guard';
import {
  parseJsonBody,
  parsePositiveId,
  parseQueryParams,
} from '../common/http/validation';
import { IngestionService } from '../products/ingestion.service';
import {
  mapProductDetailToDto,
  mapProductToDto,
} from '../products/products.mapper';
import {
  findProductsQuerySchema,
  ingestBatchSchema,
  offerCheckFailedSchema,
  recordPriceSchema,
  staleOffersQuerySchema,
} from '../products/products.schemas';
import { ProductsService } from '../products/products.service';

export function createProductsRoutes(
  productsService: ProductsService,
  ingestionService: IngestionService,
  crawlerAccess: MiddlewareHandler | null = requireApiKey,
) {
  const router = new Hono();

  router.get('/products', async (c) => {
    const query = parseQueryParams(c, findProductsQuerySchema);
    const result = await productsService.findAll(query);

    return c.json({
      products: result.data.map((product) =>
        mapProductToDto(product, MAX_LIST_PRICE_POINTS),
      ),
      pagination: result.pagination,
    });
  });

  router.get('/products/:id', async (c) => {
    const id = parsePositiveId(c.req.param('id'));
    const product = await productsService.findOne(id);
    if (!product) throw new NotFoundError(`Product #${id} not found`);
    return c.json(mapProductDetailToDto(product, MAX_PRICE_POINTS));
  });

  if (!crawlerAccess) return router;

  router.post('/products/ingest', crawlerAccess, async (c) => {
    const items = await parseJsonBody(c, ingestBatchSchema);
    const result = await ingestionService.ingestBatch(items);
    return c.json(result, 201);
  });

  router.post('/products/:id/prices', crawlerAccess, async (c) => {
    const id = parsePositiveId(c.req.param('id'));
    const body = await parseJsonBody(c, recordPriceSchema);
    const result = await ingestionService.recordPrice(
      id,
      body.price,
      body.merchant,
      body.inStock,
    );
    return c.json(result, 201);
  });

  router.get('/offers/stale', crawlerAccess, async (c) => {
    const { limit } = parseQueryParams(c, staleOffersQuerySchema);
    const offers = await productsService.findStaleOffers(limit);
    return c.json({ offers });
  });

  router.post('/offers/:id/check-failed', crawlerAccess, async (c) => {
    const id = parsePositiveId(c.req.param('id'));
    const { error } = await parseJsonBody(c, offerCheckFailedSchema);
    return c.json(await productsService.recordOfferCheckFailure(id, error));
  });

  return router;
}
