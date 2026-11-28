import { Transaction } from "@solana/web3.js";
import { connection } from "./connection";

export interface ResultadoFirmaEnvio {
  signature: string;
  explorerUrl: string;
}

export async function firmarYEnviar(
  serializedTransactionBase64: string,
  sendTransaction: (
    transaction: Transaction,
    connection: typeof import("@solana/web3.js").Connection extends never
      ? never
      : any
  ) => Promise<string>
): Promise<ResultadoFirmaEnvio> {
  const binary = atob(serializedTransactionBase64);

  const bytes = Uint8Array.from(
    binary,
    (character) => character.charCodeAt(0)
  );

  const transaction = Transaction.from(bytes);

  const signature = await sendTransaction(
    transaction,
    connection
  );

  await connection.confirmTransaction(
    signature,
    "confirmed"
  );

  return {
    signature,
    explorerUrl:
      `https://explorer.solana.com/tx/${signature}?cluster=devnet`,
  };
}