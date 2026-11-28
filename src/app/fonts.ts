import localFont from "next/font/local";

/**
 * Pretendard (SIL OFL 1.1), self-hosted from its npm package. The static KS X 1001 subsets cover every common
 * Hangul syllable in three weights, so the page preloads three known files in <head> instead of discovering
 * unicode-range slices only after the CSS has parsed, which made the text swap from the system font on first load.
 * display "block" keeps text hidden for the short time the preloaded files take, rather than painting the system
 * font and then swapping.
 */
export const pretendard = localFont({
  src: [
    { path: "../../node_modules/pretendard/dist/web/static/woff2-subset/Pretendard-Regular.subset.woff2", weight: "400", style: "normal" },
    { path: "../../node_modules/pretendard/dist/web/static/woff2-subset/Pretendard-SemiBold.subset.woff2", weight: "600", style: "normal" },
    { path: "../../node_modules/pretendard/dist/web/static/woff2-subset/Pretendard-Bold.subset.woff2", weight: "700", style: "normal" },
  ],
  display: "block",
  variable: "--font-pretendard",
  fallback: ["system-ui", "-apple-system", "Apple SD Gothic Neo", "Noto Sans KR", "sans-serif"],
});

/**
 * Gowun Batang Bold (SIL OFL 1.1, license beside the file), for the wordmark only. The file holds just the
 * three syllables of "첫마디" (2.9 KB), cut by the Google Fonts API's text= parameter:
 * https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@700&text=첫마디
 * Fetch it again from there if the wordmark's text ever changes; any other glyph falls back to the serif below.
 */
export const wordmarkSerif = localFont({
  src: "../assets/fonts/GowunBatang-Bold-wordmark.woff2",
  weight: "700",
  style: "normal",
  display: "block",
  variable: "--font-wordmark",
  fallback: ["AppleMyungjo", "Noto Serif KR", "serif"],
});
