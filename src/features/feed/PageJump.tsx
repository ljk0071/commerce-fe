"use client";

import Form from "next/form";
import { useId } from "react";
import { formNavigationStarted } from "@/components/navigation-progress";
import styles from "./Pagination.module.css";

interface PageJumpProps {
  /** The list's path, and the query it keeps (category, sort, search) as hidden fields. */
  action: string;
  hidden: [string, string][];
  /** The query parameter that carries the page number. */
  pageParam: string;
  page: number;
  totalPages: number;
}

/**
 * "페이지 [  ] / 12 이동": a GET form, like the header search, so the page reached is a URL and it works before
 * hydration. The field is text with a numeric keyboard, not type="number", which would turn a scroll over it into
 * a change of value. A number outside 1 to totalPages stays on the page with the browser's own message.
 */
export function PageJump({ action, hidden, pageParam, page, totalPages }: PageJumpProps) {
  const inputId = useId();
  const totalId = useId();
  return (
    <Form
      action={action}
      className={styles.jump}
      noValidate
      onSubmit={(event) => {
        const input = event.currentTarget.elements.namedItem(pageParam);
        if (!(input instanceof HTMLInputElement)) return;
        const target = Number(input.value.trim());
        if (!Number.isInteger(target) || target < 1 || target > totalPages) {
          event.preventDefault();
          input.setCustomValidity(`1에서 ${totalPages} 사이의 페이지 번호를 넣어 주세요.`);
          input.reportValidity();
          return;
        }
        if (target === page) {
          event.preventDefault();
          return;
        }
        formNavigationStarted();
      }}
    >
      {/* Before the page field, so the URL reads like the page links' (?sort=…&page=3), one URL per page. */}
      {hidden.map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <label htmlFor={inputId} className={styles.jumpLabel}>
        페이지
      </label>
      <input
        id={inputId}
        name={pageParam}
        className={styles.jumpInput}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        enterKeyHint="go"
        placeholder={String(page)}
        aria-describedby={totalId}
        onInput={(event) => event.currentTarget.setCustomValidity("")}
      />
      <span id={totalId} className={styles.jumpTotal}>
        <span aria-hidden="true">/ {totalPages}</span>
        <span className="visually-hidden">전체 {totalPages}페이지</span>
      </span>
      <button type="submit" className={styles.step}>
        이동
      </button>
    </Form>
  );
}
