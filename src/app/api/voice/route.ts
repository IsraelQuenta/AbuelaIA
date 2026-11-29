import { NextResponse } from 'next/server';
import { construirIntencionVoz, SYSTEM_PROMPT_EXTRACCION, type ExtraccionCruda } from '@/lib/voice/prompt';

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
const ELEVENLABS_VOICE_ID = process.env.ELEVENLABS_VOICE_ID;

async function transcribirAudioConElevenLabs(audioFile: File): Promise<string> {
  if (!ELEVENLABS_API_KEY) {
    throw new Error('Falta ELEVENLABS_API_KEY en el servidor.');
  }

  const form = new FormData();
  form.append('file', audioFile);
  form.append('model_id', 'scribe_v1');
  form.append('language_code', 'spa');

  const res = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
    method: 'POST',
    headers: {
      'xi-api-key': ELEVENLABS_API_KEY,
    },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Error en ElevenLabs STT: ${res.status} ${errText}`);
  }

  const data = (await res.json()) as { text?: string };
  return data.text?.trim() ?? '';
}

async function extraerEstructura(transcripcion: string): Promise<ExtraccionCruda> {
  const textoLimpio = transcripcion.trim();
  if (!textoLimpio) {
    return { intencion: 'NO_ENTENDIDO' };
  }

  const lower = textoLimpio
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  // 1. Detección amplia de cancelación
  if (
    /\b(cancelar|cancela|cancelo|deten|detener|parar|para|olvidalo|dejalo|nada)\b/.test(lower) ||
    /\bno\s+(mandes|envies|transferir|transfieras|quiero|hacer)\b/.test(lower)
  ) {
    return { intencion: 'CANCELAR' };
  }

  // 2. Detección de consulta
  if (/\b(saldo|consulta|consultar|estado|cuanto tengo|historial)\b/.test(lower)) {
    return { intencion: 'CONSULTA' };
  }

  // 3. Solo marcar TRANSFERIR si hay verbo de envío o coincide con un contacto/monto
  const tieneVerboEnvio = /\b(manda|mandale|enviar|envia|enviale|transferir|transfiere|paga|pagar|apoyo)\b/.test(lower);
  const matchMonto = lower.match(/(\d+(?:[.,]\d+)?)/);
  const monto = matchMonto ? Number(matchMonto[1].replace(',', '.')) : null;

  if (!tieneVerboEnvio && monto === null) {
    return { intencion: 'NO_ENTENDIDO' };
  }

  const matchConcepto = textoLimpio.match(/(?:para|por)\s+([a-záéíóúñ\s]+)$/i);
  const concepto = matchConcepto ? matchConcepto[1].trim() : null;

  void SYSTEM_PROMPT_EXTRACCION;

  return {
    intencion: 'TRANSFERIR',
    destinatario: textoLimpio,
    monto,
    concepto,
  };
}

async function sintetizarVozConElevenLabs(texto: string): Promise<string> {
  if (!ELEVENLABS_API_KEY) {
    return '';
  }

  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE_ID}`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': ELEVENLABS_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: texto,
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability: 0.65,
          similarity_boost: 0.75,
          style: 0.1,
          use_speaker_boost: true,
        },
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Error en ElevenLabs TTS: ${res.status} ${errText}`);
  }

  const arrayBuffer = await res.arrayBuffer();
  return Buffer.from(arrayBuffer).toString('base64');
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const audioEntry = formData.get('audio');
    const transcriptEntry = formData.get('transcript');

    let transcripcion = '';

    if (audioEntry instanceof File && audioEntry.size > 0) {
      transcripcion = await transcribirAudioConElevenLabs(audioEntry);
    } else if (typeof transcriptEntry === 'string') {
      transcripcion = transcriptEntry;
    }

    const extraccion = await extraerEstructura(transcripcion);
    const resultado = construirIntencionVoz(extraccion, transcripcion);
    const audioBase64 = await sintetizarVozConElevenLabs(resultado.textoLecturaPrevia);

    return NextResponse.json({
      transcripcion,
      intencionVoz: resultado,
      audioBase64,
      audioMimeType: 'audio/mpeg',
    });
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error inesperado en voz';
    return NextResponse.json({ error: mensaje }, { status: 500 });
  }
}