import { buscarContactoPorNombre, TOPE_MAXIMO_SOL } from '@/lib/solana/contacts';
import type { IntencionVoz } from '@/types/abuela';

export interface ExtraccionCruda {
  intencion?: 'TRANSFERIR' | 'CONSULTA' | 'CANCELAR' | 'NO_ENTENDIDO';
  destinatario?: string;
  monto?: number | null;
  concepto?: string | null;
}

export const SYSTEM_PROMPT_EXTRACCION = `Eres un asistente que ayuda a extraer datos de una petición de voz de un adulto mayor.
Responde ÚNICAMENTE con un JSON válido, sin markdown ni explicaciones, con esta forma:
{
  "intencion": "TRANSFERIR" | "CONSULTA" | "CANCELAR" | "NO_ENTENDIDO",
  "destinatario": string | undefined,
  "monto": number | null,
  "concepto": string | null
}

Reglas:
- Si pide enviar dinero, apoyo o pago a alguien, usa "TRANSFERIR".
- Si pregunta por saldo, estado o historial, usa "CONSULTA".
- Si dice cancelar, detener o no hacer nada, usa "CANCELAR".
- Si el texto está vacío, confuso o no se entiende, usa "NO_ENTENDIDO".
- Extrae "monto" como número (ej. 0.1) si se menciona; si no, null.
- Extrae "concepto" breve (ej. "medicinas", "comida") si se menciona; si no, null.`;

export function construirIntencionVoz(
  raw: ExtraccionCruda,
  transcripcionOriginal: string
): IntencionVoz {
  const intencion = raw.intencion ?? 'NO_ENTENDIDO';

  if (intencion === 'CANCELAR') {
    return {
      intencion: 'CANCELAR',
      textoLecturaPrevia:
        'De acuerdo, cancelamos esta acción. No se realizará ningún envío.',
    };
  }

  if (intencion === 'CONSULTA') {
    return {
      intencion: 'CONSULTA',
      textoLecturaPrevia:
        'Vamos a revisar tu información en pantalla con calma.',
    };
  }

  if (intencion === 'TRANSFERIR') {
    const contacto =
      buscarContactoPorNombre(raw.destinatario ?? '') ??
      buscarContactoPorNombre(transcripcionOriginal);

    const destinatarioNombre = contacto?.nombre ?? raw.destinatario?.trim();
    const monto = typeof raw.monto === 'number' && raw.monto > 0 ? raw.monto : undefined;
    const concepto = raw.concepto?.trim() || 'apoyo';

    if (!destinatarioNombre || !monto) {
      return {
        intencion: 'NO_ENTENDIDO',
        destinatario: destinatarioNombre,
        monto,
        concepto,
        textoLecturaPrevia:
          'No alcancé a escuchar bien a quién o cuánto enviar. ¿Puedes repetirlo despacio, por favor?',
      };
    }

    if (monto > TOPE_MAXIMO_SOL) {
      return {
        intencion: 'TRANSFERIR',
        destinatario: destinatarioNombre,
        monto,
        concepto,
        textoLecturaPrevia: `El monto de ${monto} supera el límite permitido de ${TOPE_MAXIMO_SOL} por operación. Por seguridad no podremos continuar con ese monto.`,
      };
    }

    return {
      intencion: 'TRANSFERIR',
      destinatario: destinatarioNombre,
      monto,
      concepto,
      textoLecturaPrevia: `Antes de continuar, te resumo: enviar ${monto} para ${destinatarioNombre}, por concepto de ${concepto}. ¿Confirmas que está bien?`,
    };
  }

  return {
    intencion: 'NO_ENTENDIDO',
    textoLecturaPrevia:
      'Perdón, no te entendí bien. Habla con calma y dime si quieres enviar un apoyo o consultar algo.',
  };
}