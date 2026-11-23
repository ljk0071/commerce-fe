"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import buttonStyles from "@/components/button.module.css";
import formStyles from "@/components/form/form.module.css";
import { TextField } from "@/components/form/TextField";
import { useUserInvalidAria } from "@/components/form/useUserInvalidAria";
import { Spinner } from "@/components/Spinner";
import { IDLE } from "@/lib/form-state";
import { placeOrder } from "./actions";

export function CheckoutForm({ idempotencyKey }: { idempotencyKey: string }) {
  const [key] = useState(idempotencyKey);
  const [state, formAction, pending] = useActionState(placeOrder, IDLE);
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  useUserInvalidAria(formRef);

  const failed = state.status === "error" ? state : null;
  const values = failed?.values ?? {};
  const fieldErrors = failed?.fieldErrors ?? {};

  useEffect(() => {
    if (!failed) return;
    const firstInvalid = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    (firstInvalid ?? alertRef.current)?.focus();
  }, [failed]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className={formStyles.form}
      onSubmit={(event) => {
        if (pending) event.preventDefault();
      }}
    >
      <input type="hidden" name="idempotencyKey" value={key} />
      {failed ? (
        <div ref={alertRef} tabIndex={-1} role="alert" className={formStyles.alert}>
          <p>{failed.message}</p>
          {failed.code === "OUT_OF_STOCK" || failed.code === "CART_EMPTY" ? (
            <p>
              <Link href="/cart">장바구니에서 수량 바꾸기</Link>
            </p>
          ) : null}
        </div>
      ) : null}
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
          defaultValue={values.recipient}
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
          hint="예: 010-1234-5678"
          enterKeyHint="next"
          defaultValue={values.phone}
          errorText="010-1234-5678 형식으로 입력해 주세요."
          serverError={fieldErrors.phone}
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
      <div className={formStyles.submitRow}>
        <button
          type="submit"
          className={`${buttonStyles.button} ${buttonStyles.primary} ${buttonStyles.block}`}
          aria-disabled={pending || undefined}
        >
          {pending ? <Spinner label="주문하는 중" /> : null}
          주문하고 결제 단계로
        </button>
      </div>
    </form>
  );
}
