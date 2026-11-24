import type { UiPage } from "@/lib/paging";
import type { components } from "./schema";

type Schemas = components["schemas"];

export type Money = Schemas["Money"];
export type Image = Schemas["Image"];
export type Category = Schemas["Category"];
export type ProductSort = Schemas["ProductSort"];
export type StockStatus = Schemas["StockStatus"];
export type ProductSummary = Schemas["ProductSummary"];
export type ProductDetail = Schemas["ProductDetail"];
export type User = Schemas["User"];
export type Cart = Schemas["Cart"];
export type CartItem = Schemas["CartItem"];
export type ShippingAddress = Schemas["ShippingAddress"];
export type PaymentCheckout = Schemas["PaymentCheckout"];
export type ConfirmPaymentRequest = Schemas["ConfirmPaymentRequest"];
export type PaymentSummary = Schemas["PaymentSummary"];
export type OrderStatus = Schemas["OrderStatus"];
export type OrderSummary = Schemas["OrderSummary"];
export type Order = Schemas["Order"];
export type OrderAction = Order["allowedActions"][number];

export interface ProductQuery {
  category: string | undefined;
  q: string | undefined;
  sort: ProductSort;
  page: UiPage;
}
