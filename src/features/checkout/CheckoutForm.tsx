"use client";

import { IntentLink as Link } from "@/components/IntentLink";
import { useRef, useState, type ReactNode } from "react";
import formStyles from "@/components/form/form.module.css";
import { FormAlert } from "@/components/form/FormAlert";
import { SubmitButton } from "@/components/form/SubmitButton";
import { TextField } from "@/components/form/TextField";
import { useServerForm } from "@/components/form/useServerForm";
import { InlineLoginDialog } from "@/features/auth/InlineLoginDialog";
import type { ExpectedCartItem, User } from "@/lib/api/types";
import type { FormState } from "@/lib/form-state";
import { uuidV4 } from "@/lib/uuid";
import { placeOrder } from "./actions";
import { AddressSearch } from "./AddressSearch";
import styles from "./CheckoutForm.module.css";

interface CheckoutFormProps {
  /** Who is ordering. 받는 분 starts as this name; most people send to themselves. */
  buyer: User;
  /** What is being bought, read first. */
  items: ReactNode;
  /** The totals. The submit button sits right under them, so the amount is the last thing read before ordering. */
  summary: ReactNode;
  /** The cart lines shown above. The order is made only if the cart still holds exactly these (CART_CHANGED). */
  expectedItems: ExpectedCartItem[];
}

export function CheckoutForm({ buyer, items, summary, expectedItems }: CheckoutFormProps) {
  const idempotencyKey = useRef<string | null>(null);
  // The login dialog stays open while the page shows the buyer it was opened over. A login re-renders the page,
  // which brings a new buyer object, and the dialog closes over the address the shopper typed.
  const [loginOver, setLoginOver] = useState<User | null>(null);
  const loginOpen = loginOver === buyer;
  const { formRef, alertRef, formAction, pending, failed, values, fieldErrors, blockWhilePending } = useServerForm(async (previous: FormState, formData: FormData) => {
    idempotencyKey.current ??= uuidV4();
    formData.set("idempotencyKey", idempotencyKey.current);
    const result = await placeOrder(previous, formData);
    if (result.status === "error" && result.code === "UNAUTHORIZED") setLoginOver(buyer);
    return result;
  });
  const shownFailure = failed?.code === "UNAUTHORIZED" && !loginOpen ? null : failed;

  return (
    <>
    <form ref={formRef} action={formAction} onSubmit={blockWhilePending} className={styles.layout}>
      <input type="hidden" name="expectedItems" value={JSON.stringify(expectedItems)} />
      {shownFailure ? (
        <FormAlert ref={alertRef}>
          <p>{shownFailure.message}</p>
          {shownFailure.code === "OUT_OF_STOCK" || shownFailure.code === "CART_EMPTY" || shownFailure.code === "CART_CHANGED" ? (
            <p>
              <Link href="/cart">장바구니에서 수량 바꾸기</Link>
            </p>
          ) : null}
        </FormAlert>
      ) : null}
      <div className={styles.items}>{items}</div>
      <div className={`${formStyles.sheet} ${styles.address}`}>
        <section aria-labelledby="checkout-buyer-heading" className={styles.buyer}>
          <h2 id="checkout-buyer-heading">주문자</h2>
          <p>
            {buyer.name} · {buyer.email}
          </p>
        </section>
        <fieldset className={formStyles.fieldset}>
          <legend className={formStyles.legend}>배송지</legend>
          <p className={formStyles.requiredNote}>* 표시는 필수 항목입니다.</p>
          <TextField
            name="recipient"
            label="받는 분"
            autoComplete="shipping name"
            required
            maxLength={30}
            enterKeyHint="next"
            defaultValue={values.recipient ?? buyer.name}
            errorText="받는 분 이름을 입력해 주세요."
            serverError={fieldErrors.recipient}
          />
          <TextField
            name="phone"
            label="휴대폰 번호"
            type="tel"
            inputMode="tel"
            autoComplete="shipping tel"
            required
            pattern="01[0-9]-?[0-9]{3,4}-?[0-9]{4}"
            hint="숫자만 입력하세요. 예: 01012345678"
            enterKeyHint="next"
            defaultValue={values.phone}
            errorText="휴대폰 번호를 숫자만 입력해 주세요. 예: 01012345678"
            serverError={fieldErrors.phone}
          />
          <AddressSearch
            onSelect={(postalCode, address) => {
              const fields = formRef.current?.elements;
              if (!fields) return;
              (fields.namedItem("postalCode") as HTMLInputElement).value = postalCode;
              (fields.namedItem("address1") as HTMLInputElement).value = address;
              (fields.namedItem("address2") as HTMLInputElement).focus();
            }}
          />
          <TextField
            name="postalCode"
            label="우편번호"
            inputMode="numeric"
            autoComplete="shipping postal-code"
            required
            pattern="[0-9]{5}"
            maxLength={5}
            hint="숫자 5자리"
            enterKeyHint="next"
            defaultValue={values.postalCode}
            errorText="우편번호 숫자 5자리를 입력해 주세요."
            serverError={fieldErrors.postalCode}
          />
          <TextField
            name="address1"
            label="주소"
            autoComplete="shipping address-line1"
            required
            maxLength={100}
            hint="도로명 주소"
            enterKeyHint="next"
            defaultValue={values.address1}
            errorText="주소를 입력해 주세요."
            serverError={fieldErrors.address1}
          />
          <TextField
            name="address2"
            label="상세 주소"
            autoComplete="shipping address-line2"
            maxLength={100}
            hint="동, 호수 등 (선택)"
            enterKeyHint="next"
            defaultValue={values.address2}
            errorText="100자 이하로 입력해 주세요."
            serverError={fieldErrors.address2}
          />
          <TextField
            name="memo"
            label="배송 메모"
            maxLength={100}
            hint="예: 문 앞에 놓아 주세요 (선택)"
            enterKeyHint="done"
            defaultValue={values.memo}
            errorText="100자 이하로 입력해 주세요."
            serverError={fieldErrors.memo}
          />
        </fieldset>
      </div>
      <div className={styles.decide}>
        {summary}
        <SubmitButton pending={pending} label="주문하고 결제 단계로" pendingLabel="주문하는 중" />
      </div>
    </form>
    {/* Outside the order form: the login sheet is a form of its own. */}
    <InlineLoginDialog open={loginOpen} onClose={() => setLoginOver(null)} next="/checkout" />
    </>
  );
}
