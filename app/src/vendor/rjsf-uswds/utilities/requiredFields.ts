import type { RJSFSchema, StrictRJSFSchema } from '@rjsf/utils';

/** Keywords whose value is a map of property name to subschema. */
const SCHEMA_MAP_KEYWORDS = [
  'properties',
  'patternProperties',
  '$defs',
  'definitions',
  'dependencies',
  'dependentSchemas',
] as const;

/** Keywords whose value is a subschema or an array of subschemas. */
const SCHEMA_KEYWORDS = [
  'items',
  'prefixItems',
  'additionalProperties',
  'allOf',
  'anyOf',
  'oneOf',
  'not',
  'if',
  'then',
  'else',
  'contains',
] as const;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasRequired(schema: unknown, seen: WeakSet<object>): boolean {
  if (!isObject(schema) || seen.has(schema)) {
    return false;
  }
  seen.add(schema);
  if (Array.isArray(schema.required) && schema.required.length > 0) {
    return true;
  }
  for (const keyword of SCHEMA_MAP_KEYWORDS) {
    const map = schema[keyword];
    if (isObject(map) && Object.values(map).some((child) => hasRequired(child, seen))) {
      return true;
    }
  }
  for (const keyword of SCHEMA_KEYWORDS) {
    const value = schema[keyword];
    const children = Array.isArray(value) ? value : [value];
    if (children.some((child) => hasRequired(child, seen))) {
      return true;
    }
  }
  return false;
}

/**
 * True when any part of the schema marks a property as required, which is
 * when the form needs to explain what the asterisk means.
 */
export function schemaHasRequiredFields<S extends StrictRJSFSchema = RJSFSchema>(
  schema: S,
): boolean {
  return hasRequired(schema, new WeakSet());
}
