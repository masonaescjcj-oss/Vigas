import { NextResponse } from 'next/server';
import {
  getDb,
  getPreviewEngagementSnapshot,
  getUserEngagementSnapshot,
  listShopOrdersForUser,
  listShopTasksForUser,
  listShopUserWalletTx,
  SHOP_SEED_TASKS,
  updateShopUserGateStatus,
  type ShopEdition,
} from '@vigas/db';
import { absoluteUrl } from '@/lib/env';
import { PREVIEW_MODE } from '@/lib/preview';
import { loadLiveStorefrontCatalog } from '@/lib/prodseller';
import {
  attachShopSessionCookie,
  getShopPaymentCapabilities,
  reconcileShopAvexPayOrder,
  resolveOrCreateShopUser,
  verifyTelegramWebAppInitData,
  verifyUserJoinGate,
} from '@/lib/shop-server';

async function buildFallbackBootstrap(preferredEdition: ShopEdition | null, dbUnavailable = false, initDataRaw?: string | null) {
  const { catalog, source } = await loadLiveStorefrontCatalog(null);
  const tg = initDataRaw ? verifyTelegramWebAppInitData(initDataRaw) : null;
  const ed: ShopEdition = preferredEdition ?? (tg && !tg.languageCode.toLowerCase().startsWith('fa') ? 'en' : 'fa');
  const refCode = tg ? `TG${tg.tgId.slice(-6)}` : 'VGPREVIEW';
  return NextResponse.json(
    {
      previewMode: source === 'preview',
      catalogSource: source,
      dbUnavailable,
      fromTelegram: Boolean(tg),
      sessionToken: 'preview',
      gateRequired: false,
      gatePassed: true,
      user: {
        id: tg ? `tg_${tg.tgId}` : 'preview_user',
        tgId: tg?.tgId ?? null,
        tgUsername: tg?.username ?? null,
        firstName: tg?.firstName || (ed === 'fa' ? 'کاربر ویگاس' : 'Vigas Member'),
        lastName: tg?.lastName ?? null,
        photoUrl: tg?.photoUrl ?? null,
        edition: ed,
        email: null,
        vigasUserId: null,
        refCode,
        referredBy: null,
        referralCount: 0,
        channelJoined: true,
        groupJoined: true,
        streakDays: 0,
        lastCheckinDay: null,
        ordersCount: 0,
        isBanned: false,
        wallet: {
          cashIrt: 0,
          bonusIrt: 0,
          totalIrt: 0,
          cashUsdMicros: 0,
          bonusUsdMicros: 0,
          totalUsdMicros: 0,
        },
      },
      settings: catalog.settings,
      categories: catalog.categories,
      products: catalog.products,
      tasks: SHOP_SEED_TASKS.map((t) => ({
        ...t,
        imageUrl: '',
        handle: '',
        color: '#ff5b1f',
        needsEmail: false,
        instant: false,
        prizeType: 'cash' as const,
        prizePayload: null,
        claimed: false,
        canClaim: t.kind !== 'first_purchase',
        enabled: true,
      })),
      engagement: getPreviewEngagementSnapshot(),
      orders: [],
      walletTx: [],
      paymentCapabilities: await getShopPaymentCapabilities(null),
      referralBotLink: `https://t.me/${catalog.settings.botUsername}?start=ref_${refCode}`,
      referralWebLink: absoluteUrl(`/shop?ref=${refCode}`),
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}

async function handleBootstrap(req: Request, body: { initData?: string; refCode?: string; edition?: ShopEdition; reconcileOrder?: string }) {
  const url = new URL(req.url);
  const preferredEdition: ShopEdition | null =
    body.edition === 'en' || url.searchParams.get('edition') === 'en'
      ? 'en'
      : body.edition === 'fa' || url.searchParams.get('edition') === 'fa'
        ? 'fa'
        : null;
  const refCode = body.refCode ?? url.searchParams.get('ref') ?? null;
  const reconcileOrder = body.reconcileOrder ?? url.searchParams.get('order') ?? null;

  if (PREVIEW_MODE) {
    return buildFallbackBootstrap(preferredEdition, false, body.initData);
  }

  try {
    const db = getDb();
    const resolved = await resolveOrCreateShopUser(db, req, {
      initData: body.initData ?? null,
      refCode,
      preferredEdition,
    });

    if (reconcileOrder) {
      await reconcileShopAvexPayOrder(db, reconcileOrder).catch(() => undefined);
    }

    const { catalog, source } = await loadLiveStorefrontCatalog(db);
    let user = resolved.user;

    if (resolved.fromTelegram && user.tgId && (!user.channelJoined || !user.groupJoined)) {
      const gateCheck = await verifyUserJoinGate(catalog.settings, user.tgId, {
        channelJoined: user.channelJoined,
        groupJoined: user.groupJoined,
      });
      if (gateCheck.channelJoined !== user.channelJoined || gateCheck.groupJoined !== user.groupJoined) {
        await updateShopUserGateStatus(db, user.id, gateCheck);
        user = { ...user, ...gateCheck };
      }
    }

    const [tasks, engagement, orders, walletTx, paymentCapabilities] = await Promise.all([
      listShopTasksForUser(db, user.id),
      getUserEngagementSnapshot(db, user.id),
      listShopOrdersForUser(db, user.id, 40),
      listShopUserWalletTx(db, user.id, 40),
      getShopPaymentCapabilities(db),
    ]);

    const gateRequired = resolved.fromTelegram ? catalog.settings.requireJoinTg : catalog.settings.requireJoinWeb;
    const gatePassed = !gateRequired || (user.channelJoined && user.groupJoined);

    const res = NextResponse.json(
      {
        previewMode: false,
        catalogSource: source,
        fromTelegram: resolved.fromTelegram,
        sessionToken: resolved.sessionToken,
        gateRequired,
        gatePassed,
        user,
        settings: catalog.settings,
        categories: catalog.categories,
        products: catalog.products,
        tasks,
        engagement,
        orders,
        walletTx,
        paymentCapabilities,
        referralBotLink: `https://t.me/${catalog.settings.botUsername}?start=ref_${user.refCode}`,
        referralWebLink: absoluteUrl(`/shop?ref=${user.refCode}`),
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
    attachShopSessionCookie(res, resolved.sessionToken);
    return res;
  } catch (err) {
    console.error('[shop/bootstrap] DB unavailable, loading live ProdSeller storefront:', err instanceof Error ? err.message : err);
    return buildFallbackBootstrap(preferredEdition, true, body.initData);
  }
}

export async function GET(req: Request) {
  return handleBootstrap(req, {});
}

export async function POST(req: Request) {
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }
  return handleBootstrap(req, {
    initData: typeof body.initData === 'string' ? body.initData : undefined,
    refCode: typeof body.refCode === 'string' ? body.refCode : undefined,
    edition: body.edition === 'en' ? 'en' : body.edition === 'fa' ? 'fa' : undefined,
    reconcileOrder: typeof body.reconcileOrder === 'string' ? body.reconcileOrder : undefined,
  });
}
