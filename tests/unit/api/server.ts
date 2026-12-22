/*
 * Shared MSW server for unit tests (Web PLAN 3.1). Each test file owns its
 * listen/close lifecycle; handlers reset between tests so one spec cannot
 * leak overrides into another. This is test infrastructure only and is
 * never imported by application code.
 */
import { setupServer } from "msw/node";
import { handlers, resetPermissionsState } from "./handlers";

export const server = setupServer(...handlers);
export { resetPermissionsState };
