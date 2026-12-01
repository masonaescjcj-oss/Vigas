import {
  adminGetEngagementOverview,
  adminGetShopOverview,
  getDb,
  getPreviewEngagementSnapshot,
  SHOP_SEED_TASKS,
  type Db,
} from '@vigas/db';
import {
  fetchProdSellerBalance,
  fetchProdSellerProducts,
  loadLiveStorefrontCatalog,
  resolveProdSellerApiKey,
  type ProdSellerBalance,
  type ProdSellerProduct,
} from './prodseller';
import { getShopPaymentCapabilities } from './shop-server';

export interface ProdSellerStatusPayload {
  configured: boolean;
  connected: boolean;
  error?: string;
  balance: ProdSellerBalance | null;
  products: ProdSellerProduct[];
}

export async function loadProdSellerStatus(db?: Db | null, skipCache = false): Promise<ProdSellerStatusPayload> {
  const apiKey = await resolveProdSellerApiKey(db);
  if (!apiKey) {
    return { configured: false, connected: false, balance: null, products: [] };
  }
  try {
    const [balance, products] = await Promise.all([
      fetchProdSellerBalance(apiKey),
      fetchProdSellerProducts(apiKey, { skipCache }),
    ]);
    return { configured: true, connected: true, balance, products };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      error: err instanceof Error ? err.message : 'ProdSeller API connection failed',
      balance: null,
      products: [],
    };
  }
}

export async function buildAdminOverviewPayload() {
  const db = getDb();
  try {
    const [overview, engagement, capabilities, prodseller] = await Promise.all([
      adminGetShopOverview(db),
      adminGetEngagementOverview(db),
      getShopPaymentCapabilities(db),
      loadProdSellerStatus(db),
    ]);
    return { ...overview, ...engagement, capabilities, prodseller, dbUnavailable: false };
  } catch (err) {
    const [{ catalog }, prodseller, capabilities] = await Promise.all([
      loadLiveStorefrontCatalog(null),
      loadProdSellerStatus(null),
      getShopPaymentCapabilities(null),
    ]);
    const eng = getPreviewEngagementSnapshot();
    return {
      dbUnavailable: true,
      dbError: err instanceof Error ? err.message : 'Database connection error',
      metrics: {
        totalOrders: 0,
        pendingReviewCount: 0,
        paidAwaitingDeliveryCount: 0,
        deliveredCount: 0,
        grossIrt: 0,
        grossUsdMicros: 0,
        cogsUsdMicros: 0,
        bonusIssuedUsdMicros: 0,
        bonusRedeemedUsdMicros: 0,
        netProfitUsdMicros: 0,
        marketingCoveragePct: 0,
        totalUsers: 0,
        gateVerifiedUsers: 0,
      },
      settings: { ...catalog.settings, hasProdSellerKey: prodseller.configured },
      categories: catalog.categories,
      products: catalog.products,
      orders: [],
      tasks: SHOP_SEED_TASKS.map((t) => ({
        ...t,
        imageUrl: '',
        handle: '',
        color: '#ff5b1f',
        needsEmail: false,
        instant: false,
        prizeType: 'cash' as const,
        prizePayload: null,
        enabled: true,
      })),
      coupons: [],
      users: [],
      taskSubmissions: [],
      quests: eng.quests,
      giftCodes: [],
      capabilities,
      prodseller,
    };
  }
}
