/** Where the e2e run finds the backend and the app. API_BASE_URL points the run at a real backend. */
export const MOCK_PORT = 8090;
export const USES_MOCK = !process.env.API_BASE_URL;
export const API_BASE_URL = process.env.API_BASE_URL ?? `http://localhost:${MOCK_PORT}`;
/** Where the backend's mail is read: the mock keeps its own, a local backend sends to the Mailpit of its compose file. */
export const MAIL_URL = process.env.MAIL_URL ?? (USES_MOCK ? API_BASE_URL : "http://localhost:8025");
export const APP_URL = `http://localhost:${process.env.E2E_PORT ?? "3100"}`;
