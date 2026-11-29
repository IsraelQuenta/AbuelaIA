import { NextResponse } from "next/server";
import {
  PublicKey,
  SystemProgram,
  Transaction,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import { CONTACTOS_PRUEBA, TOPE_MAXIMO_SOL } from "@/lib/solana/contacts";
import { connection } from "@/lib/solana/connection";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      fromPubkey?: string;
      destinatario?: string;
      monto?: number;
    };
    const { fromPubkey, destinatario, monto } = body;

    if (!fromPubkey || !destinatario || typeof monto !== "number") {
      return NextResponse.json(
        { ok: false, error: "Faltan datos para preparar el envío." },
        { status: 400 }
      );
    }

    const contacto = CONTACTOS_PRUEBA.find(
      (item) => item.walletPublicKey === destinatario
    );

    if (!contacto) {
      return NextResponse.json(
        { ok: false, error: "No encontramos el destinatario en los contactos de prueba." },
        { status: 404 }
      );
    }

    if (!Number.isFinite(monto) || monto <= 0) {
      return NextResponse.json(
        { ok: false, error: "El monto debe ser mayor a cero." },
        { status: 400 }
      );
    }

    if (monto > TOPE_MAXIMO_SOL) {
      return NextResponse.json(
        {
          ok: false,
          error: `Por seguridad, el monto máximo permitido por operación es de ${TOPE_MAXIMO_SOL} SOL.`,
        },
        { status: 400 }
      );
    }

    let fromWallet: PublicKey;
    let toWallet: PublicKey;

    try {
      fromWallet = new PublicKey(fromPubkey);
      toWallet = new PublicKey(contacto.walletPublicKey);
    } catch {
      return NextResponse.json(
        { ok: false, error: "Una de las direcciones de wallet no es válida." },
        { status: 400 }
      );
    }

    const lamportsToSend = Math.round(monto * LAMPORTS_PER_SOL);
    const balance = await connection.getBalance(fromWallet);

    if (balance < lamportsToSend + 5000) {
      return NextResponse.json(
        {
          ok: false,
          error: "No tienes saldo suficiente de prueba en tu wallet para realizar este envío.",
        },
        { status: 400 }
      );
    }

    const { blockhash, lastValidBlockHeight } =
      await connection.getLatestBlockhash("confirmed");

    const transaction = new Transaction({
      feePayer: fromWallet,
      blockhash,
      lastValidBlockHeight,
    }).add(
      SystemProgram.transfer({
        fromPubkey: fromWallet,
        toPubkey: toWallet,
        lamports: lamportsToSend,
      })
    );

    const serializedBytes = transaction.serialize({
      requireAllSignatures: false,
      verifySignatures: false,
    });
    const serializedTransaction = Buffer.from(serializedBytes).toString("base64");

    return NextResponse.json({
      ok: true,
      serializedTransaction,
      recentBlockhash: blockhash,
      summaryText: `Vas a enviar ${monto} SOL a ${contacto.nombre}.`,
      recipientName: contacto.nombre,
      recipientWallet: contacto.walletPublicKey,
      amountSol: monto,
    });
  } catch (error) {
    console.error("Error en /api/prepare-tx:", error);
    return NextResponse.json(
      {
        ok: false,
        error: "Hubo un problema de conexión con la red de prueba. Intenta de nuevo.",
      },
      { status: 500 }
    );
  }
}
