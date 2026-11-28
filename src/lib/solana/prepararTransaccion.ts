// src/lib/solana/prepararTransaccion.ts
import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";

export interface PrepararTransaccionParams {
  fromPubkey: PublicKey;
  destinatario: string;
  monto: number;
  connection: Connection;
}

export interface PrepararTransaccionResult {
  serializedTransaction: Uint8Array;
  recentBlockhash?: string;
}

interface RespuestaPrepareTxBackend {
  serializedTransaction: string; // Base64 devuelta por POST /api/prepare-tx
  recentBlockhash?: string;
  error?: string;
  message?: string;
}

// Ponlo en `true` cuando /api/prepare-tx esté mergeado y listo en el proyecto
const USAR_BACKEND_PREPARE_TX = false;

function base64ToUint8(base64: string): Uint8Array {
  const binary = atob(base64);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function prepararDesdeBackend({
  fromPubkey,
  destinatario,
  monto,
}: PrepararTransaccionParams): Promise<PrepararTransaccionResult> {
  const res = await fetch("/api/prepare-tx", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fromPubkey: fromPubkey.toBase58(),
      destinatario,
      monto,
    }),
  });

  let payload: RespuestaPrepareTxBackend | null = null;
  try {
    payload = (await res.json()) as RespuestaPrepareTxBackend;
  } catch {
    // Si la respuesta no es JSON válido, se manejará con res.ok
  }

  if (!res.ok) {
    const detalle =
      payload?.error ||
      payload?.message ||
      `No se pudo preparar la transacción (HTTP ${res.status}).`;
    throw new Error(detalle);
  }

  if (!payload?.serializedTransaction) {
    throw new Error(
      "El servidor no devolvió una transacción serializada válida."
    );
  }

  return {
    serializedTransaction: base64ToUint8(payload.serializedTransaction),
    recentBlockhash: payload.recentBlockhash,
  };
}

async function prepararMockLocal({
  fromPubkey,
  destinatario,
  monto,
  connection,
}: PrepararTransaccionParams): Promise<PrepararTransaccionResult> {
  if (!Number.isFinite(monto) || monto <= 0) {
    throw new Error(`Monto inválido: ${monto}`);
  }

  let toPubkey: PublicKey;
  try {
    toPubkey = new PublicKey(destinatario);
  } catch {
    throw new Error("La dirección del destinatario no es válida.");
  }

  const { blockhash } = await connection.getLatestBlockhash("confirmed");

  const transaction = new Transaction({
    feePayer: fromPubkey,
    recentBlockhash: blockhash,
  }).add(
    SystemProgram.transfer({
      fromPubkey,
      toPubkey,
      lamports: Math.round(monto * LAMPORTS_PER_SOL),
    })
  );

  const serializedTransaction = transaction.serialize({
    requireAllSignatures: false,
    verifySignatures: false,
  });

  return { serializedTransaction, recentBlockhash: blockhash };
}

export async function prepararTransaccion(
  params: PrepararTransaccionParams
): Promise<PrepararTransaccionResult> {
  if (USAR_BACKEND_PREPARE_TX) {
    return prepararDesdeBackend(params);
  }
  return prepararMockLocal(params);
}