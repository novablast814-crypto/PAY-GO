import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import {
  ADMIN_LOGIN_PATH,
  attemptAdminLogin,
  getAuthStatus,
  requireAdminAuth,
  verifyAdminToken,
  type AdminSessionPayload,
} from './server/auth.ts';
import {
  buildReceiptVars,
  checkRateLimit,
  computeSellingPrice,
  generateOrderCode,
  generateOrderToken,
  getDb,
  getServiceMinPriceMap,
  getServiceSoldMap,
  isLikelySpamInput,
  ProviderService,
  renderWaTemplate,
  sanitizePlainText,
  saveDb,
  formatTargetLines,
} from './server/store.ts';
import {
  buildDynamicTargetSchema,
  formatRupiah,
  normalizeWhatsappId,
  type OrderStatus,
} from './src/types/ppob.ts';

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

type AdminReq = Request & { adminSession: AdminSessionPayload };

function recordAdminActivity(
  adminEmail: string,
  action: string,
  entityType: string,
  entityId: string,
  beforeData?: unknown,
  afterData?: unknown
) {
  const db = getDb();
  db.adminActivityLogs.unshift({
    id: `act-${crypto.randomBytes(6).toString('hex')}`,
    adminEmail,
    action,
    entityType,
    entityId,
    beforeData,
    afterData,
    createdAt: new Date().toISOString(),
  });
  db.adminActivityLogs = db.adminActivityLogs.slice(0, 300);
  saveDb(db);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  // ── Healthcheck ──
  app.get('/api/health', (_req, res) => {
    try {
      const db = getDb();
      res.json({ ok: true, services: db.services.length });
    } catch {
      res.status(500).json({ ok: false });
    }
  });

  // ═════════════════════════════════════════════
  // ZONA PUBLIK (TANPA LOGIN, TANPA COOKIE SESI)
  // ═════════════════════════════════════════════
  app.get('/api/public/bootstrap', (_req, res) => {
    const db = getDb();
    const soldMap = getServiceSoldMap(db);
    const minPriceMap = getServiceMinPriceMap(db);

    const activeCategories = db.categories
      .filter((c) => c.status === 'ACTIVE')
      .sort((a, b) => a.sortOrder - b.sortOrder);

    const activeServices = db.services
      .filter((s) => s.status === 'ACTIVE')
      .map((s) => ({
        ...s,
        soldCount: soldMap[s.id] || 0,
        startingPrice: minPriceMap[s.id] || 0,
      }));

    const popularSearches = [...db.searchLogs]
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
    const recentSearches = [...db.searchLogs]
      .sort((a, b) => new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime())
      .slice(0, 5);

    res.json({
      settings: {
        brandName: db.settings.brandName,
        adminWhatsapp: normalizeWhatsappId(db.settings.adminWhatsapp),
        topbarNote: db.settings.topbarNote,
        footerCopyright: db.settings.footerCopyright,
        socialLinks: db.settings.socialLinks,
        orderExpireMinutes: db.settings.orderExpireMinutes,
      },
      categories: activeCategories,
      services: activeServices,
      banners: db.banners
        .filter((b) => b.status === 'ACTIVE')
        .sort((a, b) => a.sortOrder - b.sortOrder),
      articles: db.articles.filter((a) => a.status === 'ACTIVE'),
      popularSearches,
      recentSearches,
    });
  });

  app.get('/api/public/services/:slug', (req, res) => {
    const db = getDb();
    const service = db.services.find(
      (s) => s.slug === req.params.slug && s.status === 'ACTIVE'
    );
    if (!service) {
      res.status(404).json({ error: 'Layanan tidak ditemukan' });
      return;
    }
    const soldMap = getServiceSoldMap(db);
    const products = db.products
      .filter((p) => p.serviceId === service.id && p.status !== 'INACTIVE')
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((p) => ({
        id: p.id,
        serviceId: p.serviceId,
        name: p.name,
        group: p.group,
        description: p.description,
        validity: p.validity,
        sellingPrice: p.sellingPrice,
        adminFee: p.adminFee,
        status: p.status,
        sortOrder: p.sortOrder,
        extraFieldConfig: p.extraFieldConfig,
      }));

    const pulsaOperators = service.isPulsaOperator
      ? db.services.filter((s) => s.isPulsaOperator && s.status === 'ACTIVE')
      : [];

    res.json({
      service: {
        ...service,
        soldCount: soldMap[service.id] || 0,
      },
      products,
      pulsaOperators,
    });
  });

  app.post('/api/public/search-log', (req, res) => {
    const term = sanitizePlainText(req.body?.term, 60);
    if (!term || term.length < 2) {
      res.json({ ok: true });
      return;
    }
    const db = getDb();
    const existing = db.searchLogs.find(
      (s) => s.term.toLowerCase() === term.toLowerCase()
    );
    if (existing) {
      existing.count += 1;
      existing.lastAt = new Date().toISOString();
    } else {
      db.searchLogs.unshift({ term, count: 1, lastAt: new Date().toISOString() });
      db.searchLogs = db.searchLogs.slice(0, 40);
    }
    saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/public/check-id', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`check-id:${ip}`, 30, 60 * 1000)) {
      res.status(429).json({ error: 'Terlalu banyak permintaan cek ID. Coba sebentar lagi.' });
      return;
    }
    const serviceSlug = sanitizePlainText(req.body?.serviceSlug, 80);
    const targetData = (req.body?.targetData || {}) as Record<string, string | boolean>;
    const result = await ProviderService.checkAccountId(serviceSlug, targetData);
    res.json(result);
  });

  app.post('/api/public/inquiry', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`inquiry:${ip}`, 20, 60 * 1000)) {
      res.status(429).json({ error: 'Terlalu banyak cek tagihan. Coba beberapa saat lagi.' });
      return;
    }
    const serviceSlug = sanitizePlainText(req.body?.serviceSlug, 80);
    const customerNo = sanitizePlainText(req.body?.customerNo, 30);
    const extraLabel = sanitizePlainText(req.body?.extraLabel, 60);

    if (!customerNo || customerNo.length < 5) {
      res.status(400).json({ error: 'Nomor pelanggan tidak valid' });
      return;
    }

    const db = getDb();
    const service = db.services.find(
      (s) => s.slug === serviceSlug && s.type === 'PASCABAYAR' && s.status === 'ACTIVE'
    );
    if (!service) {
      res.status(404).json({ error: 'Layanan tagihan tidak ditemukan' });
      return;
    }

    const inquiry = await ProviderService.inquirePostpaid(serviceSlug, customerNo, extraLabel);
    db.inquiryCache = db.inquiryCache.filter((i) => i.expiresAt > Date.now());
    db.inquiryCache.push(inquiry);
    saveDb(db);

    res.json({ inquiry });
  });

  app.post('/api/public/orders', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`create-order:${ip}`, 15, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Batas pembuatan pesanan tercapai sementara. Silakan tunggu beberapa menit.' });
      return;
    }

    // Honeypot & minimum human fill timing check (blocks automated scripts without friction)
    if (req.body?.website_url) {
      res.status(400).json({ error: 'Permintaan tidak valid' });
      return;
    }
    if (
      typeof req.body?.formRenderedAt === 'number' &&
      Date.now() - req.body.formRenderedAt < 1200
    ) {
      res.status(400).json({ error: 'Pengisian terlalu cepat, silakan periksa kembali data Anda.' });
      return;
    }

    const baseSchema = z.object({
      serviceId: z.string().min(1),
      productId: z.string().min(1),
      customerName: z.string().trim().min(2, 'Nama minimal 2 karakter').max(80),
      customerWhatsapp: z.string().trim().min(9, 'Nomor WhatsApp tidak valid').max(20),
      customerEmail: z
        .string()
        .trim()
        .optional()
        .default('')
        .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Format email tidak valid'),
      agreeDataCorrect: z.literal(true, {
        error: 'Anda wajib memastikan data pesanan sudah benar',
      }),
      agreeTerms: z.literal(true, {
        error: 'Anda wajib menyetujui Syarat & Ketentuan',
      }),
      targetData: z.record(z.string(), z.union([z.string(), z.boolean()])),
      inquiryId: z.string().optional(),
    });

    const parsedBase = baseSchema.safeParse(req.body);
    if (!parsedBase.success) {
      res.status(400).json({
        error: parsedBase.error.issues[0]?.message || 'Data checkout tidak lengkap',
      });
      return;
    }

    const input = parsedBase.data;
    if (isLikelySpamInput(input.customerName)) {
      res.status(400).json({ error: 'Nama pelanggan mengandung karakter tidak valid' });
      return;
    }
    const normalizedWa = normalizeWhatsappId(input.customerWhatsapp);
    if (!/^628\d{7,12}$/.test(normalizedWa)) {
      res.status(400).json({ error: 'Format nomor WhatsApp harus valid (08xx / 628xx)' });
      return;
    }

    const db = getDb();
    const service = db.services.find((s) => s.id === input.serviceId && s.status === 'ACTIVE');
    const product = db.products.find(
      (p) => p.id === input.productId && p.serviceId === input.serviceId && p.status === 'ACTIVE'
    );

    if (!service || !product) {
      res.status(400).json({ error: 'Produk atau layanan sedang tidak tersedia' });
      return;
    }

    // Dynamic Zod validation matching service + product extra fields
    const allFields = [...service.fieldConfig, ...(product.extraFieldConfig ?? [])];
    const targetSchema = buildDynamicTargetSchema(allFields);
    const parsedTarget = targetSchema.safeParse(input.targetData);
    if (!parsedTarget.success) {
      res.status(400).json({
        error: parsedTarget.error.issues[0]?.message || 'Data syarat layanan tidak valid',
      });
      return;
    }

    // Sanitize targetData
    const cleanTarget: Record<string, string | boolean> = {};
    for (const [k, v] of Object.entries(parsedTarget.data)) {
      cleanTarget[k] = typeof v === 'string' ? sanitizePlainText(v, 160) : Boolean(v);
    }

    // Upsert customer & check BLOCKED status
    let customer = db.customers.find(
      (c) => !c.deletedAt && c.whatsapp === normalizedWa
    );
    if (customer && customer.status === 'BLOCKED') {
      res.status(403).json({
        error:
          'Nomor WhatsApp Anda saat ini tidak dapat melakukan pemesanan otomatis. Silakan hubungi admin via WhatsApp untuk bantuan.',
      });
      return;
    }

    // Limit active pending orders per WhatsApp (max 3)
    const activePending = db.orders.filter(
      (o) =>
        !o.deletedAt &&
        o.customerWhatsapp === normalizedWa &&
        o.status === 'MENUNGGU_KONFIRMASI'
    );
    if (activePending.length >= 3) {
      res.status(429).json({
        error:
          'Anda memiliki 3 pesanan yang masih menunggu konfirmasi. Selesaikan atau hubungi admin via WhatsApp terlebih dahulu.',
      });
      return;
    }

    // Server-side price calculation (never trust browser price)
    let sellingPrice = product.sellingPrice;
    let adminFee = product.adminFee;
    let costPrice = product.costPrice;

    if (service.type === 'PASCABAYAR') {
      const cached = db.inquiryCache.find(
        (i) => i.id === input.inquiryId && i.expiresAt > Date.now()
      );
      if (!cached) {
        res.status(400).json({
          error: 'Hasil cek tagihan sudah kedaluwarsa. Silakan klik Cek Tagihan ulang.',
        });
        return;
      }
      sellingPrice = cached.billAmount;
      adminFee = cached.adminFee;
      costPrice = cached.billAmount;
      cleanTarget.nama_pelanggan = cached.customerName;
      cleanTarget.periode = cached.period;
    }

    const totalAmount = sellingPrice + adminFee;
    const now = new Date().toISOString();

    if (!customer) {
      customer = {
        id: `cust-${crypto.randomBytes(5).toString('hex')}`,
        name: sanitizePlainText(input.customerName, 80),
        whatsapp: normalizedWa,
        email: input.customerEmail || undefined,
        status: 'ACTIVE',
        verificationStatus: 'UNVERIFIED',
        createdAt: now,
        updatedAt: now,
      };
      db.customers.unshift(customer);
    } else {
      customer.name = sanitizePlainText(input.customerName, 80);
      if (input.customerEmail) customer.email = input.customerEmail;
      customer.updatedAt = now;
    }

    const orderCode = generateOrderCode();
    const orderToken = generateOrderToken();
    const { lines, summary } = formatTargetLines(service, product, cleanTarget);

    const waMessage = renderWaTemplate(db.settings.waOrderTemplate, {
      brand: db.settings.brandName,
      layanan: service.name,
      produk: product.name,
      data_pesanan: lines,
      total: formatRupiah(totalAmount),
      kode_order: orderCode,
      nama: customer.name,
      whatsapp: normalizedWa,
    });

    const expiresAt = new Date(
      Date.now() + db.settings.orderExpireMinutes * 60 * 1000
    ).toISOString();

    const orderId = `ord-${crypto.randomBytes(6).toString('hex')}`;
    const newOrder = {
      id: orderId,
      orderCode,
      orderToken,
      customerId: customer.id,
      customerName: customer.name,
      customerWhatsapp: normalizedWa,
      customerEmail: customer.email,
      serviceId: service.id,
      serviceName: service.name,
      serviceSlug: service.slug,
      productId: product.id,
      productName: product.name,
      targetData: cleanTarget,
      targetSummary: summary,
      waMessage,
      sellingPrice,
      adminFee,
      costPrice,
      totalAmount,
      paymentStatus: 'UNPAID' as const,
      status: 'MENUNGGU_KONFIRMASI' as const,
      expiresAt,
      createdAt: now,
      updatedAt: now,
    };

    db.orders.unshift(newOrder);
    db.verifications.unshift({
      id: `ver-${crypto.randomBytes(5).toString('hex')}`,
      orderId,
      orderCode,
      customerName: customer.name,
      customerWhatsapp: normalizedWa,
      totalAmount,
      status: 'PENDING',
      createdAt: now,
      updatedAt: now,
    });
    db.orderLogs.unshift({
      id: `ol-${crypto.randomBytes(5).toString('hex')}`,
      orderId,
      actor: 'pembeli',
      action: 'ORDER_CREATED',
      detail: `Pesanan dibuat (${service.name} - ${product.name})`,
      createdAt: now,
    });

    saveDb(db);

    const adminWa = normalizeWhatsappId(db.settings.adminWhatsapp);
    const waUrl = `https://wa.me/${adminWa}?text=${encodeURIComponent(waMessage)}`;

    res.status(201).json({
      orderCode,
      orderToken,
      waUrl,
      adminWhatsapp: adminWa,
      order: {
        orderCode: newOrder.orderCode,
        orderToken: newOrder.orderToken,
        serviceName: newOrder.serviceName,
        productName: newOrder.productName,
        targetSummary: newOrder.targetSummary,
        targetData: newOrder.targetData,
        totalAmount: newOrder.totalAmount,
        status: newOrder.status,
        paymentStatus: newOrder.paymentStatus,
        expiresAt: newOrder.expiresAt,
        createdAt: newOrder.createdAt,
        waMessage: newOrder.waMessage,
      },
    });
  });

  app.get('/api/public/orders/:code', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`track-order:${ip}`, 40, 60 * 1000)) {
      res.status(429).json({ error: 'Terlalu banyak permintaan cek pesanan' });
      return;
    }

    const code = sanitizePlainText(req.params.code, 40).toUpperCase();
    const token = sanitizePlainText(String(req.query.t || ''), 120);
    const waRaw = sanitizePlainText(String(req.query.wa || ''), 30);
    const waNorm = normalizeWhatsappId(waRaw);

    const db = getDb();
    const order = db.orders.find((o) => !o.deletedAt && o.orderCode.toUpperCase() === code);
    if (!order) {
      res.status(404).json({ error: 'Pesanan tidak ditemukan atau kombinasi tidak cocok' });
      return;
    }

    const tokenMatch = Boolean(token && order.orderToken === token);
    const waMatch = Boolean(waNorm && order.customerWhatsapp === waNorm);
    if (!tokenMatch && !waMatch) {
      res.status(404).json({ error: 'Pesanan tidak ditemukan atau kombinasi tidak cocok' });
      return;
    }

    const adminWa = normalizeWhatsappId(db.settings.adminWhatsapp);
    const waText =
      order.status === 'MENUNGGU_KONFIRMASI' && order.waMessage
        ? order.waMessage
        : `Halo Admin ${db.settings.brandName}, saya ingin menanyakan status pesanan dengan Kode Order: ${order.orderCode}`;
    const waUrl = `https://wa.me/${adminWa}?text=${encodeURIComponent(waText)}`;

    res.json({
      order: {
        orderCode: order.orderCode,
        orderToken: order.orderToken,
        serviceName: order.serviceName,
        serviceSlug: order.serviceSlug,
        productName: order.productName,
        targetData: order.targetData,
        targetSummary: order.targetSummary,
        sellingPrice: order.sellingPrice,
        adminFee: order.adminFee,
        totalAmount: order.totalAmount,
        paymentStatus: order.paymentStatus,
        status: order.status,
        serialNumber: order.serialNumber,
        expiresAt: order.expiresAt,
        paidAt: order.paidAt,
        createdAt: order.createdAt,
        customerFirstName: order.customerName.split(' ')[0],
        waMessage: order.waMessage,
      },
      waUrl,
      adminWhatsapp: adminWa,
    });
  });

  // ═════════════════════════════════════════════
  // ZONA ADMIN RAHASIA (URL DARI ENV ADMIN_LOGIN_PATH)
  // ═════════════════════════════════════════════
  const adminApiBase = `/api${ADMIN_LOGIN_PATH}`;

  // Return 404 for common guessed admin endpoints
  app.all(['/api/admin*', '/api/login*', '/api/dashboard*'], (_req, res) => {
    res.status(404).json({ error: 'Not Found' });
  });

  app.get(`${adminApiBase}/auth-status`, (_req, res) => {
    res.json(getAuthStatus());
  });

  app.post(`${adminApiBase}/session`, (req, res) => {
    const email = sanitizePlainText(req.body?.email, 120);
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const isInitialClaim = Boolean(req.body?.isInitialClaim);

    const result = attemptAdminLogin(req.ip || 'unknown', email, passcode, isInitialClaim);
    if (!result.ok) {
      // Generic 404 on invalid/unauthorized login attempt
      res.status(404).json({ error: 'Not Found' });
      return;
    }
    recordAdminActivity(result.admin.email, 'ADMIN_LOGIN', 'Admin', result.admin.email);
    res.json({ token: result.token, admin: result.admin });
  });

  app.post(`${adminApiBase}/logout`, (req, res) => {
    const authHeader = req.get('authorization');
    if (authHeader?.startsWith('Bearer ')) {
      const session = verifyAdminToken(authHeader.slice(7));
      if (session) {
        recordAdminActivity(session.email, 'ADMIN_LOGOUT', 'Admin', session.email);
      }
    }
    res.json({ ok: true });
  });

  app.get(`${adminApiBase}/me`, requireAdminAuth, (req, res) => {
    res.json({ admin: (req as AdminReq).adminSession });
  });

  app.get(`${adminApiBase}/dashboard`, requireAdminAuth, (_req, res) => {
    const db = getDb();
    const activeOrders = db.orders.filter((o) => !o.deletedAt);
    const activeCustomers = db.customers.filter((c) => !c.deletedAt);
    const activeVerifications = db.verifications.filter((v) => !v.deletedAt);

    // Enrich customer counts
    const customersEnriched = activeCustomers.map((c) => {
      const custOrders = activeOrders.filter((o) => o.customerId === c.id);
      const totalSpend = custOrders
        .filter((o) => o.status === 'SUKSES')
        .reduce((acc, o) => acc + o.totalAmount, 0);
      return {
        ...c,
        orderCount: custOrders.length,
        totalSpend,
      };
    });

    const soldMap = getServiceSoldMap(db);

    res.json({
      categories: db.categories,
      services: db.services.map((s) => ({ ...s, soldCount: soldMap[s.id] || 0 })),
      products: db.products,
      paymentAccounts: db.paymentAccounts,
      customers: customersEnriched,
      orders: activeOrders,
      orderLogs: db.orderLogs,
      verifications: activeVerifications,
      banners: db.banners,
      articles: db.articles,
      settings: db.settings,
      admins: db.admins,
      adminActivityLogs: db.adminActivityLogs.slice(0, 80),
    });
  });

  // ── Categories CRUD ──
  app.post(`${adminApiBase}/categories`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const item = {
      id: `cat-${crypto.randomBytes(4).toString('hex')}`,
      name: sanitizePlainText(req.body.name, 60),
      slug: sanitizePlainText(req.body.slug, 60).toLowerCase(),
      parentId: req.body.parentId || null,
      iconKey: sanitizePlainText(req.body.iconKey || 'gamepad', 30),
      iconColor: sanitizePlainText(req.body.iconColor || '#00B2FF', 20),
      showInMenu: Boolean(req.body.showInMenu ?? true),
      sortOrder: Number(req.body.sortOrder || 0),
      status: req.body.status === 'INACTIVE' ? ('INACTIVE' as const) : ('ACTIVE' as const),
    };
    db.categories.push(item);
    saveDb(db);
    recordAdminActivity((req as AdminReq).adminSession.email, 'CREATE', 'Category', item.id, null, item);
    res.status(201).json(item);
  });

  app.put(`${adminApiBase}/categories/:id`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const idx = db.categories.findIndex((c) => c.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Kategori tidak ditemukan' });
    const before = { ...db.categories[idx] };
    db.categories[idx] = {
      ...db.categories[idx],
      name: sanitizePlainText(req.body.name ?? before.name, 60),
      slug: sanitizePlainText(req.body.slug ?? before.slug, 60).toLowerCase(),
      parentId: req.body.parentId !== undefined ? req.body.parentId : before.parentId,
      iconKey: sanitizePlainText(req.body.iconKey ?? before.iconKey, 30),
      iconColor: sanitizePlainText(req.body.iconColor ?? before.iconColor, 20),
      showInMenu: req.body.showInMenu !== undefined ? Boolean(req.body.showInMenu) : before.showInMenu,
      sortOrder: req.body.sortOrder !== undefined ? Number(req.body.sortOrder) : before.sortOrder,
      status: req.body.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    };
    saveDb(db);
    recordAdminActivity((req as AdminReq).adminSession.email, 'UPDATE', 'Category', req.params.id, before, db.categories[idx]);
    res.json(db.categories[idx]);
  });

  app.delete(`${adminApiBase}/categories/:id`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const before = db.categories.find((c) => c.id === req.params.id);
    db.categories = db.categories.filter((c) => c.id !== req.params.id);
    saveDb(db);
    recordAdminActivity((req as AdminReq).adminSession.email, 'DELETE', 'Category', req.params.id, before, null);
    res.json({ ok: true });
  });

  // ── Services CRUD (termasuk Form Builder Syarat & Number Prefixes) ──
  app.post(`${adminApiBase}/services`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const item = {
      id: `srv-${crypto.randomBytes(4).toString('hex')}`,
      name: sanitizePlainText(req.body.name, 80),
      slug: sanitizePlainText(req.body.slug, 80).toLowerCase(),
      categoryId: String(req.body.categoryId || db.categories[0]?.id),
      type: req.body.type === 'PASCABAYAR' ? ('PASCABAYAR' as const) : ('PRABAYAR' as const),
      isPulsaOperator: Boolean(req.body.isPulsaOperator),
      supportsCheckId: Boolean(req.body.supportsCheckId),
      iconKey: sanitizePlainText(req.body.iconKey || 'gamepad', 30),
      imageUrl: req.body.imageUrl ? sanitizePlainText(req.body.imageUrl, 250) : undefined,
      accentColor: sanitizePlainText(req.body.accentColor || '#00B2FF', 20),
      featuredOrder: req.body.featuredOrder ? Number(req.body.featuredOrder) : null,
      popularPanelGroup: req.body.popularPanelGroup || null,
      description: sanitizePlainText(req.body.description || '', 800),
      howToFindId: sanitizePlainText(req.body.howToFindId || '', 600),
      fieldConfig: Array.isArray(req.body.fieldConfig) ? req.body.fieldConfig : [],
      numberPrefixes: Array.isArray(req.body.numberPrefixes) ? req.body.numberPrefixes : [],
      status: req.body.status === 'INACTIVE' ? ('INACTIVE' as const) : ('ACTIVE' as const),
    };
    db.services.push(item);
    saveDb(db);
    recordAdminActivity((req as AdminReq).adminSession.email, 'CREATE', 'Service', item.id, null, item);
    res.status(201).json(item);
  });

  app.put(`${adminApiBase}/services/:id`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const idx = db.services.findIndex((s) => s.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Layanan tidak ditemukan' });
    const before = { ...db.services[idx] };
    db.services[idx] = {
      ...before,
      ...req.body,
      id: before.id,
      name: sanitizePlainText(req.body.name ?? before.name, 80),
      slug: sanitizePlainText(req.body.slug ?? before.slug, 80).toLowerCase(),
      description: sanitizePlainText(req.body.description ?? before.description, 800),
      howToFindId: req.body.howToFindId !== undefined ? sanitizePlainText(req.body.howToFindId, 600) : before.howToFindId,
    };
    saveDb(db);
    recordAdminActivity((req as AdminReq).adminSession.email, 'UPDATE', 'Service', req.params.id, before, db.services[idx]);
    res.json(db.services[idx]);
  });

  app.delete(`${adminApiBase}/services/:id`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const before = db.services.find((s) => s.id === req.params.id);
    db.services = db.services.filter((s) => s.id !== req.params.id);
    saveDb(db);
    recordAdminActivity((req as AdminReq).adminSession.email, 'DELETE', 'Service', req.params.id, before, null);
    res.json({ ok: true });
  });

  // ── Products CRUD + Bulk Margin + Supplier Sync ──
  app.post(`${adminApiBase}/products`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const costPrice = Number(req.body.costPrice || 0);
    const marginType = req.body.marginType === 'PERCENT' ? ('PERCENT' as const) : ('NOMINAL' as const);
    const marginValue = Number(req.body.marginValue || 0);
    const sellingPrice = computeSellingPrice(costPrice, marginType, marginValue);

    const item = {
      id: `prod-${crypto.randomBytes(4).toString('hex')}`,
      serviceId: String(req.body.serviceId),
      name: sanitizePlainText(req.body.name, 80),
      group: sanitizePlainText(req.body.group || 'Umum', 50),
      description: sanitizePlainText(req.body.description || '', 200),
      validity: sanitizePlainText(req.body.validity || '', 40),
      supplierSku: sanitizePlainText(req.body.supplierSku || '', 40),
      costPrice,
      marginType,
      marginValue,
      sellingPrice,
      adminFee: Number(req.body.adminFee || 0),
      status: req.body.status || 'ACTIVE',
      sortOrder: Number(req.body.sortOrder || 0),
      extraFieldConfig: Array.isArray(req.body.extraFieldConfig) ? req.body.extraFieldConfig : undefined,
    };
    db.products.push(item);
    saveDb(db);
    recordAdminActivity((req as AdminReq).adminSession.email, 'CREATE', 'Product', item.id, null, item);
    res.status(201).json(item);
  });

  app.put(`${adminApiBase}/products/:id`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const idx = db.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Produk tidak ditemukan' });
    const before = { ...db.products[idx] };
    const costPrice = req.body.costPrice !== undefined ? Number(req.body.costPrice) : before.costPrice;
    const marginType = req.body.marginType || before.marginType;
    const marginValue = req.body.marginValue !== undefined ? Number(req.body.marginValue) : before.marginValue;
    const sellingPrice = computeSellingPrice(costPrice, marginType, marginValue);

    db.products[idx] = {
      ...before,
      ...req.body,
      id: before.id,
      costPrice,
      marginType,
      marginValue,
      sellingPrice,
    };
    saveDb(db);
    recordAdminActivity((req as AdminReq).adminSession.email, 'UPDATE', 'Product', req.params.id, before, db.products[idx]);
    res.json(db.products[idx]);
  });

  app.delete(`${adminApiBase}/products/:id`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const before = db.products.find((p) => p.id === req.params.id);
    db.products = db.products.filter((p) => p.id !== req.params.id);
    saveDb(db);
    recordAdminActivity((req as AdminReq).adminSession.email, 'DELETE', 'Product', req.params.id, before, null);
    res.json({ ok: true });
  });

  app.post(`${adminApiBase}/products/sync-supplier`, requireAdminAuth, async (req, res) => {
    const db = getDb();
    const result = await ProviderService.syncProductsFromSupplier(db);
    saveDb(db);
    recordAdminActivity((req as AdminReq).adminSession.email, 'SYNC_SUPPLIER', 'Product', 'all', null, result);
    res.json(result);
  });

  app.post(`${adminApiBase}/products/bulk-margin`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const { serviceId, marginType, marginValue } = req.body;
    let updated = 0;
    for (const p of db.products) {
      if (!serviceId || p.serviceId === serviceId) {
        p.marginType = marginType === 'PERCENT' ? 'PERCENT' : 'NOMINAL';
        p.marginValue = Number(marginValue || 0);
        if (p.costPrice > 0) {
          p.sellingPrice = computeSellingPrice(p.costPrice, p.marginType, p.marginValue);
        }
        updated += 1;
      }
    }
    saveDb(db);
    recordAdminActivity((req as AdminReq).adminSession.email, 'BULK_MARGIN', 'Product', serviceId || 'all', null, { updated, marginType, marginValue });
    res.json({ updated });
  });

  // ── Payment Accounts CRUD ──
  app.post(`${adminApiBase}/payment-accounts`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const item = {
      id: `pay-${crypto.randomBytes(4).toString('hex')}`,
      bankName: sanitizePlainText(req.body.bankName, 60),
      accountNumber: sanitizePlainText(req.body.accountNumber, 40),
      accountHolder: sanitizePlainText(req.body.accountHolder, 80),
      qrisImageUrl: req.body.qrisImageUrl ? sanitizePlainText(req.body.qrisImageUrl, 250) : undefined,
      sortOrder: Number(req.body.sortOrder || 0),
      status: req.body.status === 'INACTIVE' ? ('INACTIVE' as const) : ('ACTIVE' as const),
    };
    db.paymentAccounts.push(item);
    saveDb(db);
    recordAdminActivity((req as AdminReq).adminSession.email, 'CREATE', 'PaymentAccount', item.id, null, item);
    res.status(201).json(item);
  });

  app.put(`${adminApiBase}/payment-accounts/:id`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const idx = db.paymentAccounts.findIndex((p) => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Rekening tidak ditemukan' });
    const before = { ...db.paymentAccounts[idx] };
    db.paymentAccounts[idx] = { ...before, ...req.body, id: before.id };
    saveDb(db);
    recordAdminActivity((req as AdminReq).adminSession.email, 'UPDATE', 'PaymentAccount', req.params.id, before, db.paymentAccounts[idx]);
    res.json(db.paymentAccounts[idx]);
  });

  app.delete(`${adminApiBase}/payment-accounts/:id`, requireAdminAuth, (req, res) => {
    const db = getDb();
    db.paymentAccounts = db.paymentAccounts.filter((p) => p.id !== req.params.id);
    saveDb(db);
    recordAdminActivity((req as AdminReq).adminSession.email, 'DELETE', 'PaymentAccount', req.params.id);
    res.json({ ok: true });
  });

  // ── Orders & Supplier Actions ──
  app.post(`${adminApiBase}/orders/:id/action`, requireAdminAuth, async (req, res) => {
    const db = getDb();
    const order = db.orders.find((o) => o.id === req.params.id && !o.deletedAt);
    if (!order) return res.status(404).json({ error: 'Order tidak ditemukan' });

    const adminEmail = (req as AdminReq).adminSession.email;
    const action = String(req.body.action || '');
    const now = new Date().toISOString();
    let waLink: string | undefined;

    if (action === 'mark_paid') {
      order.paymentStatus = 'PAID';
      order.status = 'DIBAYAR';
      order.paidAt = now;
      const ver = db.verifications.find((v) => v.orderId === order.id && !v.deletedAt);
      if (ver) {
        ver.status = 'APPROVED';
        ver.verifiedByAdminEmail = adminEmail;
        ver.verifiedAt = now;
        ver.amountReceived = order.totalAmount;
      }
      db.orderLogs.unshift({
        id: `ol-${crypto.randomBytes(5).toString('hex')}`,
        orderId: order.id,
        actor: adminEmail,
        action: 'MARK_PAID',
        detail: 'Admin menandai pesanan telah dibayar',
        createdAt: now,
      });
    } else if (action === 'process_supplier' || action === 'retry_supplier') {
      if (order.paymentStatus !== 'PAID') {
        return res.status(400).json({ error: 'Order harus berstatus DIBAYAR sebelum diproses ke supplier' });
      }
      const resSup = await ProviderService.executeTopup(order, db);
      order.supplierRef = resSup.supplierRef;
      order.status = resSup.status;
      order.serialNumber = resSup.serialNumber;
      db.orderLogs.unshift({
        id: `ol-${crypto.randomBytes(5).toString('hex')}`,
        orderId: order.id,
        actor: adminEmail,
        action: 'SUPPLIER_EXEC',
        detail: `Diproses ke supplier (${resSup.supplierRef}). Status: ${resSup.status}`,
        createdAt: now,
      });
    } else if (action === 'mark_failed_refund') {
      order.status = 'PERLU_REFUND';
      db.orderLogs.unshift({
        id: `ol-${crypto.randomBytes(5).toString('hex')}`,
        orderId: order.id,
        actor: adminEmail,
        action: 'MARK_PERLU_REFUND',
        detail: 'Transaksi ditandai gagal dan memerlukan refund ke pembeli',
        createdAt: now,
      });
    } else if (action === 'mark_refunded') {
      order.status = 'REFUND_SELESAI';
      order.paymentStatus = 'REFUNDED';
      db.orderLogs.unshift({
        id: `ol-${crypto.randomBytes(5).toString('hex')}`,
        orderId: order.id,
        actor: adminEmail,
        action: 'REFUND_SELESAI',
        detail: 'Dana telah dikembalikan manual ke pembeli',
        createdAt: now,
      });
    } else if (action === 'cancel') {
      order.status = 'DIBATALKAN';
      db.orderLogs.unshift({
        id: `ol-${crypto.randomBytes(5).toString('hex')}`,
        orderId: order.id,
        actor: adminEmail,
        action: 'CANCELLED',
        detail: 'Pesanan dibatalkan oleh admin',
        createdAt: now,
      });
    } else if (action === 'send_payment_instruction') {
      const msg = renderWaTemplate(db.settings.waPaymentInstructionTemplate, buildReceiptVars(order, db));
      waLink = `https://wa.me/${order.customerWhatsapp}?text=${encodeURIComponent(msg)}`;
    } else if (action === 'send_receipt') {
      const msg = renderWaTemplate(db.settings.waReceiptTemplate, buildReceiptVars(order, db));
      waLink = `https://wa.me/${order.customerWhatsapp}?text=${encodeURIComponent(msg)}`;
    }

    order.updatedAt = now;
    saveDb(db);
    recordAdminActivity(adminEmail, `ORDER_${action.toUpperCase()}`, 'Order', order.id, null, { status: order.status });
    res.json({ order, waLink });
  });

  // ── Payment Verifications CRUD ──
  app.post(`${adminApiBase}/verifications/:id/approve`, requireAdminAuth, async (req, res) => {
    const db = getDb();
    const ver = db.verifications.find((v) => v.id === req.params.id && !v.deletedAt);
    if (!ver) return res.status(404).json({ error: 'Data verifikasi tidak ditemukan' });
    const order = db.orders.find((o) => o.id === ver.orderId && !o.deletedAt);
    if (!order) return res.status(404).json({ error: 'Order terkait tidak ditemukan' });

    const adminEmail = (req as AdminReq).adminSession.email;
    const now = new Date().toISOString();

    ver.status = 'APPROVED';
    ver.amountReceived = Number(req.body.amountReceived || order.totalAmount);
    ver.paymentMethod = sanitizePlainText(req.body.paymentMethod || 'Transfer Bank', 60);
    ver.proofNote = sanitizePlainText(req.body.proofNote || '', 300);
    ver.proofUrl = req.body.proofUrl ? sanitizePlainText(req.body.proofUrl, 300) : ver.proofUrl;
    ver.verifiedByAdminEmail = adminEmail;
    ver.verifiedAt = now;
    ver.updatedAt = now;

    order.paymentStatus = 'PAID';
    order.status = 'DIBAYAR';
    order.paidAt = now;
    order.updatedAt = now;

    db.orderLogs.unshift({
      id: `ol-${crypto.randomBytes(5).toString('hex')}`,
      orderId: order.id,
      actor: adminEmail,
      action: 'VERIFICATION_APPROVED',
      detail: `Pembayaran ${formatRupiah(ver.amountReceived)} disetujui (${ver.paymentMethod})`,
      createdAt: now,
    });

    if (db.settings.autoProcessAfterApprove) {
      const resSup = await ProviderService.executeTopup(order, db);
      order.supplierRef = resSup.supplierRef;
      order.status = resSup.status;
      order.serialNumber = resSup.serialNumber;
      db.orderLogs.unshift({
        id: `ol-${crypto.randomBytes(5).toString('hex')}`,
        orderId: order.id,
        actor: 'sistem',
        action: 'AUTO_SUPPLIER_EXEC',
        detail: `Otomatis diproses ke supplier (${resSup.supplierRef}) → ${resSup.status}`,
        createdAt: now,
      });
    }

    saveDb(db);
    recordAdminActivity(adminEmail, 'APPROVE_VERIFICATION', 'PaymentVerification', ver.id, null, ver);
    res.json({ verification: ver, order });
  });

  app.post(`${adminApiBase}/verifications/:id/reject`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const ver = db.verifications.find((v) => v.id === req.params.id && !v.deletedAt);
    if (!ver) return res.status(404).json({ error: 'Data verifikasi tidak ditemukan' });
    const reason = sanitizePlainText(req.body.rejectReason, 240);
    if (!reason) return res.status(400).json({ error: 'Alasan penolakan wajib diisi' });

    const adminEmail = (req as AdminReq).adminSession.email;
    const now = new Date().toISOString();

    ver.status = 'REJECTED';
    ver.rejectReason = reason;
    ver.verifiedByAdminEmail = adminEmail;
    ver.verifiedAt = now;
    ver.updatedAt = now;

    const order = db.orders.find((o) => o.id === ver.orderId);
    if (order) {
      order.status = 'DIBATALKAN';
      order.updatedAt = now;
      db.orderLogs.unshift({
        id: `ol-${crypto.randomBytes(5).toString('hex')}`,
        orderId: order.id,
        actor: adminEmail,
        action: 'VERIFICATION_REJECTED',
        detail: `Verifikasi ditolak: ${reason}`,
        createdAt: now,
      });
    }

    saveDb(db);
    recordAdminActivity(adminEmail, 'REJECT_VERIFICATION', 'PaymentVerification', ver.id, null, ver);
    res.json({ verification: ver });
  });

  app.put(`${adminApiBase}/verifications/:id`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const ver = db.verifications.find((v) => v.id === req.params.id && !v.deletedAt);
    if (!ver) return res.status(404).json({ error: 'Data tidak ditemukan' });
    ver.proofNote = sanitizePlainText(req.body.proofNote ?? ver.proofNote ?? '', 300);
    ver.paymentMethod = sanitizePlainText(req.body.paymentMethod ?? ver.paymentMethod ?? '', 60);
    if (req.body.amountReceived !== undefined) ver.amountReceived = Number(req.body.amountReceived);
    ver.updatedAt = new Date().toISOString();
    saveDb(db);
    recordAdminActivity((req as AdminReq).adminSession.email, 'UPDATE', 'PaymentVerification', ver.id, null, ver);
    res.json(ver);
  });

  app.delete(`${adminApiBase}/verifications/:id`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const ver = db.verifications.find((v) => v.id === req.params.id);
    if (!ver) return res.status(404).json({ error: 'Data tidak ditemukan' });
    ver.deletedAt = new Date().toISOString();
    saveDb(db);
    recordAdminActivity((req as AdminReq).adminSession.email, 'SOFT_DELETE', 'PaymentVerification', ver.id);
    res.json({ ok: true });
  });

  // ── Customers CRUD ──
  app.post(`${adminApiBase}/customers`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const wa = normalizeWhatsappId(String(req.body.whatsapp || ''));
    if (!/^628\d{7,12}$/.test(wa)) {
      return res.status(400).json({ error: 'Format nomor WhatsApp tidak valid' });
    }
    if (db.customers.some((c) => !c.deletedAt && c.whatsapp === wa)) {
      return res.status(400).json({ error: 'Nomor WhatsApp pelanggan sudah terdaftar' });
    }
    const now = new Date().toISOString();
    const cust = {
      id: `cust-${crypto.randomBytes(5).toString('hex')}`,
      name: sanitizePlainText(req.body.name, 80),
      whatsapp: wa,
      email: req.body.email ? sanitizePlainText(req.body.email, 100) : undefined,
      notes: req.body.notes ? sanitizePlainText(req.body.notes, 300) : undefined,
      status: req.body.status === 'BLOCKED' ? ('BLOCKED' as const) : ('ACTIVE' as const),
      verificationStatus:
        req.body.verificationStatus === 'VERIFIED' ? ('VERIFIED' as const) : ('UNVERIFIED' as const),
      createdAt: now,
      updatedAt: now,
    };
    db.customers.unshift(cust);
    saveDb(db);
    recordAdminActivity((req as AdminReq).adminSession.email, 'CREATE', 'Customer', cust.id, null, cust);
    res.status(201).json(cust);
  });

  app.put(`${adminApiBase}/customers/:id`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const idx = db.customers.findIndex((c) => c.id === req.params.id && !c.deletedAt);
    if (idx === -1) return res.status(404).json({ error: 'Pelanggan tidak ditemukan' });
    const before = { ...db.customers[idx] };
    const now = new Date().toISOString();
    const verStatus = req.body.verificationStatus ?? before.verificationStatus;

    db.customers[idx] = {
      ...before,
      name: sanitizePlainText(req.body.name ?? before.name, 80),
      email: req.body.email !== undefined ? sanitizePlainText(req.body.email, 100) : before.email,
      notes: req.body.notes !== undefined ? sanitizePlainText(req.body.notes, 300) : before.notes,
      status: req.body.status === 'BLOCKED' ? 'BLOCKED' : 'ACTIVE',
      verificationStatus: verStatus === 'VERIFIED' ? 'VERIFIED' : 'UNVERIFIED',
      verifiedByAdminId:
        verStatus === 'VERIFIED' ? (req as AdminReq).adminSession.email : before.verifiedByAdminId,
      verifiedAt: verStatus === 'VERIFIED' && before.verificationStatus !== 'VERIFIED' ? now : before.verifiedAt,
      updatedAt: now,
    };
    saveDb(db);
    recordAdminActivity((req as AdminReq).adminSession.email, 'UPDATE', 'Customer', req.params.id, before, db.customers[idx]);
    res.json(db.customers[idx]);
  });

  app.delete(`${adminApiBase}/customers/:id`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const cust = db.customers.find((c) => c.id === req.params.id);
    if (!cust) return res.status(404).json({ error: 'Pelanggan tidak ditemukan' });
    cust.deletedAt = new Date().toISOString();
    saveDb(db);
    recordAdminActivity((req as AdminReq).adminSession.email, 'SOFT_DELETE', 'Customer', cust.id);
    res.json({ ok: true });
  });

  // ── Banners & Articles CRUD ──
  app.post(`${adminApiBase}/banners`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const item = {
      id: `ban-${crypto.randomBytes(4).toString('hex')}`,
      imageUrl: sanitizePlainText(req.body.imageUrl, 300),
      title: sanitizePlainText(req.body.title, 120),
      subtitle: sanitizePlainText(req.body.subtitle || '', 240),
      linkSlug: sanitizePlainText(req.body.linkSlug || '/', 120),
      sortOrder: Number(req.body.sortOrder || 0),
      status: req.body.status === 'INACTIVE' ? ('INACTIVE' as const) : ('ACTIVE' as const),
    };
    db.banners.push(item);
    saveDb(db);
    res.status(201).json(item);
  });

  app.put(`${adminApiBase}/banners/:id`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const idx = db.banners.findIndex((b) => b.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Banner tidak ditemukan' });
    db.banners[idx] = { ...db.banners[idx], ...req.body, id: db.banners[idx].id };
    saveDb(db);
    res.json(db.banners[idx]);
  });

  app.delete(`${adminApiBase}/banners/:id`, requireAdminAuth, (req, res) => {
    const db = getDb();
    db.banners = db.banners.filter((b) => b.id !== req.params.id);
    saveDb(db);
    res.json({ ok: true });
  });

  app.post(`${adminApiBase}/articles`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const item = {
      id: `art-${crypto.randomBytes(4).toString('hex')}`,
      title: sanitizePlainText(req.body.title, 120),
      slug: sanitizePlainText(req.body.slug, 120).toLowerCase(),
      excerpt: sanitizePlainText(req.body.excerpt || '', 260),
      body: sanitizePlainText(req.body.body || '', 4000),
      status: req.body.status === 'INACTIVE' ? ('INACTIVE' as const) : ('ACTIVE' as const),
      createdAt: new Date().toISOString(),
    };
    db.articles.unshift(item);
    saveDb(db);
    res.status(201).json(item);
  });

  app.put(`${adminApiBase}/articles/:id`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const idx = db.articles.findIndex((a) => a.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Artikel tidak ditemukan' });
    db.articles[idx] = { ...db.articles[idx], ...req.body, id: db.articles[idx].id };
    saveDb(db);
    res.json(db.articles[idx]);
  });

  app.delete(`${adminApiBase}/articles/:id`, requireAdminAuth, (req, res) => {
    const db = getDb();
    db.articles = db.articles.filter((a) => a.id !== req.params.id);
    saveDb(db);
    res.json({ ok: true });
  });

  // ── Settings & Admin Allowlist ──
  app.put(`${adminApiBase}/settings`, requireAdminAuth, (req, res) => {
    const db = getDb();
    const before = { ...db.settings };
    const nextAdminWa = req.body.adminWhatsapp
      ? normalizeWhatsappId(String(req.body.adminWhatsapp))
      : before.adminWhatsapp;

    db.settings = {
      ...before,
      brandName: sanitizePlainText(req.body.brandName ?? before.brandName, 50),
      adminWhatsapp: nextAdminWa,
      topbarNote: sanitizePlainText(req.body.topbarNote ?? before.topbarNote, 160),
      footerCopyright: sanitizePlainText(req.body.footerCopyright ?? before.footerCopyright, 120),
      orderExpireMinutes: Number(req.body.orderExpireMinutes ?? before.orderExpireMinutes),
      waOrderTemplate: String(req.body.waOrderTemplate ?? before.waOrderTemplate).slice(0, 1200),
      waPaymentInstructionTemplate: String(
        req.body.waPaymentInstructionTemplate ?? before.waPaymentInstructionTemplate
      ).slice(0, 1200),
      waReceiptTemplate: String(req.body.waReceiptTemplate ?? before.waReceiptTemplate).slice(0, 1200),
      defaultMarginType: req.body.defaultMarginType === 'PERCENT' ? 'PERCENT' : 'NOMINAL',
      defaultMarginValue: Number(req.body.defaultMarginValue ?? before.defaultMarginValue),
      minSupplierBalanceAlert: Number(
        req.body.minSupplierBalanceAlert ?? before.minSupplierBalanceAlert
      ),
      supplierSandboxMode:
        req.body.supplierSandboxMode !== undefined
          ? Boolean(req.body.supplierSandboxMode)
          : before.supplierSandboxMode,
      autoProcessAfterApprove:
        req.body.autoProcessAfterApprove !== undefined
          ? Boolean(req.body.autoProcessAfterApprove)
          : before.autoProcessAfterApprove,
    };
    saveDb(db);
    recordAdminActivity((req as AdminReq).adminSession.email, 'UPDATE_SETTINGS', 'Setting', 'global', before, db.settings);
    res.json(db.settings);
  });

  app.post(`${adminApiBase}/admins`, requireAdminAuth, (req, res) => {
    const session = (req as AdminReq).adminSession;
    if (session.role !== 'SUPERADMIN') {
      return res.status(403).json({ error: 'Hanya SUPERADMIN yang dapat mengelola akun admin' });
    }
    const email = sanitizePlainText(req.body.email, 120).toLowerCase();
    if (!email || !email.includes('@')) return res.status(400).json({ error: 'Email tidak valid' });
    const db = getDb();
    if (db.admins.some((a) => a.email.toLowerCase() === email)) {
      return res.status(400).json({ error: 'Email admin sudah ada' });
    }
    const item = {
      id: `adm-${crypto.randomBytes(4).toString('hex')}`,
      email,
      name: sanitizePlainText(req.body.name || email.split('@')[0], 60),
      role: req.body.role === 'SUPERADMIN' ? ('SUPERADMIN' as const) : ('ADMIN' as const),
      active: true,
      lastLoginAt: null,
    };
    db.admins.push(item);
    saveDb(db);
    recordAdminActivity(session.email, 'ADD_ADMIN', 'Admin', item.id, null, item);
    res.status(201).json(item);
  });

  app.patch(`${adminApiBase}/admins/:id`, requireAdminAuth, (req, res) => {
    const session = (req as AdminReq).adminSession;
    if (session.role !== 'SUPERADMIN') {
      return res.status(403).json({ error: 'Hanya SUPERADMIN yang dapat mengelola akun admin' });
    }
    const db = getDb();
    const adm = db.admins.find((a) => a.id === req.params.id);
    if (!adm) return res.status(404).json({ error: 'Admin tidak ditemukan' });
    adm.active = Boolean(req.body.active);
    saveDb(db);
    recordAdminActivity(session.email, 'TOGGLE_ADMIN', 'Admin', adm.id, null, adm);
    res.json(adm);
  });

  // ═════════════════════════════════════════════
  // INTERNAL CRON & DIGIFLAZZ WEBHOOK
  // ═════════════════════════════════════════════
  app.post('/api/internal/cron/:job', async (req, res) => {
    const secret = process.env.CRON_SECRET;
    const auth = req.get('authorization');
    if (!secret || auth !== `Bearer ${secret}`) {
      res.status(404).json({ error: 'Not Found' });
      return;
    }
    const db = getDb();
    const job = req.params.job;
    if (job === 'sync-products') {
      const result = await ProviderService.syncProductsFromSupplier(db);
      saveDb(db);
      res.json(result);
      return;
    }
    if (job === 'expire-orders') {
      const nowMs = Date.now();
      let expired = 0;
      for (const o of db.orders) {
        if (o.status === 'MENUNGGU_KONFIRMASI' && new Date(o.expiresAt).getTime() < nowMs) {
          o.status = 'EXPIRED';
          expired += 1;
        }
      }
      saveDb(db);
      res.json({ expired });
      return;
    }
    if (job === 'check-pending') {
      res.json({ checked: db.orders.filter((o) => o.status === 'DIPROSES').length });
      return;
    }
    res.status(404).json({ error: 'Not Found' });
  });

  app.post('/api/webhooks/digiflazz', (req, res) => {
    const secret = process.env.DIGIFLAZZ_WEBHOOK_SECRET;
    if (secret) {
      const sig = req.get('x-hub-signature') || '';
      const expected =
        'sha1=' +
        crypto.createHmac('sha1', secret).update(JSON.stringify(req.body)).digest('hex');
      if (sig !== expected) {
        res.status(401).json({ error: 'Invalid signature' });
        return;
      }
    }
    const data = req.body?.data;
    if (!data?.ref_id) {
      res.json({ ok: true });
      return;
    }
    const db = getDb();
    const order = db.orders.find((o) => o.supplierRef === data.ref_id);
    if (order && order.status !== 'SUKSES') {
      const nextStatus: OrderStatus =
        data.status === 'Sukses'
          ? 'SUKSES'
          : order.paymentStatus === 'PAID'
          ? 'PERLU_REFUND'
          : 'GAGAL';
      order.status = nextStatus;
      if (data.sn) order.serialNumber = String(data.sn);
      order.updatedAt = new Date().toISOString();
      saveDb(db);
    }
    res.json({ ok: true });
  });

  // ── Frontend Mounting (Vite Dev or Static Prod) ──
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PAY-GO running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
