// Piezas comunes de los formularios de reserva. Cada etiqueta va unida a su campo (for/id) para que
// los lectores de pantalla anuncien qué se pide en cada uno.
import { useId } from 'react';
import { CHANNELS, type Channel, type ClientInput } from '../../lib/booking/types';
import type { FormCopy } from './copy';

interface TextFieldProps {
  label: string;
  value: string | undefined;
  onChange: (value: string) => void;
  type?: 'email' | 'date';
  multiline?: boolean;
  placeholder?: string;
}

export function TextField({ label, value = '', onChange, type, multiline = false, placeholder }: TextFieldProps) {
  const id = useId();
  return (
    <div className="bk2-field">
      <label htmlFor={id}>{label}</label>
      {multiline ? (
        <textarea id={id} rows={2} value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={id} type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

type ClientPatch = (patch: Partial<ClientInput>) => void;

/** Nombre, email y WhatsApp: lo mínimo para confirmar la reserva. */
export function ContactFields({ copy, client, onChange }: { copy: FormCopy; client: ClientInput; onChange: ClientPatch }) {
  return (
    <>
      <TextField label={copy.name} value={client.name} onChange={(name) => onChange({ name })} />
      <TextField label={copy.email} type="email" value={client.email} onChange={(email) => onChange({ email })} />
      <TextField label={copy.phone} value={client.phone_whatsapp} onChange={(phone_whatsapp) => onChange({ phone_whatsapp })} />
    </>
  );
}

interface ChannelPickerProps {
  question: string;
  copy: FormCopy;
  client: ClientInput;
  onChange: ClientPatch;
}

/** Canal de confirmación (+ usuario de Telegram si se elige Telegram). */
export function ChannelPicker({ question, copy, client, onChange }: ChannelPickerProps) {
  const labelId = useId();
  const choose = (channel: Channel) => onChange({ channel });
  return (
    <>
      <div className="bk2-field">
        <label id={labelId}>{question}</label>
        <div className="bk2-ch" role="group" aria-labelledby={labelId}>
          {CHANNELS.map((channel) => (
            <button
              type="button"
              key={channel}
              className={`bk2-ch-opt ${client.channel === channel ? 'is-on' : ''}`}
              aria-pressed={client.channel === channel}
              onClick={() => choose(channel)}
            >
              {copy[channel]}
            </button>
          ))}
        </div>
      </div>
      {client.channel === 'telegram' && (
        <TextField
          label={copy.tgUser}
          value={client.telegram}
          placeholder={copy.tgPlaceholder}
          onChange={(telegram) => onChange({ telegram })}
        />
      )}
    </>
  );
}
