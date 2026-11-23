------------------------------ MODULE Checkout ------------------------------
(***************************************************************************)
(* Cart, order, stock, and payment rules of contract/openapi.yaml.         *)
(*                                                                         *)
(* Each server action is one database transaction, so each is one atomic   *)
(* step here. createOrder requests wait in a bag: after a lost response    *)
(* the client sends the same Idempotency-Key again, and the server can     *)
(* receive the copies in any order and at any later time.                  *)
(*                                                                         *)
(* A replay that the contract answers with 200 and no change (payOrder on  *)
(* a PAID order, cancelOrder on a CANCELLED order, setCartItem with the    *)
(* same quantity) is a stutter step. Every TLA+ spec allows stutter steps, *)
(* so those replays need no action of their own.                           *)
(***************************************************************************)
EXTENDS Naturals, Sequences, FiniteSets, Bags

CONSTANTS
    Users,     \* Signed-in users.
    Products,  \* Products. Each starts with Stock units.
    Keys,      \* Idempotency-Key values a client can generate.
    Stock,     \* Initial ProductDetail.stockQuantity of every product.
    MaxQty,    \* ProductDetail.maxPerOrder.
    MaxSends   \* createOrder requests sent in one behavior, retries included.

ASSUME {Stock, MaxQty, MaxSends} \subseteq Nat

VARIABLES
    stock,   \* stock[p]: units of p that no order holds.
    cart,    \* cart[u][p]: quantity of p in the cart of u. 0 means no line.
    orders,  \* Orders in creation order. The index is the order id.
    net,     \* Bag of createOrder requests [user, key] in flight.
    sends    \* createOrder requests sent so far.

vars == <<stock, cart, orders, net, sends>>

Statuses == {"PENDING_PAYMENT", "PAID", "SHIPPED", "DELIVERED", "CANCELLED"}
EmptyCart == [p \in Products |-> 0]
OrderIds == 1..(Cardinality(Users) * Cardinality(Keys))
Order == [user : Users, key : Keys, lines : [Products -> 0..MaxQty], status : Statuses]

-----------------------------------------------------------------------------
(* Cart: setCartItem and removeCartItem.                                   *)

\* PUT /api/v1/cart/items/{productId} sets the quantity. It never adds.
\* A quantity above the stock answers 409 OUT_OF_STOCK and changes nothing.
SetCartItem(u, p, q) ==
    /\ q <= stock[p]
    /\ cart' = [cart EXCEPT ![u][p] = q]
    /\ UNCHANGED <<stock, orders, net, sends>>

\* DELETE /api/v1/cart/items/{productId} answers 200 even without a line.
RemoveCartItem(u, p) ==
    /\ cart' = [cart EXCEPT ![u][p] = 0]
    /\ UNCHANGED <<stock, orders, net, sends>>

-----------------------------------------------------------------------------
(* Orders: createOrder with Idempotency-Key.                               *)

\* The client sends POST /api/v1/orders. A retry after a lost response
\* sends the same key again.
SendCreateOrder(u, k) ==
    /\ sends < MaxSends
    /\ sends' = sends + 1
    /\ net' = net (+) SetToBag({[user |-> u, key |-> k]})
    /\ UNCHANGED <<stock, cart, orders>>

OrdersWithKey(u, k) == {i \in 1..Len(orders) : orders[i].user = u /\ orders[i].key = k}

CanReserve(u) == \A p \in Products : cart[u][p] <= stock[p]

\* The server handles one createOrder request in one transaction: reserve
\* stock, create the order as PENDING_PAYMENT, and empty the cart. When the
\* key already has an order (200, or 422 if the body differs), the cart is
\* empty (409 CART_EMPTY), or a line exceeds the stock (409 OUT_OF_STOCK),
\* the transaction changes nothing.
CreateOrder(m) ==
    /\ net' = net (-) SetToBag({m})
    /\ LET u == m.user IN
       IF OrdersWithKey(u, m.key) = {} /\ cart[u] # EmptyCart /\ CanReserve(u)
       THEN /\ stock' = [p \in Products |-> stock[p] - cart[u][p]]
            /\ orders' = Append(orders, [user |-> u, key |-> m.key,
                                         lines |-> cart[u], status |-> "PENDING_PAYMENT"])
            /\ cart' = [cart EXCEPT ![u] = EmptyCart]
       ELSE UNCHANGED <<stock, cart, orders>>
    /\ UNCHANGED sends

-----------------------------------------------------------------------------
(* Order status: payOrder, cancelOrder, expiry, shipping.                  *)

SetStatus(i, s) == orders' = [orders EXCEPT ![i].status = s]

Release(i) == stock' = [p \in Products |-> stock[p] + orders[i].lines[p]]

\* POST /api/v1/orders/{orderId}/payment.
Pay(i) ==
    /\ orders[i].status = "PENDING_PAYMENT"
    /\ SetStatus(i, "PAID")
    /\ UNCHANGED <<stock, cart, net, sends>>

\* POST /api/v1/orders/{orderId}/cancel. Releases the reserved stock.
Cancel(i) ==
    /\ orders[i].status \in {"PENDING_PAYMENT", "PAID"}
    /\ SetStatus(i, "CANCELLED")
    /\ Release(i)
    /\ UNCHANGED <<cart, net, sends>>

\* The 30-minute payment deadline passes. The backend cancels the order and
\* releases the stock in the same transaction.
Expire(i) ==
    /\ i <= Len(orders)
    /\ orders[i].status = "PENDING_PAYMENT"
    /\ SetStatus(i, "CANCELLED")
    /\ Release(i)
    /\ UNCHANGED <<cart, net, sends>>

\* Backend only. The stock stays with the order.
Ship(i) ==
    /\ orders[i].status = "PAID"
    /\ SetStatus(i, "SHIPPED")
    /\ UNCHANGED <<stock, cart, net, sends>>

\* Backend only.
Deliver(i) ==
    /\ orders[i].status = "SHIPPED"
    /\ SetStatus(i, "DELIVERED")
    /\ UNCHANGED <<stock, cart, net, sends>>

-----------------------------------------------------------------------------

Init ==
    /\ stock = [p \in Products |-> Stock]
    /\ cart = [u \in Users |-> EmptyCart]
    /\ orders = <<>>
    /\ net = EmptyBag
    /\ sends = 0

Next ==
    \/ \E u \in Users, p \in Products, q \in 1..MaxQty : SetCartItem(u, p, q)
    \/ \E u \in Users, p \in Products : RemoveCartItem(u, p)
    \/ \E u \in Users, k \in Keys : SendCreateOrder(u, k)
    \/ \E m \in BagToSet(net) : CreateOrder(m)
    \/ \E i \in 1..Len(orders) : Pay(i) \/ Cancel(i) \/ Expire(i) \/ Ship(i) \/ Deliver(i)

\* The expiry job runs. Users and admins act when they like.
Spec == Init /\ [][Next]_vars /\ \A i \in OrderIds : WF_vars(Expire(i))

-----------------------------------------------------------------------------
(* Properties.                                                             *)

TypeOK ==
    /\ stock \in [Products -> 0..Stock]
    /\ cart \in [Users -> [Products -> 0..MaxQty]]
    /\ orders \in Seq(Order)
    /\ IsABag(net)
    /\ BagToSet(net) \subseteq [user : Users, key : Keys]
    /\ sends \in 0..MaxSends

StockNonNegative == \A p \in Products : stock[p] >= 0

RECURSIVE Held(_, _, _)
\* Units of p that orders 1..n with a status in ss hold.
Held(p, ss, n) ==
    IF n = 0 THEN 0
    ELSE (IF orders[n].status \in ss THEN orders[n].lines[p] ELSE 0) + Held(p, ss, n - 1)

\* available + reserved (PENDING_PAYMENT, PAID) + shipped (SHIPPED, DELIVERED) = initial.
StockConservation ==
    \A p \in Products :
        stock[p]
          + Held(p, {"PENDING_PAYMENT", "PAID"}, Len(orders))
          + Held(p, {"SHIPPED", "DELIVERED"}, Len(orders))
        = Stock

AtMostOneOrderPerKey ==
    \A i, j \in 1..Len(orders) :
        i < j => <<orders[i].user, orders[i].key>> # <<orders[j].user, orders[j].key>>

\* Order.allowedActions as the contract defines it.
AllowedActions(s) ==
    CASE s = "PENDING_PAYMENT" -> {"PAY", "CANCEL"}
      [] s = "PAID"            -> {"CANCEL"}
      [] OTHER                 -> {}

\* The buttons the frontend draws from allowedActions are exactly the
\* actions the server accepts with a state change.
AllowedActionsMatchStatus ==
    \A i \in 1..Len(orders) :
        /\ ("PAY" \in AllowedActions(orders[i].status)) = ENABLED Pay(i)
        /\ ("CANCEL" \in AllowedActions(orders[i].status)) = ENABLED Cancel(i)

Transitions ==
    {<<"PENDING_PAYMENT", "PAID">>, <<"PENDING_PAYMENT", "CANCELLED">>,
     <<"PAID", "CANCELLED">>, <<"PAID", "SHIPPED">>, <<"SHIPPED", "DELIVERED">>}

\* Orders are never deleted, start as PENDING_PAYMENT, keep their lines, and
\* change status only along Transitions.
ValidTransitions ==
    [][/\ Len(orders') >= Len(orders)
       /\ \A i \in 1..Len(orders) :
             /\ orders'[i].lines = orders[i].lines
             /\ orders'[i].status # orders[i].status =>
                   <<orders[i].status, orders'[i].status>> \in Transitions
       /\ \A i \in (Len(orders) + 1)..Len(orders') : orders'[i].status = "PENDING_PAYMENT"
      ]_vars

\* A new order takes the whole cart of its user, and the cart is empty in the
\* same step. No state shows the order next to the old cart.
CartClearedAfterOrder ==
    [][\A i \in (Len(orders) + 1)..Len(orders') :
          /\ orders'[i].lines = cart[orders'[i].user]
          /\ cart'[orders'[i].user] = EmptyCart
      ]_vars

StatusOf(i) == IF i <= Len(orders) THEN orders[i].status ELSE "NONE"

\* No order waits for payment forever.
PendingPaymentEnds ==
    \A i \in OrderIds : StatusOf(i) = "PENDING_PAYMENT" ~> StatusOf(i) # "PENDING_PAYMENT"
=============================================================================
