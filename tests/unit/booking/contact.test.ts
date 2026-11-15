// Reglas de contacto compartidas por los formularios y /api/checkout.
import { describe, expect, it } from 'vitest';
import { DEFAULT_CHANNEL, contactProblem, isChannel, isValidEmail } from '../../../src/lib/booking/contact';
import { CHANNELS } from '../../../src/lib/booking/types';

const contact = { name: 'Ana', email: 'ana@example.com', phone_whatsapp: '+34600000000' };

describe('isValidEmail', () => {
  it.each(['ana@example.com', 'ana.maria+boda@sub.example.co.uk', '  ana@example.com  ', 'ANA@EXAMPLE.ES'])('acepta %j', (email) => {
    expect(isValidEmail(email)).toBe(true);
  });

  it.each(['', 'ana', 'ana@', '@example.com', 'ana@example', 'ana gmail.com', 'ana@exa mple.com', 'ana@@example.com'])(
    'rechaza %j',
    (email) => {
      expect(isValidEmail(email)).toBe(false);
    },
  );
});

describe('isChannel', () => {
  it('acepta los tres canales del selector', () => {
    for (const c of CHANNELS) expect(isChannel(c)).toBe(true);
  });

  it.each(['', 'email', 'WhatsApp', null, undefined, 1, {}])('rechaza %j', (value) => {
    expect(isChannel(value)).toBe(false);
  });

  it('el canal por defecto es WhatsApp (el que viene marcado)', () => {
    expect(DEFAULT_CHANNEL).toBe('whatsapp');
    expect(isChannel(DEFAULT_CHANNEL)).toBe(true);
  });
});

describe('contactProblem', () => {
  it('null con nombre, email válido y WhatsApp', () => {
    expect(contactProblem(contact)).toBeNull();
  });

  it.each(['name', 'email', 'phone_whatsapp'] as const)('«required» si falta %s o solo tiene espacios', (field) => {
    expect(contactProblem({ ...contact, [field]: '' })).toBe('required');
    expect(contactProblem({ ...contact, [field]: '   ' })).toBe('required');
  });

  it('«invalidEmail» con un email incompleto', () => {
    expect(contactProblem({ ...contact, email: 'ana@gmail' })).toBe('invalidEmail');
  });

  it('los campos vacíos tienen prioridad sobre el email mal escrito', () => {
    expect(contactProblem({ name: '', email: 'ana', phone_whatsapp: '' })).toBe('required');
  });
});
