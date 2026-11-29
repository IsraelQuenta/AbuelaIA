"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { procesarAudio, type RespuestaVoz } from "@/lib/voice/voiceService";
import { buscarContactoPorNombre } from "@/lib/solana/contacts";
import ConfirmTransaction from "@/components/transactions/ConfirmTransaction";
import TransactionReceipt, {
  type EstadoConfirmacion,
} from "@/components/transactions/TransactionReceipt";
import type { ContactoPrueba } from "@/types/abuela";

type Fase =
  | "idle"
  | "requesting"
  | "recording"
  | "processing"
  | "result" // CONSULTA / CANCELAR / NO_ENTENDIDO
  | "confirming" // modal ConfirmTransaction abierto
  | "pending" // firma enviada, esperando confirmación
  | "confirmed" // tx confirmada
  | "failed" // tx fallida
  | "rejected" // rechazo en Phantom
  | "error";

interface DatosConfirmacion {
  nombre: string;
  direccion: string;
  monto: number;
  concepto?: string | null;
}

export default function VoiceRecorder() {
  const [fase, setFase] = useState<Fase>("idle");
  const [resultado, setResultado] = useState<RespuestaVoz | null>(null);
  const [confirmacion, setConfirmacion] = useState<DatosConfirmacion | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [explorerUrl, setExplorerUrl] = useState<string | null>(null);
  const [receiptStatus, setReceiptStatus] = useState<EstadoConfirmacion>("pending");
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const reiniciar = useCallback(() => {
    setFase("idle");
    setResultado(null);
    setConfirmacion(null);
    setSignature(null);
    setExplorerUrl(null);
    setError(null);
    setReceiptStatus("pending");
  }, []);

  /* -------------------------------------------------------------------- */
  /*                Envío a /api/voice y ruteo por intención              */
  /* -------------------------------------------------------------------- */
  const enviarAProcesar = useCallback(async (blob: Blob) => {
    try {
      setFase("processing");
      const data = await procesarAudio(blob);
      setResultado(data);

      const intencion = data.intencionVoz;

      if (intencion.intencion === "TRANSFERIR") {
        if (!intencion.destinatario || typeof intencion.monto !== "number") {
          setError("La intención vino incompleta. Intenta de nuevo.");
          setFase("error");
          return;
        }

        const contacto: ContactoPrueba | undefined = buscarContactoPorNombre(
          intencion.destinatario
        );
        const direccion = contacto?.walletPublicKey;

        if (!direccion) {
          setError(
            `No encontramos la dirección del contacto "${intencion.destinatario}".`
          );
          setFase("error");
          return;
        }

        setConfirmacion({
          nombre: contacto?.nombre ?? intencion.destinatario,
          direccion,
          monto: intencion.monto,
          concepto: intencion.concepto,
        });
        setFase("confirming");
        return;
      }

      // CONSULTA / CANCELAR / NO_ENTENDIDO → mostrar resultado inline
      setFase("result");
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo procesar el audio. Intenta de nuevo."
      );
      setFase("error");
    }
  }, []);

  /* -------------------------------------------------------------------- */
  /*                          Grabación de audio                          */
  /* -------------------------------------------------------------------- */
  const iniciarGrabacion = useCallback(async () => {
    setError(null);
    setResultado(null);
    setSignature(null);
    setExplorerUrl(null);
    setReceiptStatus("pending");

    if (typeof window === "undefined" || !navigator.mediaDevices) {
      setError("Tu navegador no soporta grabación de audio.");
      setFase("error");
      return;
    }

    try {
      setFase("requesting");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : undefined;

      const recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined
      );
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        chunksRef.current = [];
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        await enviarAProcesar(blob);
      };

      recorder.start();
      setFase("recording");
    } catch (err) {
      console.error(err);
      setError("No pudimos acceder al micrófono. Revisa los permisos.");
      setFase("error");
    }
  }, [enviarAProcesar]);

  const detenerGrabacion = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  }, []);

  /* -------------------------------------------------------------------- */
  /*               Confirmación: transacción confirmada                   */
  /* -------------------------------------------------------------------- */
  const onSignatureSent = useCallback(
    ({
      signature: sig,
      explorerUrl: url,
    }: {
      signature: string;
      explorerUrl: string;
    }) => {
      setSignature(sig);
      setExplorerUrl(url);
      setConfirmacion(null);
      setReceiptStatus("confirmed");
      setFase("confirmed");
    },
    []
  );

  const onRejected = useCallback((message: string) => {
    setConfirmacion(null);
    setError(message);
    setFase("rejected");
  }, []);

  /* -------------------------------------------------------------------- */
  /*                                Render                                */
  /* -------------------------------------------------------------------- */
  return (
    <section className="w-full max-w-xl mx-auto rounded-2xl border border-black/15 dark:border-white/20 bg-white dark:bg-zinc-900 p-6 shadow-sm text-lg">
      <h2 className="text-2xl font-bold mb-4 text-zinc-900 dark:text-zinc-50">
        Asistente de voz
      </h2>

      {/* idle */}
      {fase === "idle" && (
        <div className="flex flex-col gap-5">
          <p className="text-lg leading-relaxed text-zinc-700 dark:text-zinc-300">
            Presiona el botón y cuéntale a AbuelaIA qué necesitas. Por ejemplo:
            <em> “Manda 0.1 SOL a Hijo Juan para sus medicinas”.</em>
          </p>
          <button
            onClick={iniciarGrabacion}
            className="min-h-14 px-6 rounded-full bg-black text-white dark:bg-white dark:text-black text-lg font-semibold hover:opacity-90 transition cursor-pointer"
          >
            🎤 Comenzar a grabar
          </button>
        </div>
      )}

      {fase === "requesting" && (
        <p className="text-lg text-zinc-700 dark:text-zinc-300">
          Solicitando permiso al micrófono…
        </p>
      )}

      {fase === "recording" && (
        <div className="flex flex-col gap-5 items-center">
          <div className="flex items-center gap-2 text-red-600 dark:text-red-400 text-xl font-semibold">
            <span className="w-3.5 h-3.5 rounded-full bg-red-600 animate-pulse" />
            Grabando…
          </div>
          <button
            onClick={detenerGrabacion}
            className="min-h-14 w-full px-6 rounded-full bg-red-600 text-white text-lg font-semibold hover:bg-red-700 transition cursor-pointer"
          >
            ⏹ Detener y procesar
          </button>
        </div>
      )}

      {fase === "processing" && (
        <div className="flex flex-col items-center gap-3 py-4">
          <div className="w-8 h-8 border-4 border-zinc-300 border-t-zinc-900 dark:border-zinc-700 dark:border-t-zinc-100 rounded-full animate-spin" />
          <p className="text-lg text-zinc-700 dark:text-zinc-300">
            Procesando audio…
          </p>
        </div>
      )}

      {fase === "result" && resultado && (
        <div className="flex flex-col gap-4">
          <p className="text-base text-zinc-600 dark:text-zinc-400">
            Dijiste:{" "}
            <span className="italic">“{resultado.transcripcion}”</span>
          </p>
          <div className="rounded-xl border border-black/10 dark:border-white/15 bg-zinc-50 dark:bg-zinc-800/60 p-4 space-y-2">
            <p className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">
              {resultado.intencionVoz.textoLecturaPrevia}
            </p>
            {resultado.intencionVoz.intencion === "CANCELAR" && (
              <p className="text-lg text-amber-800 dark:text-amber-200">
                Operación cancelada. No se envió ningún monto.
              </p>
            )}
            {resultado.intencionVoz.intencion === "CONSULTA" && (
              <p className="text-lg text-zinc-700 dark:text-zinc-300">
                Esta consulta es informativa y no inicia ninguna transferencia.
              </p>
            )}
          </div>
          <button
            onClick={reiniciar}
            className="min-h-14 px-6 rounded-full border border-black/15 dark:border-white/20 text-lg font-semibold hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            Volver a empezar
          </button>
        </div>
      )}

      {(fase === "error" || fase === "rejected") && (
        <div className="flex flex-col gap-4">
          <p className="text-lg font-medium text-red-700 dark:text-red-400">
            {error}
          </p>
          <button
            onClick={reiniciar}
            className="min-h-14 px-6 rounded-full border border-black/15 dark:border-white/20 text-lg font-semibold hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            Volver a intentar
          </button>
        </div>
      )}

      {/* Modal de confirmación — SOLO cuando toca firmar */}
      {fase === "confirming" && confirmacion && (
        <ConfirmTransaction
          destinatarioNombre={confirmacion.nombre}
          destinatarioDireccion={confirmacion.direccion}
          monto={confirmacion.monto}
          concepto={confirmacion.concepto}
          onCancel={() => {
            setConfirmacion(null);
            setResultado((prev) =>
              prev
                ? {
                    ...prev,
                    intencionVoz: {
                      ...prev.intencionVoz,
                      intencion: "CANCELAR",
                      textoLecturaPrevia:
                        "Cancelaste el envío. No se realizó ninguna transacción.",
                    },
                  }
                : null
            );
            setFase("result");
          }}
          onSignatureSent={onSignatureSent}
          onRejected={onRejected}
        />
      )}

      {/* Comprobante — pending / confirmed / failed */}
      {(fase === "pending" || fase === "confirmed" || fase === "failed") &&
        signature && (
          <TransactionReceipt
            signature={signature}
            explorerUrl={
              explorerUrl ??
              `https://explorer.solana.com/tx/${signature}?cluster=devnet`
            }
            status={receiptStatus}
            onClose={reiniciar}
            onNewTransaction={reiniciar}
          />
        )}
    </section>
  );
}