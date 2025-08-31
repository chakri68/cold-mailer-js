import DOMPurify from "dompurify";
import { JSDOM } from "jsdom";

// Create a DOM window for server-side DOMPurify
const window = new JSDOM("").window;
const createDOMPurify = DOMPurify(window as any);

// Allowlisted HTML tags and attributes
const ALLOWED_TAGS = [
  "p",
  "br",
  "ul",
  "ol",
  "li",
  "a",
  "b",
  "i",
  "strong",
  "em",
  "span",
  "div",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
];

const ALLOWED_ATTRIBUTES = {
  a: ["href", "title"],
  "*": ["style"], // Allow basic styling
};

export function sanitizeHtml(html: string): string {
  return createDOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR: Object.values(ALLOWED_ATTRIBUTES).flat(),
    ALLOW_DATA_ATTR: false,
    ALLOW_UNKNOWN_PROTOCOLS: false,
    ALLOWED_URI_REGEXP:
      /^(?:(?:(?:f|ht)tps?|mailto|tel):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
  });
}
