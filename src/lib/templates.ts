import Handlebars from "handlebars";

// Allowlisted helpers for security
const ALLOWED_HELPERS = {
  titleCase: (str: string) => {
    if (typeof str !== "string") return "";
    return str.replace(
      /\w\S*/g,
      (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
    );
  },

  lower: (str: string) => {
    if (typeof str !== "string") return "";
    return str.toLowerCase();
  },

  upper: (str: string) => {
    if (typeof str !== "string") return "";
    return str.toUpperCase();
  },

  firstNameFromEmail: (email: string) => {
    if (typeof email !== "string") return "";
    const localPart = email.split("@")[0];
    const name = localPart.split(".")[0];
    return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
  },

  join: (arr: any[], separator: string = ", ") => {
    if (!Array.isArray(arr)) return "";
    return arr.join(separator);
  },

  truncate: (str: string, length: number = 100) => {
    if (typeof str !== "string") return "";
    return str.length > length ? str.substring(0, length) + "..." : str;
  },

  stripPunctuation: (str: string) => {
    if (typeof str !== "string") return "";
    return str.replace(/[^\w\s]/g, "");
  },
};

export function createSafeHandlebarsInstance(): typeof Handlebars {
  const hb = Handlebars.create();

  // Register allowed helpers
  Object.entries(ALLOWED_HELPERS).forEach(([name, helper]) => {
    hb.registerHelper(name, helper);
  });

  // Enable strict mode
  hb.registerHelper("helperMissing", function () {
    throw new Error(
      `Helper '${arguments[arguments.length - 1].name}' is not allowed`
    );
  });

  return hb;
}

export function compileTemplate(templateString: string, context: any): string {
  const hb = createSafeHandlebarsInstance();

  try {
    const template = hb.compile(templateString, { strict: true });
    return template(context);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Template compilation failed: ${message}`);
  }
}

export function validateTemplateOutput(output: string): void {
  // Check for unresolved placeholders
  const unresolvedPlaceholders = output.match(/\{\{[^}]+\}\}/g);
  if (unresolvedPlaceholders && unresolvedPlaceholders.length > 0) {
    throw new Error(
      `Template contains unresolved placeholders: ${unresolvedPlaceholders.join(
        ", "
      )}`
    );
  }
}
