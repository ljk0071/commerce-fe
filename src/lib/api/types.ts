import type { UiPage } from "@/lib/paging";
import type { components } from "./schema";

type Schemas = components["schemas"];

export type Money = Schemas["Money"];
export type Image = Schemas["Image"];
export type Category = Schemas["CategoryResponse"];
export type ProductSort = Schemas["ProductSort"];
export type StockStatus = Schemas["StockStatus"];
export type ProductSummary = Schemas["ProductSummaryResponse"];
export type ProductDetail = Schemas["ProductDetailResponse"];
export type User = Schemas["UserResponse"];
export type Cart = Schemas["CartResponse"];
export type CartItem = Schemas["CartItemResponse"];
export type ShippingAddress = Schemas["ShippingAddress"];
export type ExpectedCartItem = Schemas["ExpectedCartItem"];
export type PaymentCheckout = Schemas["PaymentCheckoutResponse"];
export type ConfirmPaymentRequest = Schemas["ConfirmPaymentRequest"];
export type PaymentSummary = Schemas["PaymentSummaryResponse"];
export type OrderStatus = Schemas["OrderStatus"];
export type OrderSummary = Schemas["OrderSummaryResponse"];
export type Order = Schemas["OrderResponse"];
export type OrderAction = Order["allowedActions"][number];

export interface ProductQuery {
  category: string | undefined;
  q: string | undefined;
  sort: ProductSort;
  page: UiPage;
}
