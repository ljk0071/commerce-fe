"use client";

import { useEffect, type RefObject } from "react";
import { announce } from "@/components/announce";

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function isField(target: EventTarget | null): target is Field {
  return (
    target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement
  );
}

function sync(field: Field, invalid: boolean) {
  const errorId = field.dataset.error;
  if (!errorId) return;
  field.setAttribute("aria-invalid", String(invalid));
  const ids = new Set((field.getAttribute("aria-describedby") ?? "").split(" ").filter(Boolean));
  if (invalid) ids.add(errorId);
  else ids.delete(errorId);
  if (ids.size > 0) field.setAttribute("aria-describedby", [...ids].join(" "));
  else field.removeAttribute("aria-describedby");
}

/**
 * Bridges :user-invalid to aria-invalid and aria-describedby, so assistive technology hears the
 * same error the user sees. Errors are announced on blur, cleared on input, and marked on a failed submit.
 * A failed submit shows only the field's own message: the browser's bubble says it again and covers the password
 * manager's list, which opens on the same field.
 */
export function useUserInvalidAria(formRef: RefObject<HTMLFormElement | null>) {
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    let pending: ReturnType<typeof setTimeout> | undefined;

    const onBlur = (event: Event) => {
      if (!isField(event.target)) return;
      const field = event.target;
      const invalid = field.matches(":user-invalid");
      sync(field, invalid);
      const errorText = field.dataset.error ? document.getElementById(field.dataset.error)?.textContent : null;
      if (invalid && errorText) {
        clearTimeout(pending);
        const label = field.labels?.[0]?.textContent?.replace("*", "").trim() ?? "";
        pending = setTimeout(() => announce(`${label}: ${errorText}`), 500);
      }
    };
    const onInput = (event: Event) => {
      if (isField(event.target) && !event.target.matches(":user-invalid")) sync(event.target, false);
    };
    const onInvalid = (event: Event) => {
      if (!isField(event.target)) return;
      const field = event.target;
      sync(field, true);
      if (!field.dataset.error) return;
      // This also cancels the focus the browser would give the first invalid field, so give it here.
      event.preventDefault();
      if (field === [...form.elements].find((element) => isField(element) && !element.validity.valid)) field.focus();
    };

    form.addEventListener("blur", onBlur, true);
    form.addEventListener("input", onInput, true);
    form.addEventListener("change", onInput, true);
    form.addEventListener("invalid", onInvalid, true);
    return () => {
      clearTimeout(pending);
      form.removeEventListener("blur", onBlur, true);
      form.removeEventListener("input", onInput, true);
      form.removeEventListener("change", onInput, true);
      form.removeEventListener("invalid", onInvalid, true);
    };
  }, [formRef]);
}
