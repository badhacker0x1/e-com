import { z } from "zod";
import { DISTRICTS } from "./districts";
import {
  MAX_QUANTITY_PER_LINE,
  PAYMENT_METHODS,
  PREPAID_METHODS,
} from "./constants";

/** A cart line as the browser sends it. Prices are deliberately absent. */
export const cartLineSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().min(1).nullable().default(null),
  quantity: z.number().int().min(1).max(MAX_QUANTITY_PER_LINE),
});

export const cartSchema = z.object({
  lines: z.array(cartLineSchema).min(1, "Your cart is empty.").max(50),
});

export type CartInput = z.infer<typeof cartSchema>;

/**
 * Bangladeshi mobile numbers: 11 digits starting 01, optionally with +88.
 * Stored normalised so admin search by phone always matches.
 */
const bdPhoneSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s-]/g, ""))
  .refine((value) => /^(?:\+?88)?01[3-9]\d{8}$/.test(value), {
    message: "Enter a valid Bangladeshi mobile number, e.g. 01712345678.",
  })
  .transform((value) => value.replace(/^\+?88/, ""));

const checkoutFields = z.object({
  customerName: z.string().trim().min(2, "Please enter your full name.").max(80),
  phone: bdPhoneSchema,
  email: z.union([z.literal(""), z.string().trim().email()]).optional(),
  address: z.string().trim().min(10, "Please include house, road and area.").max(300),
  district: z.enum(DISTRICTS, { message: "Choose your district." }),
  note: z.string().trim().max(500).optional(),
  paymentMethod: z.enum(PAYMENT_METHODS, { message: "Choose a payment method." }),
  paymentRef: z.string().trim().max(60).optional(),
  lines: z.array(cartLineSchema).min(1, "Your cart is empty.").max(50),
});

/**
 * bKash and Nagad are confirmed manually by the shop owner against a
 * transaction id, so that id is required for those methods but meaningless
 * for cash on delivery.
 */
export const checkoutSchema = checkoutFields.superRefine((value, context) => {
  const needsReference = PREPAID_METHODS.includes(value.paymentMethod);
  const hasReference = (value.paymentRef ?? "").length > 0;

  if (needsReference && !hasReference) {
    context.addIssue({
      code: "custom",
      path: ["paymentRef"],
      message: "Enter the transaction ID from your payment confirmation.",
    });
  }
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;

/** Flattens Zod issues into the shape AppError carries to the client. */
export function toFieldErrors(error: z.ZodError): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
  }

  return fieldErrors;
}
