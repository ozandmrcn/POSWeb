/*
 * The optional details of a product that guests read on the menu
 * (description, ingredients, allergens, labels). Collapsed by default so the
 * product form stays short.
 */
"use client";

import { useTranslations } from "next-intl";
import {
  ALLERGENS,
  BADGES,
  PRODUCT_TEXT_MAX,
  type ProductDetails,
} from "@/features/public-menu/types";

export const NO_DETAILS: ProductDetails = {
  description: null,
  ingredients: null,
  allergens: [],
  badges: [],
};

export function detailsOf(product: unknown): ProductDetails {
  const value = product as Partial<ProductDetails>;
  return {
    description: value.description ?? null,
    ingredients: value.ingredients ?? null,
    allergens: value.allergens ?? [],
    badges: value.badges ?? [],
  };
}

/** Empty text is sent as null, which clears it. */
export function detailsInput(details: ProductDetails) {
  return {
    description: details.description?.trim() || null,
    ingredients: details.ingredients?.trim() || null,
    allergens: details.allergens,
    badges: details.badges,
  };
}

/** For a new product there is nothing to clear: empty details are left out. */
export function newDetails(details: ProductDetails) {
  return Object.fromEntries(
    Object.entries(detailsInput(details)).filter(([, value]) =>
      Array.isArray(value) ? value.length > 0 : value !== null,
    ),
  ) as Partial<ReturnType<typeof detailsInput>>;
}

function toggle<T>(values: T[], value: T): T[] {
  return values.includes(value)
    ? values.filter((entry) => entry !== value)
    : [...values, value];
}

export function ProductDetailsFields({
  value,
  onChange,
}: {
  value: ProductDetails;
  onChange: (value: ProductDetails) => void;
}) {
  const t = useTranslations("ProductDetails");
  const chip =
    "flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm";

  return (
    <details className="min-w-0 rounded-2xl border p-3 sm:col-span-2">
      <summary className="min-h-11 cursor-pointer py-2.5 text-base font-medium">
        {t("title")}
      </summary>
      <div className="mt-2 grid gap-3">
        {(["description", "ingredients"] as const).map((field) => (
          <label key={field} className="block text-base font-medium">
            {t(field)}
            <textarea
              rows={2}
              maxLength={PRODUCT_TEXT_MAX}
              value={value[field] ?? ""}
              onChange={(event) =>
                onChange({ ...value, [field]: event.target.value })
              }
              className="mt-1 w-full rounded-2xl border bg-background px-4 py-3 text-base"
            />
          </label>
        ))}
        <fieldset>
          <legend className="text-base font-medium">{t("badgesTitle")}</legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {BADGES.map((badge) => (
              <label key={badge} className={chip}>
                <input
                  type="checkbox"
                  className="size-5"
                  checked={value.badges.includes(badge)}
                  onChange={() =>
                    onChange({ ...value, badges: toggle(value.badges, badge) })
                  }
                />
                {t(`badges.${badge}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="text-base font-medium">
            {t("allergensTitle")}
          </legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {ALLERGENS.map((allergen) => (
              <label key={allergen} className={chip}>
                <input
                  type="checkbox"
                  className="size-5"
                  checked={value.allergens.includes(allergen)}
                  onChange={() =>
                    onChange({
                      ...value,
                      allergens: toggle(value.allergens, allergen),
                    })
                  }
                />
                {t(`allergens.${allergen}`)}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </details>
  );
}
