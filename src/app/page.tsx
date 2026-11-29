"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import {
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Flower2,
  Hourglass,
  Mic,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Volume2,
  XCircle,
} from "lucide-react";
import WalletConnection from "@/components/wallet/WalletConnection";

type ScreenMode =
  | "home"
  | "confirm"
  | "signing"
  | "verifying"
  | "completed"
  | "cancelled"
  | "error";

type ListenState = "idle" | "listening" | "processing";

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: (event: {
    resultIndex: number;
    results: ArrayLike<
      ArrayLike<{ transcript: string }> & { isFinal?: boolean }
    >;
  }) => void;
  onerror: (event?: { error?: string }) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface IntentSummary {
  action: string;
  recipient: string;
  amountSol: number;
  concept: string;
  heardText?: string;
}

const LOGO_IMAGE_SRC = "/logo-abuela-ia.png";

const MAX_SOL_LIMIT = (() => {
  const envVal = Number(process.env.NEXT_PUBLIC_MAX_SOL_LIMIT);
  return Number.isFinite(envVal) && envVal > 0 ? envVal : 0.5;
})();

const DEMO_RECIPIENT_PUBKEY = "11111111111111111111111111111111";

const DEFAULT_INTENT: IntentSummary = {
  action: "Enviar apoyo",
  recipient: "A mi nieto Juan",
  amountSol: 0.1,
  concept: "Ayuda para el mandado",
  heardText: "Enviar 0,10 a mi nieto Juan para el mandado",
};

const QUICK_TESTS: IntentSummary[] = [
  {
    action: "Enviar apoyo",
    recipient: "A mi nieto Juan",
    amountSol: 0.1,
    concept: "Ayuda para el mandado",
    heardText: "Enviar 0,10 a mi nieto Juan para el mandado",
  },
  {
    action: "Enviar apoyo",
    recipient: "A mi nieto Juan",
    amountSol: 0.8,
    concept: "Ayuda extra",
    heardText: "Enviar 0,80 a mi nieto Juan para ayuda extra",
  },
];

function formatAmount(amountSol: number): string {
  return `${amountSol.toFixed(2).replace(".", ",")} (de prueba)`;
}

function speakText(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = "es-ES";
  utter.rate = 0.9;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utter);
}

function parseSpokenToIntent(spoken: string): IntentSummary {
  const clean = spoken.trim();
  if (!clean) return DEFAULT_INTENT;

  const numMatch = clean.match(/(\d+(?:[.,]\d+)?)/);
  const amountSol = numMatch
    ? parseFloat(numMatch[1].replace(",", "."))
    : 0.1;

  return {
    action: "Enviar apoyo",
    recipient: "A mi nieto Juan",
    amountSol: Number.isFinite(amountSol) ? amountSol : 0.1,
    concept: "Ayuda para el mandado",
    heardText: clean,
  };
}

export default function HomePage() {
  const { connection } = useConnection();
  const { publicKey, sendTransaction, connect, connected } = useWallet();

  const [screen, setScreen] = useState<ScreenMode>("home");
  const [listenState, setListenState] = useState<ListenState>("idle");
  const [largeText, setLargeText] = useState<boolean>(true);
  const [highContrast, setHighContrast] = useState<boolean>(false);
  const [logoMissing, setLogoMissing] = useState<boolean>(false);

  const [transcript, setTranscript] = useState<string>("");
  const [intent, setIntent] = useState<IntentSummary>(DEFAULT_INTENT);
  const [reasonMsg, setReasonMsg] = useState<string>("");
  const [txSignature, setTxSignature] = useState<string>("");
  const [completedAt, setCompletedAt] = useState<string>("");

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const manualActionRef = useRef<"none" | "cancel" | "confirm">("none");
  const transcriptRef = useRef<string>("");

  const exceedsLimit = useMemo(
    () => intent.amountSol > MAX_SOL_LIMIT,
    [intent.amountSol]
  );

  useEffect(() => {
    return () => {
      manualActionRef.current = "cancel";
      recognitionRef.current?.abort();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const processAudioText = useCallback(async (rawText: string) => {
    const clean = rawText.trim();
    setListenState("processing");

    let resolved: IntentSummary = parseSpokenToIntent(clean);

    try {
      const res = await fetch("/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: clean }),
      });
      if (res.ok) {
        const data = await res.json();
        resolved = {
          action: data.action || resolved.action,
          recipient: data.recipient || resolved.recipient,
          amountSol:
            typeof data.amountSol === "number"
              ? data.amountSol
              : resolved.amountSol,
          concept: data.concept || resolved.concept,
          heardText: clean || resolved.heardText,
        };
      }
    } catch {
      // Usa la interpretación local si el endpoint aún no responde
    }

    setIntent(resolved);
    setListenState("idle");
    setScreen("confirm");

    if (resolved.amountSol > MAX_SOL_LIMIT) {
      speakText("Esto supera el máximo permitido. Probemos con un monto menor.");
    } else {
      speakText(
        `Vas a ${resolved.action.toLowerCase()}, ${
          resolved.recipient
        }, por ${resolved.amountSol.toFixed(2).replace(".", ",")} de prueba, para ${
          resolved.concept
        }. ¿Confirmas?`
      );
    }
  }, []);

  const stopRecognizer = useCallback((mode: "cancel" | "confirm") => {
    manualActionRef.current = mode;
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      try {
        rec.stop();
      } catch {
        // Ignora si ya cerró
      }
    }
  }, []);

  const startListening = useCallback(() => {
    setReasonMsg("");
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    manualActionRef.current = "none";
    transcriptRef.current = "";
    setTranscript("");
    setListenState("listening");

    const SpeechRecognitionCtor =
      typeof window !== "undefined"
        ? (
            window as unknown as {
              SpeechRecognition?: new () => SpeechRecognitionInstance;
              webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
            }
          ).SpeechRecognition ||
          (
            window as unknown as {
              SpeechRecognition?: new () => SpeechRecognitionInstance;
              webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
            }
          ).webkitSpeechRecognition
        : undefined;

    if (!SpeechRecognitionCtor) {
      transcriptRef.current = DEFAULT_INTENT.heardText || "";
      setTranscript(transcriptRef.current);
      return;
    }

    try {
      recognitionRef.current?.abort();
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = "es-ES";
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        let full = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          full += event.results[i]?.[0]?.transcript || "";
        }
        const clean = full.trim();
        transcriptRef.current = clean;
        setTranscript(clean);
      };

      recognition.onerror = (event) => {
        const code = event?.error || "";
        if (code === "no-speech" && manualActionRef.current === "none") {
          return;
        }
        if (code === "aborted") return;

        recognitionRef.current = null;
        setListenState("idle");
        setReasonMsg(
          code === "not-allowed"
            ? "Activa el permiso del micrófono o usa un ejemplo rápido."
            : "No se pudo completar la escucha. Intenta de nuevo."
        );
      };

      recognition.onend = () => {
        if (manualActionRef.current !== "none") {
          recognitionRef.current = null;
          return;
        }
        try {
          recognition.start();
        } catch {
          recognitionRef.current = null;
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setListenState("idle");
      setReasonMsg("No se pudo iniciar el micrófono.");
    }
  }, []);

  const handleCancelAudio = () => {
    stopRecognizer("cancel");
    transcriptRef.current = "";
    setTranscript("");
    setListenState("idle");
    setReasonMsg("Cancelado por el usuario.");
    setScreen("cancelled");
    speakText("Operación cancelada.");
  };

  const handleConfirmAudio = () => {
    const captured = transcriptRef.current || transcript;
    stopRecognizer("confirm");
    void processAudioText(captured || DEFAULT_INTENT.heardText || "");
  };

  const handleConfirmOperation = async () => {
    if (exceedsLimit) return;

    setScreen("signing");
    setReasonMsg("");
    speakText(
      "Falta tu autorización para completar. Aprueba en la ventana que se abrió."
    );

    try {
      if (!connected || !publicKey) {
        await connect();
      }
      if (!publicKey) {
        setScreen("error");
        setReasonMsg("No se pudo completar (autorización pendiente).");
        return;
      }

      const lamports = Math.round(intent.amountSol * LAMPORTS_PER_SOL);
      const { blockhash, lastValidBlockHeight } =
        await connection.getLatestBlockhash("confirmed");

      const tx = new Transaction({
        recentBlockhash: blockhash,
        feePayer: publicKey,
      }).add(
        SystemProgram.transfer({
          fromPubkey: publicKey,
          toPubkey: new PublicKey(DEMO_RECIPIENT_PUBKEY),
          lamports,
        })
      );

      const sig = await sendTransaction(tx, connection);
      setTxSignature(sig);
      setScreen("verifying");

      await connection.confirmTransaction(
        { signature: sig, blockhash, lastValidBlockHeight },
        "confirmed"
      );

      setCompletedAt(
        new Date().toLocaleString("es-ES", {
          dateStyle: "medium",
          timeStyle: "short",
        })
      );
      setScreen("completed");
      speakText("¡Listo! Tu gestión quedó registrada.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message.toLowerCase() : "";
      if (msg.includes("reject") || msg.includes("cancel")) {
        setScreen("cancelled");
        setReasonMsg("Cancelado por el usuario.");
        speakText("Operación cancelada.");
      } else {
        setScreen("error");
        setReasonMsg("No se pudo completar (error de red o autorización).");
        speakText("No se pudo completar la operación.");
      }
    }
  };

  const resetToHome = () => {
    stopRecognizer("cancel");
    setTranscript("");
    setReasonMsg("");
    setTxSignature("");
    setCompletedAt("");
    setListenState("idle");
    setScreen("home");
  };

  const listenLabel =
    listenState === "listening"
      ? "Te estoy escuchando…"
      : listenState === "processing"
      ? "Un momento…"
      : "Toca para hablar";

  const shortCode = txSignature
    ? `${txSignature.slice(0, 6)}…${txSignature.slice(-6)}`
    : "";

  const explorerUrl = txSignature
    ? `https://explorer.solana.com/tx/${txSignature}?cluster=devnet`
    : "https://explorer.solana.com/?cluster=devnet";

  const cardClass = highContrast
    ? "rounded-3xl border-2 border-[#f3b5a5] bg-[#1e2c38] text-[#f2f7fa]"
    : "neu-card rounded-3xl text-foreground";

  return (
    <div
      className={`min-h-screen p-4 sm:p-6 ${
        highContrast
          ? "bg-[#152029] text-[#f2f7fa]"
          : "bg-background text-foreground"
      }`}
    >
      <div className="neu-card mx-auto grid max-w-6xl gap-5 rounded-[34px] p-4 sm:p-6 lg:grid-cols-[300px_1fr]">
        {/* Barra lateral neumórfica: Logo de AbuelaIA arriba de Dispositivo listo */}
        <aside className="sidebar-neu flex flex-col justify-between gap-6 rounded-[28px] p-5">
          <div className="space-y-5">
            {/* Logo de AbuelaIA cargado desde imagen */}
            <div className="flex items-center gap-3.5 rounded-3xl border border-white/15 bg-sidebar-surface/90 p-3.5 shadow-inner">
              <div className="clay-pill flex h-15 w-15 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-accent-primary animate-clay-float">
                {!logoMissing ? (
                  <img
                    src={LOGO_IMAGE_SRC}
                    alt="Logo AbuelaAI"
                    onError={() => setLogoMissing(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Sparkles className="h-7 w-7 text-white" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-xl font-bold tracking-tight">
                  AbuelaAI
                </h1>
                <p className="text-sm text-sidebar-text/80">
                  Asistente amigable
                </p>
              </div>
            </div>

            {/* Bloque Dispositivo listo justo debajo del logo */}
            <div
              aria-label="Dispositivo listo"
              className="rounded-3xl border border-white/15 bg-sidebar-surface p-4"
            >
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className={`inline-block h-4 w-4 shrink-0 rounded-full ${
                    connected
                      ? "bg-accent-secondary animate-pulse"
                      : "bg-accent-coral"
                  }`}
                />
                <span className="text-lg font-bold leading-snug">
                  {connected ? "Dispositivo listo" : "Conectar dispositivo"}
                </span>
              </div>

              <p className="mt-1.5 text-sm text-sidebar-text/80">
                {connected
                  ? "Conexión lista para ayudarte."
                  : "Conecta tu dispositivo para continuar."}
              </p>

              <div className="mt-4 w-full">
                <WalletConnection />
              </div>
            </div>

            {/* Navegación neumórfica */}
            <nav aria-label="Pasos de la aplicación" className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={resetToHome}
                className={`flex min-h-[52px] items-center gap-3 rounded-2xl px-4 py-2.5 text-left font-bold transition ${
                  largeText ? "text-lg" : "text-base"
                } ${
                  screen === "home"
                    ? "clay-pill bg-accent-primary text-white"
                    : "bg-sidebar-surface/55 text-sidebar-text/90 hover:bg-sidebar-surface"
                }`}
              >
                <Mic className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Escucha</span>
              </button>

              <button
                type="button"
                onClick={() => setScreen("confirm")}
                className={`flex min-h-[52px] items-center gap-3 rounded-2xl px-4 py-2.5 text-left font-bold transition ${
                  largeText ? "text-lg" : "text-base"
                } ${
                  screen === "confirm"
                    ? "clay-pill bg-accent-primary text-white"
                    : "bg-sidebar-surface/55 text-sidebar-text/90 hover:bg-sidebar-surface"
                }`}
              >
                <ClipboardList className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Resumen</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setScreen(txSignature ? "completed" : "signing")
                }
                className={`flex min-h-[52px] items-center gap-3 rounded-2xl px-4 py-2.5 text-left font-bold transition ${
                  largeText ? "text-lg" : "text-base"
                } ${
                  screen === "signing" ||
                  screen === "verifying" ||
                  screen === "completed"
                    ? "clay-pill bg-accent-primary text-white"
                    : "bg-sidebar-surface/55 text-sidebar-text/90 hover:bg-sidebar-surface"
                }`}
              >
                <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Comprobante</span>
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-2.5 rounded-2xl bg-sidebar-surface/65 p-3.5 text-sm text-sidebar-text/85">
            <Flower2 className="h-5 w-5 shrink-0 text-accent-secondary" aria-hidden="true" />
            <span>Espacio tranquilo, claro y a tu ritmo.</span>
          </div>
        </aside>

        {/* Columna principal */}
        <main className="flex flex-col gap-5">
          {/* Cabecera superior */}
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div className="neu-card flex items-center gap-3 rounded-full px-5 py-2.5">
              <ShieldCheck
                className="h-5 w-5 text-accent-primary"
                aria-hidden="true"
              />
              <span className="text-lg font-bold">AbuelaAI</span>
              <span className="rounded-full bg-accent-secondary/25 px-3 py-0.5 text-sm font-bold text-accent-secondary">
                Soft UI · Voz
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setLargeText((v) => !v)}
                className={`neu-card min-h-[44px] rounded-2xl px-4 py-2 font-bold ${
                  largeText ? "text-base" : "text-sm"
                } ${highContrast ? "text-[#f3b5a5]" : ""}`}
              >
                {largeText ? "Texto grande: Sí" : "Texto grande"}
              </button>

              <button
                type="button"
                onClick={() => setHighContrast((v) => !v)}
                className={`min-h-[44px] rounded-2xl px-4 py-2 font-bold ${
                  largeText ? "text-base" : "text-sm"
                } ${
                  highContrast
                    ? "clay-pill bg-accent-coral text-white"
                    : "neu-card"
                }`}
              >
                {highContrast ? "Alto contraste: Sí" : "Alto contraste"}
              </button>
            </div>
          </header>

          {/* Banner principal Glassmorphic con personaje 3D y saludo personalizado */}
          <section
            aria-label="Bienvenida"
            className="glass-banner animate-card-reveal flex flex-col items-center justify-between gap-5 rounded-3xl p-6 sm:flex-row sm:p-7"
          >
            <div className="flex items-center gap-4">
              <div className="clay-pill flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-3xl bg-accent-lavender/35 animate-clay-float">
                {!logoMissing ? (
                  <img
                    src={LOGO_IMAGE_SRC}
                    alt="Personaje 3D de AbuelaAI"
                    onError={() => setLogoMissing(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Sparkles className="h-9 w-9 text-accent-primary" aria-hidden="true" />
                )}
              </div>

              <div>
                <p className="text-sm font-bold uppercase tracking-wider text-accent-primary">
                  Acompañamiento por voz
                </p>
                <h2
                  className={`mt-1 font-bold leading-tight ${
                    largeText ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl"
                  }`}
                >
                  Hola, ¿en qué te ayudo hoy?
                </h2>
                <p className="mt-1 text-base opacity-80">
                  Te escucho con calma, te leo el resumen y esperamos tu confirmación.
                </p>
              </div>
            </div>

            <div className="neu-card flex shrink-0 items-center gap-2.5 rounded-2xl px-4 py-2.5 text-sm font-bold text-accent-sage">
              <Flower2 className="h-5 w-5" aria-hidden="true" />
              <span>Ambiente calmado</span>
            </div>
          </section>

          {/* Tarjetas neumórficas en tonos apagados (azul, menta, lavanda, coral) */}
          <section
            aria-label="Resumen de estado"
            className="grid grid-cols-2 gap-4 sm:grid-cols-4"
          >
            <div className="neu-card rounded-3xl p-4">
              <span className="clay-pill inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-primary text-white">
                <Mic className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-3 text-base font-bold">Voz</p>
              <p className="text-sm opacity-80">Escucha continua</p>
            </div>

            <div className="neu-card rounded-3xl p-4">
              <span className="clay-pill inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-secondary text-white">
                <ClipboardList className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-3 text-base font-bold">Resumen</p>
              <p className="text-sm opacity-80">Lectura previa</p>
            </div>

            <div className="neu-card rounded-3xl p-4">
              <span className="clay-pill inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-lavender text-white">
                <Check className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-3 text-base font-bold">Tope</p>
              <p className="text-sm opacity-80">Límite seguro</p>
            </div>

            <div className="neu-card rounded-3xl p-4">
              <span className="clay-pill inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-coral text-white">
                <ReceiptText className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-3 text-base font-bold">Recibo</p>
              <p className="text-sm opacity-80">Comprobante claro</p>
            </div>
          </section>

          {/* PANTALLA 1 — INICIO / ESCUCHA */}
          {screen === "home" && (
            <>
              <section
                aria-live="polite"
                className={`animate-card-reveal flex flex-col items-center p-7 text-center sm:p-9 ${cardClass}`}
              >
                <p
                  className={`mb-5 font-bold ${
                    largeText ? "text-3xl" : "text-2xl"
                  }`}
                >
                  {listenLabel}
                </p>

                <div className="relative flex items-center justify-center py-2">
                  {listenState === "listening" && (
                    <span
                      aria-hidden="true"
                      className="absolute h-40 w-40 rounded-full bg-accent-secondary/35 animate-listen-ripple"
                    />
                  )}

                  <button
                    type="button"
                    onClick={
                      listenState === "idle" ? startListening : handleConfirmAudio
                    }
                    disabled={listenState === "processing"}
                    aria-label={listenLabel}
                    className={`clay-pill relative z-10 flex h-40 w-40 flex-col items-center justify-center rounded-full font-bold text-white transition disabled:opacity-60 ${
                      listenState === "listening"
                        ? "bg-accent-coral animate-listen-core"
                        : "bg-accent-primary hover:brightness-105"
                    }`}
                  >
                    {listenState === "processing" ? (
                      <Hourglass className="h-12 w-12" aria-hidden="true" />
                    ) : (
                      <Mic className="h-12 w-12" aria-hidden="true" />
                    )}
                    <span className="mt-2 text-lg">
                      {listenState === "listening"
                        ? "Escuchando"
                        : listenState === "processing"
                        ? "Espera"
                        : "Hablar"}
                    </span>
                  </button>
                </div>

                {listenState === "listening" && (
                  <div
                    className="mt-5 flex h-8 items-center justify-center gap-2"
                    aria-hidden="true"
                  >
                    <span className="h-7 w-2.5 rounded-full bg-accent-primary animate-wave-bar" />
                    <span className="h-7 w-2.5 rounded-full bg-accent-secondary animate-wave-bar [animation-delay:150ms]" />
                    <span className="h-7 w-2.5 rounded-full bg-accent-lavender animate-wave-bar [animation-delay:300ms]" />
                    <span className="h-7 w-2.5 rounded-full bg-accent-coral animate-wave-bar [animation-delay:450ms]" />
                  </div>
                )}

                <div className="neu-card mt-6 w-full rounded-2xl p-4 text-left">
                  <p className="text-base font-bold opacity-80">
                    Audio detectado:
                  </p>
                  <p
                    className={`mt-1 font-semibold ${
                      largeText ? "text-xl" : "text-lg"
                    }`}
                  >
                    {transcript
                      ? `“${transcript}”`
                      : listenState === "listening"
                      ? "Habla con calma. Usa Confirmar para procesar el audio o Cancelar para detener."
                      : "Toca «Hablar» o elige un ejemplo de prueba."}
                  </p>
                </div>

                {reasonMsg && (
                  <p
                    role="alert"
                    className="mt-4 flex w-full items-center gap-2 rounded-2xl border border-accent-alert/40 bg-accent-alert/15 px-4 py-3 text-lg font-bold text-accent-alert"
                  >
                    <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>{reasonMsg}</span>
                  </p>
                )}

                {/* Botones para Cancelar o Confirmar y procesar el audio */}
                <div className="mt-6 grid w-full grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={handleCancelAudio}
                    className="clay-pill flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-accent-alert px-5 py-3 text-xl font-bold text-white hover:brightness-105"
                  >
                    <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Cancelar</span>
                  </button>

                  <button
                    type="button"
                    disabled={listenState === "processing"}
                    onClick={handleConfirmAudio}
                    className="clay-pill flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-accent-coral px-5 py-3 text-xl font-bold text-white hover:brightness-105 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Confirmar</span>
                  </button>
                </div>
              </section>

              {/* Dos tarjetas neumórficas inferiores */}
              <section
                aria-label="Pruebas rápidas"
                className="grid gap-5 md:grid-cols-2"
              >
                {QUICK_TESTS.map((item, idx) => (
                  <div
                    key={item.heardText}
                    className={`animate-card-reveal flex flex-col justify-between p-6 ${cardClass}`}
                  >
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-accent-lavender/20 px-3 py-1 text-sm font-bold text-accent-primary">
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                        <span>{idx === 0 ? "Gestión normal" : "Prueba de tope"}</span>
                      </span>
                      <h2 className="mt-3 text-xl font-bold">
                        {item.action} · {formatAmount(item.amountSol)}
                      </h2>
                      <p className="mt-1 text-base opacity-80">
                        {item.recipient} — {item.concept}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setIntent(item);
                        setScreen("confirm");
                      }}
                      className="clay-pill mt-5 min-h-[48px] w-full rounded-2xl bg-accent-primary px-4 py-2.5 text-lg font-bold text-white hover:brightness-105"
                    >
                      Revisar resumen
                    </button>
                  </div>
                ))}
              </section>
            </>
          )}

          {/* PANTALLA 2 — RESUMEN Y CONFIRMACIÓN */}
          {screen === "confirm" && (
            <section className={`animate-card-reveal p-7 sm:p-9 ${cardClass}`}>
              <h2 className="text-3xl font-bold">Revisa antes de confirmar</h2>
              <p className="mt-2 text-xl opacity-85">
                Lee el resumen y elige si deseas continuar.
              </p>

              <dl className="neu-card mt-6 space-y-4 rounded-2xl p-6 text-xl">
                <div className="flex flex-col justify-between gap-1 border-b border-white/30 pb-3 sm:flex-row">
                  <dt className="font-bold opacity-80">Acción:</dt>
                  <dd className="font-bold">{intent.action}</dd>
                </div>
                <div className="flex flex-col justify-between gap-1 border-b border-white/30 pb-3 sm:flex-row">
                  <dt className="font-bold opacity-80">Destinatario:</dt>
                  <dd className="font-bold">{intent.recipient}</dd>
                </div>
                <div className="flex flex-col justify-between gap-1 border-b border-white/30 pb-3 sm:flex-row">
                  <dt className="font-bold opacity-80">Monto:</dt>
                  <dd className="font-bold text-accent-primary">
                    {formatAmount(intent.amountSol)}
                  </dd>
                </div>
                <div className="flex flex-col justify-between gap-1 sm:flex-row">
                  <dt className="font-bold opacity-80">Concepto:</dt>
                  <dd className="font-bold">{intent.concept}</dd>
                </div>
              </dl>

              {exceedsLimit && (
                <div
                  role="alert"
                  className="mt-6 flex items-center gap-2.5 rounded-2xl border border-accent-alert/40 bg-accent-alert/15 p-5 text-xl font-bold text-accent-alert"
                >
                  <AlertTriangle className="h-6 w-6 shrink-0" aria-hidden="true" />
                  <span>
                    Esto supera el máximo permitido. Probemos con un monto menor.
                  </span>
                </div>
              )}

              <div className="mt-7 flex flex-col gap-3.5">
                <button
                  type="button"
                  onClick={() =>
                    speakText(
                      exceedsLimit
                        ? "Esto supera el máximo permitido. Probemos con un monto menor."
                        : `Vas a ${intent.action.toLowerCase()}, ${
                            intent.recipient
                          }, por ${intent.amountSol
                            .toFixed(2)
                            .replace(".", ",")} de prueba, para ${
                            intent.concept
                          }. ¿Confirmas?`
                    )
                  }
                  className="neu-card flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-xl font-bold"
                >
                  <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Repetir resumen en voz</span>
                </button>

                <button
                  type="button"
                  disabled={exceedsLimit}
                  onClick={handleConfirmOperation}
                  className="clay-pill flex min-h-[62px] w-full items-center justify-center gap-2 rounded-2xl bg-accent-sage px-6 py-4 text-2xl font-bold text-white hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
                  <span>Sí, confirmar</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setReasonMsg("Cancelado por el usuario.");
                    setScreen("cancelled");
                  }}
                  className="clay-pill flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-accent-alert px-6 py-3 text-xl font-bold text-white hover:brightness-105"
                >
                  <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>No, cancelar</span>
                </button>
              </div>
            </section>
          )}

          {/* PANTALLA 3 — FIRMA EN DISPOSITIVO */}
          {screen === "signing" && (
            <section className={`animate-card-reveal p-8 text-center ${cardClass}`}>
              <h2 className="text-3xl font-bold">
                Falta tu autorización para completar.
              </h2>
              <p className="mt-4 text-xl opacity-85">
                Aprueba en la ventana que se abrió.
              </p>
              <p className="mt-3 flex items-center justify-center gap-2 text-xl font-bold text-accent-primary animate-pulse">
                <Hourglass className="h-5 w-5" aria-hidden="true" />
                <span>Esperando aprobación…</span>
              </p>

              <div className="mt-6 flex justify-center">
                <WalletConnection />
              </div>

              <div className="mt-8 flex flex-col gap-3.5">
                <button
                  type="button"
                  onClick={handleConfirmOperation}
                  className="clay-pill flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-accent-primary px-6 py-4 text-xl font-bold text-white hover:brightness-105"
                >
                  <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Abrir autorización</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setReasonMsg("Cancelado por el usuario.");
                    setScreen("cancelled");
                  }}
                  className="clay-pill flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-accent-alert px-6 py-3 text-xl font-bold text-white hover:brightness-105"
                >
                  <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Cancelar</span>
                </button>
              </div>
            </section>
          )}

          {/* PANTALLA 4 — RECIBO / COMPROBANTE */}
          {(screen === "verifying" || screen === "completed") && (
            <section className={`animate-card-reveal p-7 sm:p-9 ${cardClass}`}>
              <h2 className="flex items-center gap-2.5 text-3xl font-bold text-accent-sage">
                {screen === "verifying" ? (
                  <Hourglass className="h-7 w-7 shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-7 w-7 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {screen === "verifying"
                    ? "Estamos verificando tu operación…"
                    : "¡Listo! Tu gestión quedó registrada."}
                </span>
              </h2>

              <dl className="neu-card mt-6 space-y-4 rounded-2xl p-6 text-xl">
                <div className="flex flex-col justify-between gap-1 border-b border-white/30 pb-3 sm:flex-row">
                  <dt className="font-bold opacity-80">Acción:</dt>
                  <dd className="font-bold">{intent.action}</dd>
                </div>
                <div className="flex flex-col justify-between gap-1 border-b border-white/30 pb-3 sm:flex-row">
                  <dt className="font-bold opacity-80">Destinatario:</dt>
                  <dd className="font-bold">{intent.recipient}</dd>
                </div>
                <div className="flex flex-col justify-between gap-1 border-b border-white/30 pb-3 sm:flex-row">
                  <dt className="font-bold opacity-80">Monto:</dt>
                  <dd className="font-bold">{formatAmount(intent.amountSol)}</dd>
                </div>
                {completedAt && (
                  <div className="flex flex-col justify-between gap-1 border-b border-white/30 pb-3 sm:flex-row">
                    <dt className="font-bold opacity-80">Fecha y hora:</dt>
                    <dd className="font-bold">{completedAt}</dd>
                  </div>
                )}
                {shortCode && (
                  <div className="flex flex-col justify-between gap-1 sm:flex-row">
                    <dt className="font-bold opacity-80">Comprobante:</dt>
                    <dd className="font-mono text-lg font-bold">{shortCode}</dd>
                  </div>
                )}
              </dl>

              <div className="mt-7 flex flex-col gap-3.5">
                <a
                  href={explorerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="neu-card flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl px-6 py-4 text-xl font-bold"
                >
                  <ExternalLink className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Ver comprobante</span>
                </a>

                <button
                  type="button"
                  onClick={resetToHome}
                  className="clay-pill min-h-[62px] w-full rounded-2xl bg-accent-sage px-6 py-4 text-2xl font-bold text-white hover:brightness-105"
                >
                  Hacer otra gestión
                </button>
              </div>
            </section>
          )}

          {/* PANTALLA 5 — CANCELACIÓN / ERROR */}
          {(screen === "cancelled" || screen === "error") && (
            <section className={`animate-card-reveal p-8 text-center ${cardClass}`}>
              <h2 className="flex items-center justify-center gap-2.5 text-3xl font-bold text-accent-alert">
                {screen === "cancelled" ? (
                  <XCircle className="h-7 w-7 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-7 w-7 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {screen === "cancelled"
                    ? "Operación cancelada"
                    : "No pudimos completar la gestión"}
                </span>
              </h2>
              <p className="mt-4 text-xl opacity-85">
                {reasonMsg ||
                  (screen === "cancelled"
                    ? "Cancelado por el usuario."
                    : "No se pudo completar (error de red o autorización).")}
              </p>

              <div className="mt-8 flex flex-col gap-3.5">
                <button
                  type="button"
                  onClick={() => setScreen("confirm")}
                  className="clay-pill min-h-[58px] w-full rounded-2xl bg-accent-coral px-6 py-4 text-xl font-bold text-white hover:brightness-105"
                >
                  Volver a intentar
                </button>

                <button
                  type="button"
                  onClick={resetToHome}
                  className="neu-card min-h-[56px] w-full rounded-2xl px-6 py-3 text-xl font-bold"
                >
                  Volver al inicio
                </button>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}