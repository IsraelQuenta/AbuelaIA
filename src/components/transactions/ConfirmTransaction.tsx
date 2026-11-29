"use client";

import { useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { prepararTransaccion } from "@/lib/solana/prepararTransaccion";
import { firmarYEnviar } from "@/lib/solana/firmarYEnviar";

const MAX_SOL = (() => {
  const raw = Number(process.env.NEXT_PUBLIC_MAX_SOL_LIMIT ?? 0.5);
  return Number.isFinite(raw) && raw > 0 ? raw : 0.5;
})();

type Estado = "idle" | "signing" | "error";

export interface ConfirmTransactionProps {
  destinatarioNombre: string;
  destinatarioDireccion: string;
  monto: number;
  concepto?: string | null;
  onCancel: () => void;
  onSignatureSent: (payload: { signature: string; explorerUrl: string }) => void;
  onRejected: (message: string) => void;
}

export default function ConfirmTransaction({
  destinatarioNombre,
  destinatarioDireccion,
  monto,
  concepto,
  onCancel,
  onSignatureSent,
  onRejected,
}: ConfirmTransactionProps) {
  const [estado, setEstado] = useState<Estado>("idle");
  const [error, setError] = useState<string | null>(null);

  const { connection } = useConnection();
  const wallet = useWallet();

  const excedeLimite = monto > MAX_SOL;
  const sinWallet = !wallet.publicKey || !wallet.signTransaction;
  const bloqueado = excedeLimite || sinWallet || estado === "signing";

  const handleConfirmar = async () => {
    setError(null);
    try {
      if (monto > MAX_SOL) {
        throw new Error(`El monto supera el límite permitido de ${MAX_SOL} SOL`);
      }
      if (!wallet.publicKey) {
        throw new Error("Conecta tu wallet antes de confirmar.");
      }
      if (!wallet.sendTransaction) {
        throw new Error("Tu wallet no expone sendTransaction.");
      }

      const { serializedTransaction } = await prepararTransaccion({
        fromPubkey: wallet.publicKey,
        destinatario: destinatarioDireccion,
        monto,
        connection,
      });

      const serializedTransactionBase64 = uint8ToBase64(serializedTransaction);

      setEstado("signing");
      const { signature, explorerUrl } = await firmarYEnviar(
        serializedTransactionBase64,
        (tx, conn) => wallet.sendTransaction!(tx, conn)
      );

      setEstado("idle");
      onSignatureSent({ signature, explorerUrl });
    } catch (err) {
      if (esRechazoUsuario(err)) {
        setEstado("idle");
        setError(null);
        onRejected(
          "Cancelaste la firma en Phantom. No se envió ninguna transacción."
        );
      } else {
        setEstado("error");
        setError(
          err instanceof Error
            ? err.message
            : "No se pudo completar la transacción."
        );
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-tx-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-zinc-900 p-6 shadow-xl text-lg">
        <h3
          id="confirm-tx-title"
          className="text-2xl font-bold text-zinc-900 dark:text-zinc-50 mb-4"
        >
          Resumen de transferencia
        </h3>

        <div className="flex flex-col gap-3 mb-6 text-lg">
          <Row etiqueta="Destinatario" valor={destinatarioNombre} />
          <Row
            etiqueta="Dirección pública"
            valor={truncarDireccion(destinatarioDireccion)}
            mono
            title={destinatarioDireccion}
          />
          <Row
            etiqueta="Monto"
            valor={`${monto} SOL`}
            resaltado={excedeLimite}
          />
          <Row
            etiqueta="Límite"
            valor={`${MAX_SOL.toFixed(2)} SOL`}
            resaltado={excedeLimite}
          />
          {concepto && <Row etiqueta="Concepto" valor={concepto} />}
        </div>

        {excedeLimite && (
          <div className="mb-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-4">
            <p className="text-lg font-medium text-red-700 dark:text-red-300">
              El monto supera el límite permitido de {MAX_SOL} SOL.
            </p>
          </div>
        )}

        {sinWallet && !excedeLimite && (
          <div className="mb-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 p-4">
            <p className="text-lg font-medium text-amber-800 dark:text-amber-200">
              Conecta tu wallet para poder firmar la transacción.
            </p>
          </div>
        )}

        {estado === "error" && error && (
          <div className="mb-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-4">
            <p className="text-lg font-medium text-red-700 dark:text-red-300">
              {error}
            </p>
          </div>
        )}

        {estado === "signing" && (
          <div className="mb-4 flex items-center gap-3 text-lg text-zinc-700 dark:text-zinc-300">
            <span className="w-5 h-5 border-2 border-zinc-300 border-t-zinc-900 dark:border-zinc-700 dark:border-t-zinc-100 rounded-full animate-spin" />
            Esperando confirmación en Phantom…
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={onCancel}
            disabled={estado === "signing"}
            className="flex-1 min-h-14 px-5 rounded-full border border-black/15 dark:border-white/20 text-lg font-semibold hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-50 cursor-pointer"
          >
            No, cancelar
          </button>
          <button
            onClick={handleConfirmar}
            disabled={bloqueado}
            className="flex-1 min-h-14 px-5 rounded-full bg-black text-white dark:bg-white dark:text-black text-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {estado === "signing" ? "Firmando…" : "Confirmar"}
          </button>
        </div>

        <p className="mt-4 text-base text-zinc-600 dark:text-zinc-400 text-center">
          Operación de prueba en Solana Devnet. El backend también valida el
          límite antes de enviar.
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*                              Helpers                               */
/* ------------------------------------------------------------------ */

function Row({
  etiqueta,
  valor,
  resaltado,
  mono,
  title,
}: {
  etiqueta: string;
  valor: string;
  resaltado?: boolean;
  mono?: boolean;
  title?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-zinc-600 dark:text-zinc-400">{etiqueta}</span>
      <span
        title={title}
        className={[
          "text-right font-semibold",
          mono ? "font-mono" : "",
          resaltado
            ? "text-red-600 dark:text-red-400"
            : "text-zinc-900 dark:text-zinc-50",
        ].join(" ")}
      >
        {valor}
      </span>
    </div>
  );
}

function truncarDireccion(addr: string): string {
  if (!addr) return "—";
  if (addr.length <= 12) return addr;
  return `${addr.slice(0, 4)}…${addr.slice(-4)}`;
}

function esRechazoUsuario(err: unknown): boolean {
  if (!err) return false;
  const e = err as {
    code?: number;
    name?: string;
    message?: string;
    error?: { code?: number; message?: string };
  };
  if (e.code === 4001) return true;
  if (e.error?.code === 4001) return true;
  if (e.name === "WalletSignTransactionError") return true;
  if (e.name === "WalletSignMessageError") return true;
  const msg = `${e.message ?? ""} ${e.error?.message ?? ""}`.toLowerCase();
  return (
    msg.includes("user rejected") ||
    msg.includes("rejected the request") ||
    msg.includes("user denied") ||
    msg.includes("request rejected")
  );
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000; // 32 KB
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(
      ...Array.from(bytes.subarray(i, i + chunk))
    );
  }
  return btoa(binary);
}