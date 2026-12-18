"use client";

import { useFormStatus } from "react-dom";
import { BusyLabel } from "@/components/BusyLabel";

/** The header's 로그아웃: shows a spinner while the backend ends the session, which takes a moment. */
export function LogoutButton({ className }: { className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      aria-disabled={pending || undefined}
      onClick={(event) => {
        if (pending) event.preventDefault();
      }}
    >
      <BusyLabel busy={pending} busyLabel="로그아웃하는 중">
        로그아웃
      </BusyLabel>
    </button>
  );
}
