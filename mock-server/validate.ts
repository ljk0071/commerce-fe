// Checks request values against the contract's schema rules and explains each failure in Korean, per field.
import type { components } from '../src/lib/api/schema.ts';

export type FieldError = components['schemas']['FieldError'];
/** unreadable: a required value is missing or has the wrong JSON type, so the backend cannot read the body and names no field. */
export type FieldErrors = FieldError[] & { unreadable?: boolean };
export type Rule = { label: string; optional?: boolean } & (
  | { type: 'string'; minLength?: number; maxLength?: number; email?: boolean; pattern?: { regex: RegExp; message: string } }
  | { type: 'integer'; minimum?: number; maximum?: number }
  | { type: 'enum'; values: readonly string[] }
  | { type: 'object'; fields: Record<string, Rule> }
  | { type: 'array'; items: Rule; maxItems?: number }
);
export type Shape<T> = { [K in keyof T]-?: Rule };

const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*$/;

// Korean particles depend on whether the last syllable ends in a consonant: 이메일을, 비밀번호를.
function particle(word: string, afterConsonant: string, afterVowel: string): string {
  const syllable = word.charCodeAt(word.length - 1) - 0xac00;
  return syllable >= 0 && syllable < 11_172 && syllable % 28 !== 0 ? afterConsonant : afterVowel;
}

// Returns the value rebuilt in rule order with absent optional fields dropped, so equal requests serialize identically.
export function check(value: unknown, rule: Rule, field: string, errors: FieldErrors): unknown {
  const { label } = rule;
  const topic = label + particle(label, '은', '는');
  const fail = (message: string) => {
    errors.push({ field, message });
    return undefined;
  };
  const unreadable = (message: string) => {
    errors.unreadable = true;
    return fail(message);
  };
  const required = `${label}${particle(label, '을', '를')} 입력해 주세요.`;
  const malformed = () => unreadable(`${label}${particle(label, '이', '가')} 올바르지 않습니다.`);

  if (value === undefined || value === null) return rule.optional ? undefined : unreadable(required);
  switch (rule.type) {
    case 'string': {
      if (typeof value !== 'string') return malformed();
      const length = [...value].length;
      if (rule.minLength !== undefined && length < rule.minLength) return fail(rule.minLength === 1 ? required : `${topic} ${rule.minLength}자 이상이어야 합니다.`);
      if (rule.maxLength !== undefined && length > rule.maxLength) return fail(`${topic} ${rule.maxLength}자 이하여야 합니다.`);
      if (rule.email && !EMAIL.test(value)) return fail('이메일 형식이 올바르지 않습니다.');
      if (rule.pattern && !rule.pattern.regex.test(value)) return fail(rule.pattern.message);
      return value;
    }
    case 'integer':
      if (typeof value !== 'number' || !Number.isSafeInteger(value)) return unreadable(`${topic} 정수여야 합니다.`);
      if (rule.minimum !== undefined && value < rule.minimum) return fail(`${topic} ${rule.minimum} 이상이어야 합니다.`);
      if (rule.maximum !== undefined && value > rule.maximum) return fail(`${topic} ${rule.maximum} 이하여야 합니다.`);
      return value;
    case 'enum':
      return typeof value === 'string' && rule.values.includes(value) ? value : malformed();
    case 'object': {
      if (typeof value !== 'object' || Array.isArray(value)) return malformed();
      const result: Record<string, unknown> = {};
      for (const [key, child] of Object.entries(rule.fields)) {
        const parsed = check((value as Record<string, unknown>)[key], child, field ? `${field}.${key}` : key, errors);
        if (parsed !== undefined) result[key] = parsed;
      }
      return result;
    }
    case 'array': {
      if (!Array.isArray(value)) return malformed();
      if (rule.maxItems !== undefined && value.length > rule.maxItems) return fail(`${topic} ${rule.maxItems}개 이하여야 합니다.`);
      return value.map((item, index) => check(item, rule.items, `${field}[${index}]`, errors));
    }
  }
}
