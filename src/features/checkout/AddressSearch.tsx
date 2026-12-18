"use client";

import { useId, useRef, useState } from "react";
import buttonStyles from "@/components/button.module.css";
import { BusyLabel } from "@/components/BusyLabel";
import styles from "./AddressSearch.module.css";

/** Kakao's postcode service. The script has no key and loads only when someone asks to search. */
export const POSTCODE_SCRIPT = "https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";

/** The fields of Kakao's oncomplete data that the form uses. */
export interface PostcodeResult {
  zonecode: string;
  roadAddress: string;
  jibunAddress: string;
  userSelectedType: "R" | "J";
  buildingName: string;
}

interface PostcodeWindow {
  kakao?: { Postcode?: new (options: { oncomplete: (data: PostcodeResult) => void; width: string; height: string }) => { embed: (element: HTMLElement) => void } };
}

let loading: Promise<void> | undefined;

function loadPostcode(): Promise<void> {
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = POSTCODE_SCRIPT;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      loading = undefined;
      reject(new Error("postcode script failed"));
    };
    document.head.append(script);
  });
  return loading;
}

/** The address as the user picked it: road or lot, with the building name after a road address. */
export function addressLine(result: PostcodeResult): string {
  if (result.userSelectedType === "J") return result.jibunAddress;
  return result.buildingName ? `${result.roadAddress} (${result.buildingName})` : result.roadAddress;
}

interface AddressSearchProps {
  onSelect: (postalCode: string, address: string) => void;
}

/** Opens Kakao's address search in a dialog. The fields stay editable, so a blocked script still leaves typing. */
export function AddressSearch({ onSelect }: AddressSearchProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const picked = useRef<PostcodeResult | null>(null);
  const titleId = useId();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function open() {
    setFailed(false);
    setBusy(true);
    try {
      await loadPostcode();
      const Postcode = (window as PostcodeWindow).kakao?.Postcode;
      const dialog = dialogRef.current;
      const frame = frameRef.current;
      if (!Postcode || !dialog || !frame) throw new Error("postcode unavailable");
      frame.replaceChildren();
      picked.current = null;
      new Postcode({
        width: "100%",
        height: "100%",
        oncomplete: (data) => {
          picked.current = data;
          dialog.close();
        },
      }).embed(frame);
      dialog.showModal();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.search}>
      <button type="button" className={buttonStyles.button} onClick={open} aria-describedby={failed ? `${titleId}-failed` : undefined}>
        <BusyLabel busy={busy} busyLabel="주소 검색 여는 중">
          주소 검색
        </BusyLabel>
      </button>
      {failed ? (
        <p id={`${titleId}-failed`} role="alert" className={styles.failed}>
          주소 검색을 열지 못했습니다. 우편번호와 주소를 직접 입력해 주세요.
        </p>
      ) : null}
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className={styles.dialog}
        // Filled after the close, because closing puts focus back on 주소 검색 and onSelect moves it on.
        onClose={() => {
          if (picked.current) onSelect(picked.current.zonecode, addressLine(picked.current));
          picked.current = null;
        }}
        {...{ closedby: "any" }}
      >
        <div className={styles.head}>
          <h3 id={titleId}>주소 검색</h3>
          <button type="button" className={buttonStyles.button} onClick={() => dialogRef.current?.close()}>
            닫기
          </button>
        </div>
        <div ref={frameRef} className={styles.frame} />
      </dialog>
    </div>
  );
}
