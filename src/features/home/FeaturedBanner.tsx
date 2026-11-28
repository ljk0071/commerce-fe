import { PageHeading } from "@/components/PageHeading";
import { ProductImage } from "@/components/ProductImage";
import type { HomeBanner } from "./curation";
import styles from "./home.module.css";

/**
 * The front page's lead: the headline block, then a fixed editorial grid of real catalog photos. The whole
 * banner is one link to the category it names, drawn the way a product card is, so the photos stay clean:
 * nothing is laid over them.
 */
export function FeaturedBanner({ banner }: { banner: HomeBanner }) {
  return (
    <section className={styles.banner} aria-labelledby="content">
      <div className={styles.bannerText}>
        <p className={styles.eyebrow}>{banner.eyebrow}</p>
        <PageHeading className={styles.headline}>{banner.headline}</PageHeading>
        <p className={styles.blurb}>
          <span className={styles.motto}>{banner.motto}</span> {banner.blurb}
        </p>
        <a href={banner.href} className={styles.cta}>
          {banner.cta}
        </a>
      </div>
      <div className={styles.photos}>
        <div className={`${styles.frame} ${styles.lead}`}>
          <ProductImage
            image={banner.lead.thumbnail}
            alt=""
            sizes="(min-width: 64em) 52rem, (min-width: 48em) 62vw, 100vw"
            priority
            className={styles.photo}
          />
        </div>
        {banner.supporting.map((product) => (
          <div key={product.id} className={styles.frame}>
            <ProductImage image={product.thumbnail} alt="" sizes="(min-width: 64em) 26rem, (min-width: 48em) 30vw, 46vw" className={styles.photo} />
          </div>
        ))}
      </div>
    </section>
  );
}
