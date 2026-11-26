import type { Metadata } from "next";
import { PageHeading } from "@/components/PageHeading";
import photos from "@/content/unsplash-photos.json";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "사진 출처",
  description: "이 데모 상점이 쓰는 Unsplash 사진과 사진가 목록",
};

interface Credit {
  id: string;
  color: string;
  url: string;
  author: string;
  authorUrl: string;
  page: string;
}

const CREDITS: Record<string, Credit[]> = photos;

/** Unsplash asks for the photographer and the photo page to be credited, with a referral parameter on each link. */
function withReferral(url: string): string {
  const target = new URL(url);
  target.searchParams.set("utm_source", "commerce_fe_demo");
  target.searchParams.set("utm_medium", "referral");
  return target.href;
}

export default function CreditsPage() {
  const kinds = Object.entries(CREDITS);
  return (
    <div className={styles.page}>
      <PageHeading>사진 출처</PageHeading>
      <p className={styles.lead}>
        상품 사진은 모두 Unsplash에 올라온 사진이며 Unsplash 라이선스로 쓰고 있습니다. OFFHOUR는 데모 상점이라
        실제로 판매하는 상품이 아니고, 사진의 옷과 잡화는 상품 정보와 관계가 없습니다.
      </p>
      {kinds.map(([kind, items], index) => (
        <section key={kind} aria-labelledby={`credits-${index}`} className={styles.group}>
          <h2 id={`credits-${index}`}>{kind}</h2>
          <ul role="list" className={styles.list}>
            {items.map((photo) => (
              <li key={photo.id}>
                Photo by{" "}
                <a href={withReferral(photo.authorUrl)} rel="noopener">
                  {photo.author}
                </a>{" "}
                on{" "}
                <a href={withReferral(photo.page)} rel="noopener">
                  Unsplash
                  <span className="visually-hidden">
                    , {photo.author}의 {kind} 사진 보기
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
