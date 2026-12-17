import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// No incremental cache: every backend read is no-store, so there are no revalidated pages to keep.
export default defineCloudflareConfig();
