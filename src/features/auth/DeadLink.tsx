import type { Ref } from "react";
import { FormAlert } from "@/components/form/FormAlert";
import { IntentLink as Link } from "@/components/IntentLink";

/** A mailed link that was used, expired or never existed, and the way to a new one. */
export function DeadLink({ ref, again }: { ref?: Ref<HTMLDivElement>; again: string }) {
  return (
    <FormAlert ref={ref}>
      <p>링크가 만료되었거나 이미 사용되었습니다. 메일을 다시 받아 주세요.</p>
      <Link href={again}>메일 다시 받기</Link>
    </FormAlert>
  );
}
