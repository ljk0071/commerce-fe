import type { ReactNode, Ref } from "react";
import { AlertIcon } from "@/components/icons";
import notice from "@/components/notice.module.css";

export function FormAlert({ ref, children }: { ref?: Ref<HTMLDivElement>; children: ReactNode }) {
  return (
    <div ref={ref} tabIndex={-1} role="alert" className={`${notice.notice} ${notice.error}`}>
      <AlertIcon />
      <div className={notice.body}>{children}</div>
    </div>
  );
}
