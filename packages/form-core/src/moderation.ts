import type { Block, FormDocument } from "./schema";

/**
 * Content rules for abuse prevention (spec: anti-abuse). Pure functions: the publish check
 * and the worker's review queue both use them.
 */

/** Questions that ask for secrets a form builder should never collect: passwords, card data. */
const SENSITIVE_PATTERNS: RegExp[] = [
  /\b(pass ?word|passcode|senha|contrase[ñn]a|clave de acceso)\b/i,
  /\b(cvv2?|cvc2?|csc|security code|c[oó]digo de seguran[cç]a|c[oó]digo de seguridad)\b/i,
  /\b(card number|credit card|debit card|n[uú]mero do cart[aã]o|cart[aã]o de cr[eé]dito|n[uú]mero de (la )?tarjeta|tarjeta de cr[eé]dito)\b/i,
];

/** Brands often impersonated in phishing forms (lower case, matched as whole words). */
const BRANDS = [
  "paypal", "apple id", "icloud", "microsoft", "outlook", "office 365", "gmail", "google account", "facebook", "instagram",
  "whatsapp", "netflix", "amazon", "binance", "coinbase", "metamask", "dhl", "fedex", "ups", "correios", "nubank", "itaú",
  "itau", "bradesco", "santander", "caixa", "banco do brasil", "mercado pago", "chase", "wells fargo", "bank of america",
];

function blockText(block: Block): string {
  const placeholder = "placeholder" in block && typeof block.placeholder === "string" ? block.placeholder : "";
  const options = block.type === "multiple_choice" || block.type === "dropdown" ? block.options.map((o) => o.label).join(" ") : "";
  return [block.title, block.description ?? "", placeholder, options].join(" ");
}

function formText(form: FormDocument): string {
  return [form.title, form.welcome?.title ?? "", form.welcome?.description ?? "", ...form.blocks.map(blockText)].join(" ");
}

/** Blocks asking for passwords or card details. */
export function findSensitiveBlocks(form: FormDocument): Block[] {
  return form.blocks.filter((block) => block.type !== "statement" && SENSITIVE_PATTERNS.some((p) => p.test(blockText(block))));
}

export function findBrandMentions(form: FormDocument): string[] {
  const text = ` ${formText(form).toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, " ")} `;
  return BRANDS.filter((brand) => text.includes(` ${brand} `));
}

/** Reasons a published form deserves a human look, based on its content alone. */
export function contentFlags(form: FormDocument): string[] {
  const flags: string[] = [];
  const sensitive = findSensitiveBlocks(form);
  const brands = findBrandMentions(form);
  if (sensitive.length > 0 && brands.length > 0) flags.push(`Asks for passwords or card details and mentions ${brands.join(", ")}`);
  else if (sensitive.length > 0) flags.push("Asks for passwords or card details");
  else if (brands.length > 0) flags.push(`Mentions ${brands.join(", ")}`);
  return flags;
}
