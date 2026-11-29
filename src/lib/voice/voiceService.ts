import type { IntencionVoz } from '@/types/abuela';

export interface RespuestaVoz {
  transcripcion: string;
  intencionVoz: IntencionVoz;
  audioBase64?: string;
  audioMimeType?: string;
}

export async function procesarAudio(audio: Blob): Promise<RespuestaVoz> {
  const formData = new FormData();

  // El campo "audio" coincide con formData.get('audio') en /api/voice
  formData.append('audio', audio, 'grabacion.webm');

  const response = await fetch('/api/voice', {
    method: 'POST',
    body: formData,
    // NO pongas Content-Type manualmente: fetch genera el boundary de multipart
  });

  if (!response.ok) {
    let detalle = '';
    try {
      detalle = await response.text();
    } catch {
      // Ignora si el cuerpo no se puede leer
    }
    throw new Error(
      `No se pudo procesar el audio (HTTP ${response.status})${
        detalle ? `: ${detalle}` : ''
      }`
    );
  }

  const data = (await response.json()) as RespuestaVoz;

  if (!data?.intencionVoz) {
    throw new Error('La respuesta de /api/voice no incluye intencionVoz.');
  }

  return data;
}