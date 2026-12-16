// Deterministic seed data for the mock server: categories, 120 products, the demo user and their past orders.
import { createHash } from 'node:crypto';
import { categoryId, orderId, productId, userId } from './ids.ts';
import type { components } from '../src/lib/api/schema.ts';
import photos from '../src/content/unsplash-photos.json' with { type: 'json' };

type Schemas = components['schemas'];
type Category = Schemas['CategoryResponse'];
type Image = Schemas['Image'];

export type Product = {
  id: string;
  brand: string;
  name: string;
  price: number;
  /** 정가. Only set when the product is on sale; price is then the sale price. */
  listPrice: number | null;
  category: Category;
  description: string;
  images: [Image, ...Image[]];
  stockQuantity: number;
  maxPerOrder: number;
  createdAt: Date;
};
/** A social login user has no password, only the provider account it was created from. */
export type User = { id: string; email: string; name: string; passwordHash: string | null; oauth?: { provider: Schemas['OAuthProvider']; subject: string } };
export type OrderLine = { productId: string; name: string; thumbnail: Image; unitPrice: number; quantity: number };
/** paymentKey is null for seeded payments, which Toss never saw, so cancelling one refunds nothing. */
export type Payment = { paymentKey: string | null; method: string; approvedAt: Date; receiptUrl: string | null };
export type Order = {
  id: string;
  /** The order number's running part (yyyyMMdd-000123), as the backend's order_number_seq gives it. */
  number: number;
  /** The orderId Toss sees. It carries a random suffix: the docs test keys are shared, so a restarted mock must not reuse one. */
  tossOrderId: string;
  userId: string;
  status: Schemas['OrderStatus'];
  createdAt: Date;
  paymentDueAt: Date;
  paidAt: Date | null;
  cancelledAt: Date | null;
  payment: Payment | null;
  lines: [OrderLine, ...OrderLine[]];
  shippingAddress: Schemas['ShippingAddress'];
};
export type Db = { categories: Category[]; products: Product[]; users: User[]; orders: Order[] };

export const PAYMENT_WINDOW_MS = 30 * 60_000;
export const IMAGE_WIDTH = 720;
export const IMAGE_HEIGHT = 900;

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const CATALOG = [
  { slug: 'outer', name: '아우터', items: ['코트', '트렌치코트', '재킷', '패딩', 'MA-1 점퍼'], materials: ['울', '캐시미어', '나일론', '코튼', '가죽'], prices: [79_000, 99_000, 129_000, 159_000, 189_000] },
  { slug: 'top', name: '상의', items: ['셔츠', '니트', '티셔츠', '맨투맨', '후드티'], materials: ['코튼', '린넨', '울', '캐시미어', '모달'], prices: [19_900, 29_900, 39_000, 49_000, 59_000] },
  { slug: 'bottom', name: '하의', items: ['청바지', '슬랙스', '치노 팬츠', '와이드 팬츠', '스커트'], materials: ['데님', '울', '코튼', '린넨', '코듀로이'], prices: [29_900, 39_900, 49_000, 59_000, 69_000] },
  { slug: 'shoes', name: '신발', items: ['스니커즈', '로퍼', '첼시 부츠', '러닝화', '샌들'], materials: ['가죽', '캔버스', '스웨이드', '메쉬', '니트'], prices: [59_000, 79_000, 89_000, 119_000, 139_000] },
  { slug: 'bag', name: '가방', items: ['백팩', '토트백', '크로스백', '에코백', '숄더백'], materials: ['나일론', '가죽', '캔버스', '코튼', '스웨이드'], prices: [29_000, 49_000, 69_000, 99_000, 129_000] },
  { slug: 'accessory', name: '액세서리', items: ['머플러', '비니', '볼캡', '벨트', '장갑'], materials: ['울', '캐시미어', '코튼', '가죽', '니트'], prices: [9_900, 12_900, 15_900, 19_900, 25_000] },
] as const;
const STYLES = ['베이직', '오버핏', '슬림', '클래식', '데일리', '프리미엄', '소프트', '릴렉스'] as const;
/** Made-up labels. None of them is a real brand. */
const BRANDS = ['모노아틀리에', '노스폴드', '하늘스튜디오', '그레이레인', '오브젝트온도', '플레인데일리', '칸나웍스', '숲오브젝트'] as const;
const DISCOUNT_RATES = [10, 15, 20, 25, 30, 40] as const;

/** Unsplash photos picked for each item, four per item, with the color the photo shows. */
type Photo = { id: string; color: string; url: string };
const PHOTOS: Record<string, Photo[]> = photos;

const LIMITED = 120;
const STOCK_OVERRIDES: Record<number, number> = { 4: 9, 9: 0, 12: 10, 18: 3, 33: 1, 47: 5, 52: 0, 61: 2, 76: 7, 90: 4, 97: 0, [LIMITED]: 1 };
const CATALOG_START = new Date('2026-09-01T10:00:00+09:00');
const ORDER_START = new Date('2026-05-10T14:20:00+09:00');
const DEMO_ADDRESS = { recipient: '데모 사용자', phone: '010-1234-5678', postalCode: '06236', address1: '서울특별시 강남구 테헤란로 123', address2: '4층' };

export const hashPassword = (password: string) => createHash('sha256').update(password).digest('hex');

const plus = (date: Date, ms: number) => new Date(date.getTime() + ms);

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** Hotlinks the Unsplash CDN, as the Unsplash API guidelines ask, cropped to the 4:5 frame the storefront uses. */
function productImage(photo: Photo, name: string): Image {
  return { url: `${photo.url}&fit=crop&w=${IMAGE_WIDTH}&h=${IMAGE_HEIGHT}&auto=format&q=75`, alt: `${name} 사진`, width: IMAGE_WIDTH, height: IMAGE_HEIGHT };
}

/** The sale price rounds the 정가 down to 100 won, like a shop would. */
function salePrice(listPrice: number, rate: number): number {
  return Math.floor((listPrice * (100 - rate)) / 100 / 100) * 100;
}

export function seed(): Db {
  const random = mulberry32(20_261_124);
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)]!;
  const categories: Category[] = CATALOG.map((c, i) => ({ id: categoryId(i + 1), slug: c.slug, name: c.name }));

  const products: Product[] = [];
  const names = new Set<string>();
  const used = new Map<string, number>();
  for (let n = 1; n < LIMITED; n++) {
    const index = (n - 1) % CATALOG.length;
    const kind = CATALOG[index]!;
    const item = kind.items[Math.floor((n - 1) / CATALOG.length) % kind.items.length]!;
    const nth = used.get(item) ?? 0;
    used.set(item, nth + 1);
    const photo = PHOTOS[item]![nth]!;
    const material = pick(kind.materials);
    const nameOf = (style: string) => `${style} ${item} ${photo.color}`;
    let name = nameOf(pick(STYLES));
    while (names.has(name)) name = nameOf(pick(STYLES));
    names.add(name);
    const intro = `${material} 소재로 만든 ${item}입니다.`;
    const price = pick(kind.prices);
    const rate = random() < 0.35 ? pick(DISCOUNT_RATES) : null;
    products.push({
      id: productId(n),
      brand: pick(BRANDS),
      name,
      price: rate ? salePrice(price, rate) : price,
      listPrice: rate ? price : null,
      category: categories[index]!,
      description: random() < 0.5 ? intro : `${intro} ${photo.color} 색상이라 어디에나 잘 어울립니다.`,
      images: [productImage(photo, name)],
      stockQuantity: STOCK_OVERRIDES[n] ?? 50 + Math.floor(random() * 151),
      maxPerOrder: random() < 0.5 ? 5 : 10,
      createdAt: plus(CATALOG_START, Math.floor(random() * 60) * DAY),
    });
  }
  const limitedName = '한정판 캐시미어 코트 블랙';
  products.push({
    id: productId(LIMITED),
    brand: BRANDS[0],
    name: limitedName,
    price: 189_000,
    listPrice: null,
    category: categories[0]!,
    description: '한정 수량으로 만든 캐시미어 코트입니다. 다시 생산하지 않습니다.',
    images: [productImage(PHOTOS['코트']!.find((p) => p.color === '블랙')!, limitedName)],
    stockQuantity: STOCK_OVERRIDES[LIMITED]!,
    maxPerOrder: 5,
    createdAt: new Date('2026-11-20T10:00:00+09:00'),
  });

  const regular = products.filter((p) => p.id !== productId(LIMITED));
  const orders: Order[] = [];
  for (let n = 1; n <= 30; n++) {
    const createdAt = n === 15 ? orders[13]!.createdAt : plus(ORDER_START, (n - 1) * 6 * DAY);
    const status: Order['status'] = n % 5 === 0 ? 'CANCELLED' : n >= 28 ? 'PAID' : n >= 24 ? 'SHIPPED' : 'DELIVERED';
    const paid = status !== 'CANCELLED' || n % 10 === 0;
    const paymentDueAt = plus(createdAt, PAYMENT_WINDOW_MS);
    const start = Math.floor(random() * regular.length);
    const lineAt = (k: number): OrderLine => {
      const p = regular[(start + k * 7) % regular.length]!;
      return { productId: p.id, name: p.name, thumbnail: p.images[0], unitPrice: p.price, quantity: 1 + Math.floor(random() * 2) };
    };
    const paidAt = paid ? plus(createdAt, 2 * MINUTE) : null;
    orders.push({
      id: orderId(n),
      number: n,
      tossOrderId: `seed-order-${n}`,
      userId: userId(1),
      status,
      createdAt,
      paymentDueAt,
      paidAt,
      cancelledAt: status !== 'CANCELLED' ? null : paid ? plus(createdAt, DAY) : paymentDueAt,
      payment: paidAt && { paymentKey: null, method: n % 3 === 0 ? '계좌이체' : '카드', approvedAt: paidAt, receiptUrl: null },
      lines: [lineAt(0), ...Array.from({ length: Math.floor(random() * 3) }, (_, k) => lineAt(k + 1))],
      shippingAddress: { ...DEMO_ADDRESS },
    });
  }

  return {
    categories,
    products,
    users: [{ id: userId(1), email: 'demo@example.com', name: '데모 사용자', passwordHash: hashPassword('demo1234!') }],
    orders,
  };
}
