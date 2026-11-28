"use client";

import { useState } from "react";

/* -------------------------------------------------------------------------- */
/*                                   Tipos                                    */
/* -------------------------------------------------------------------------- */

export type EstadoConfirmacion = "pending" | "confirmed" | "failed";

export interface TransactionReceiptProps {
  signature: string;
  explorerUrl: string;
  status: EstadoConfirmacion;
  onClose?: () => void;
  onNewTransaction?: () => void;
}

/* -------------------------------------------------------------------------- */
/*                          Derivación del cluster                            */
/* -------------------------------------------------------------------------- */

function inferirCluster(): string {
  const url = process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? "";
  if (url.includes("mainnet")) return "mainnet-beta";
  if (url.includes("testnet")) return "testnet";
  return "devnet";
}

export function construirExplorerUrl(signature: string): string {
  const cluster = inferirCluster();
  const base = `https://explorer.solana.com/tx/${signature}`;
  return cluster === "mainnet-beta" ? base : `${base}?cluster=${cluster}`;
}

/* -------------------------------------------------------------------------- */
/*                                 Componente                                 */
/* -------------------------------------------------------------------------- */

export default function TransactionReceipt({
  signature,
  explorerUrl,
  status,
  onClose,
  onNewTransaction,
}: TransactionReceiptProps) {
  const [copiado, setCopiado] = useState(false);

  const cluster = inferirCluster();
  const firmaCorta = truncarFirma(signature);
  const redLabel = labelRed(cluster);

  const copiarFirma = async () => {
    try {
      await navigator.clipboard.writeText(signature);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Silencioso si el navegador bloquea clipboard sin HTTPS
    }
  };

  const titulo =
    status === "confirmed"
      ? "Comprobante de transacción"
      : status === "pending"
        ? "Confirmando transacción…"
        : "Transacción no confirmada";

  const subtitulo =
    status === "confirmed"
      ? `(Confirmada en ${redLabel})`
      : status === "pending"
        ? `Esperando confirmación en ${redLabel}…`
        : `No se pudo confirmar en ${redLabel}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-zinc-900 p-6 shadow-xl text-lg">
        <div className="flex items-start gap-3 mb-4">
          <StatusIcon status={status} />
          <div className="flex-1">
            <h3
              id="receipt-title"
              className="text-2xl font-bold text-zinc-900 dark:text-zinc-50"
            >
              {titulo}
            </h3>
            <p className="text-base text-zinc-600 dark:text-zinc-400 mt-1">
              {subtitulo}
            </p>
          </div>
        </div>

        {status === "pending" && (
          <div className="flex items-center gap-3 py-4 text-lg text-zinc-700 dark:text-zinc-300">
            <span className="w-5 h-5 border-2 border-zinc-300 border-t-zinc-900 dark:border-zinc-700 dark:border-t-zinc-100 rounded-full animate-spin" />
            La red está procesando tu transacción. Esto puede tardar unos
            segundos.
          </div>
        )}

        {status !== "failed" && (
          <>
            <div className="rounded-xl border border-black/15 dark:border-white/20 p-4 mb-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-base font-medium text-zinc-600 dark:text-zinc-400">
                  Firma de la transacción
                </span>
                <button
                  onClick={copiarFirma}
                  className="text-base font-semibold text-zinc-700 dark:text-zinc-200 hover:underline cursor-pointer"
                >
                  {copiado ? "¡Copiado!" : "Copiar"}
                </button>
              </div>
              <p
                className="font-mono text-lg break-all text-zinc-900 dark:text-zinc-50"
                title={signature}
              >
                {firmaCorta}
              </p>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-black/15 dark:border-white/20 p-4 mb-4 text-lg">
              <span className="text-zinc-600 dark:text-zinc-400">Red</span>
              <span className="font-semibold text-zinc-900 dark:text-zinc-50">
                Solana {redLabel}
              </span>
            </div>
          </>
        )}

        {status === "confirmed" && signature && (
          <a
            href={explorerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-lg font-semibold text-blue-600 dark:text-blue-400 underline mb-4"
          >
            Consultar en Solana Explorer ↗
          </a>
        )}

        {status === "failed" && (
          <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-4 mb-4">
            <p className="text-lg text-red-700 dark:text-red-300">
              La transacción no fue confirmada por la red. Aunque exista una
              firma, el resultado no es exitoso y no debe considerarse como
              completada.
            </p>
            {signature && (
              <p className="mt-2 font-mono text-base text-red-600 dark:text-red-400 break-all">
                Firma: {signature}
              </p>
            )}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 mt-2">
          {onNewTransaction && status !== "pending" && (
            <button
              onClick={onNewTransaction}
              className="flex-1 min-h-14 px-5 rounded-full border border-black/15 dark:border-white/20 text-lg font-semibold hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              Nueva operación
            </button>
          )}
          {onClose && (
            <button
              onClick={onClose}
              disabled={status === "pending"}
              className="flex-1 min-h-14 px-5 rounded-full bg-black text-white dark:bg-white dark:text-black text-lg font-semibold disabled:opacity-50 cursor-pointer"
            >
              {status === "pending" ? "Esperando…" : "Cerrar"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   Helpers                                  */
/* -------------------------------------------------------------------------- */

function StatusIcon({ status }: { status: EstadoConfirmacion }) {
  if (status === "pending") {
    return (
      <span className="mt-1 w-6 h-6 border-2 border-zinc-300 border-t-zinc-900 dark:border-zinc-700 dark:border-t-zinc-100 rounded-full animate-spin" />
    );
  }
  if (status === "failed") {
    return (
      <span className="mt-1 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center text-sm font-bold">
        ✕
      </span>
    );
  }
  return (
    <span className="mt-1 w-6 h-6 rounded-full bg-green-600 text-white flex items-center justify-center text-sm font-bold">
      ✓
    </span>
  );
}

function truncarFirma(sig: string): string {
  if (!sig) return "—";
  if (sig.length <= 16) return sig;
  return `${sig.slice(0, 6)}…${sig.slice(-6)}`;
}

function labelRed(cluster: string): string {
  if (cluster === "mainnet-beta") return "Mainnet";
  if (cluster === "testnet") return "Testnet";
  if (cluster === "devnet") return "Devnet";
  return cluster;
}