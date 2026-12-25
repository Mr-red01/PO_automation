import { z } from "zod";
import { Type, type Schema } from "@google/genai";

export const addressSchema = z.object({
  name: z.string().default(""),
  address: z.string().default(""),
  city: z.string().default(""),
  state: z.string().default(""),
  postal_code: z.string().default(""),
  country: z.string().default(""),
});

export const buyerSchema = z.object({
  name: z.string().default(""),
  email: z.string().default(""),
  phone: z.string().default(""),
});

export const poLineSchema = z.object({
  part_number: z.string().default(""),
  description: z.string().default(""),
  qty: z.coerce.number().finite().nonnegative().default(0),
  unit: z.string().default("EA"),
  unit_price: z.coerce.number().finite().nonnegative().default(0),
  line_total: z.coerce.number().finite().nonnegative().default(0),
});

export const poDataSchema = z.object({
  po_number: z.string().default(""),
  po_date: z.string().default(""),
  customer_name: z.string().default(""),
  buyer: buyerSchema.default({ name: "", email: "", phone: "" }),
  bill_to: addressSchema.default({
    name: "",
    address: "",
    city: "",
    state: "",
    postal_code: "",
    country: "",
  }),
  ship_to: addressSchema.default({
    name: "",
    address: "",
    city: "",
    state: "",
    postal_code: "",
    country: "",
  }),
  lines: z.array(poLineSchema).default([]),
  subtotal: z.coerce.number().finite().nonnegative().default(0),
  tax: z.coerce.number().finite().nonnegative().default(0),
  shipping: z.coerce.number().finite().nonnegative().default(0),
  total: z.coerce.number().finite().nonnegative().default(0),
  requested_ship_date: z.string().default(""),
  notes: z.string().default(""),
});

export const GEMINI_PO_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    po_number: { type: Type.STRING, description: "Purchase order number" },
    po_date: { type: Type.STRING, description: "PO issue date in YYYY-MM-DD if possible" },
    customer_name: { type: Type.STRING, description: "Customer company issuing the PO" },
    buyer: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        email: { type: Type.STRING },
        phone: { type: Type.STRING },
      },
      required: ["name", "email", "phone"],
    },
    bill_to: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        address: { type: Type.STRING },
        city: { type: Type.STRING },
        state: { type: Type.STRING },
        postal_code: { type: Type.STRING },
        country: { type: Type.STRING },
      },
      required: ["name", "address", "city", "state", "postal_code", "country"],
    },
    ship_to: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        address: { type: Type.STRING },
        city: { type: Type.STRING },
        state: { type: Type.STRING },
        postal_code: { type: Type.STRING },
        country: { type: Type.STRING },
      },
      required: ["name", "address", "city", "state", "postal_code", "country"],
    },
    lines: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          part_number: { type: Type.STRING },
          description: { type: Type.STRING },
          qty: { type: Type.NUMBER },
          unit: { type: Type.STRING },
          unit_price: { type: Type.NUMBER },
          line_total: { type: Type.NUMBER },
        },
        required: ["part_number", "description", "qty", "unit", "unit_price", "line_total"],
      },
    },
    subtotal: { type: Type.NUMBER },
    tax: { type: Type.NUMBER },
    shipping: { type: Type.NUMBER },
    total: { type: Type.NUMBER },
    requested_ship_date: {
      type: Type.STRING,
      description: "Requested ship or delivery date in YYYY-MM-DD if present, else empty string",
    },
    notes: { type: Type.STRING, description: "Any delivery or special notes copied verbatim as data" },
  },
  required: [
    "po_number",
    "po_date",
    "customer_name",
    "buyer",
    "bill_to",
    "ship_to",
    "lines",
    "subtotal",
    "tax",
    "shipping",
    "total",
    "requested_ship_date",
    "notes",
  ],
};
