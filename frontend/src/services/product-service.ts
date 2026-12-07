import type {
  Pagination,
  Product,
  ProductDetail,
  ProductListResponse,
} from '@dealpulse/contracts';
import { findMockProductDetail, mockProducts } from '@/lib/mock-data';
import { API_BASE_URL } from '@/lib/api-config';

export class ProductFetchError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ProductFetchError';
    this.status = status;
  }
}

export interface FetchProductsParams {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
}

export interface ProductsResult {
  products: Product[];
  source: 'api' | 'mock';
  pagination?: Pagination;
}

export interface ProductDetailResult {
  product: ProductDetail;
  source: 'api' | 'mock';
}

export async function fetchProducts(
  params: FetchProductsParams = {},
): Promise<ProductsResult> {
  try {
    const url = new URL(`${API_BASE_URL}/products`);
    if (params.page) url.searchParams.set('page', String(params.page));
    if (params.limit) url.searchParams.set('limit', String(params.limit));
    if (params.search) url.searchParams.set('search', params.search);
    if (params.category) url.searchParams.set('category', params.category);

    const response = await fetch(url.toString());

    if (!response.ok) {
      throw new ProductFetchError(
        `Failed to fetch products (${response.status})`,
        response.status,
      );
    }

    const data = (await response.json()) as ProductListResponse;

    if (!Array.isArray(data.products)) {
      throw new ProductFetchError('Invalid products response');
    }

    return {
      products: data.products,
      source: 'api',
      pagination: data.pagination,
    };
  } catch (error) {
    // Invented prices are a development aid: visitors must get the error
    if (error instanceof ProductFetchError || !import.meta.env.DEV) {
      throw error;
    }

    console.warn('[fetchProducts] API unavailable, using mock fallback.', error);
    const search = params.search?.toLowerCase() ?? '';
    const category = params.category?.toLowerCase() ?? '';
    const products = mockProducts.filter(
      ({ name, category: productCategory }) =>
        `${name} ${productCategory}`.toLowerCase().includes(search) &&
        (!category || productCategory.toLowerCase() === category),
    );
    return { products, source: 'mock' };
  }
}

export async function fetchProductById(
  id: string,
): Promise<ProductDetailResult> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/products/${encodeURIComponent(id)}`,
    );

    if (!response.ok) {
      throw new ProductFetchError(
        `Failed to fetch product (${response.status})`,
        response.status,
      );
    }

    const data = (await response.json()) as ProductDetail;

    if (!data || typeof data.id !== 'string' || !Array.isArray(data.priceHistory)) {
      throw new ProductFetchError('Invalid product response');
    }

    return {
      product: {
        ...data,
        offers: Array.isArray(data.offers) ? data.offers : [],
      },
      source: 'api',
    };
  } catch (error) {
    if (error instanceof ProductFetchError || !import.meta.env.DEV) {
      throw error;
    }

    console.warn('[fetchProductById] API unavailable, using mock fallback.', error);
    const mockDetail = findMockProductDetail(id);
    if (!mockDetail) {
      throw new ProductFetchError('Product not found', 404);
    }
    return { product: mockDetail, source: 'mock' };
  }
}
