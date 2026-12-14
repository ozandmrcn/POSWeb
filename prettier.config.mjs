/*
 * Prettier config: keeps formatting deterministic across local machines and CI.
 * The options match the existing scaffold style (double quotes, semicolons,
 * two-space indentation) so enabling Prettier does not rewrite every file.
 */
/** @type {import("prettier").Config} */
const config = {
  trailingComma: "all",
};

export default config;
