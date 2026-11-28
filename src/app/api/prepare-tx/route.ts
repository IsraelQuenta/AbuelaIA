import { NextResponse } from "next/server";
import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import {
  CONTACTOS_FRECUENTES,
  MAX_SOL_POR_OPERACION,
  getSolanaRpcUrl,
} from "@/lib/solanaConfig";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { senderPublicKey, contactKey, amountSol } = body;

    if (!senderPublicKey || !contactKey || typeof amountSol !== "number") {
      return NextResponse.json(
        { ok: false, message: "Faltan datos para preparar el envío." },
        { status: 400 }
      );
    }

    const normalizedKey = contactKey.toLowerCase().trim();
    const contacto = CONTACTOS_FRECUENTES[normalizedKey];

    if (!contacto) {
      return NextResponse.json(
        {
          ok: false,
          message: `No encontré a "${contactKey}" en tus contactos de confianza.`,
        },
        { status: 404 }
      );
    }

    if (amountSol <= 0) {
      return NextResponse.json(
        { ok: false, message: "El monto debe ser mayor a cero." },
        { status: 400 }
      );
    }

    if (amountSol > MAX_SOL_POR_OPERACION) {
      return NextResponse.json(
        {
          ok: false,
          message: `Por seguridad, el monto máximo permitido por operación es de ${MAX_SOL_POR_OPERACION} SOL.`,
        },
        { status: 400 }
      );
    }

    const connection = new Connection(getSolanaRpcUrl(), "confirmed");
    let fromPubkey: PublicKey;
    let toPubkey: PublicKey;

    try {
      fromPubkey = new PublicKey(senderPublicKey);
      toPubkey = new PublicKey(contacto.wallet);
    } catch {
      return NextResponse.json(
        { ok: false, message: "Una de las direcciones de wallet no es válida." },
        { status: 400 }
      );
    }

    const lamportsToSend = Math.round(amountSol * LAMPORTS_PER_SOL);
    const balance = await connection.getBalance(fromPubkey);

    if (balance < lamportsToSend + 5000) {
      return NextResponse.json(
        {
          ok: false,
          message: "No tienes saldo suficiente de prueba en tu wallet para realizar este envío.",
        },
        { status: 400 }
      );
    }

    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();

    const transaction = new Transaction({
      feePayer: fromPubkey,
      blockhash,
      lastValidBlockHeight,
    }).add(
      SystemProgram.transfer({
        fromPubkey,
        toPubkey,
        lamports: lamportsToSend,
      })
    );

    const serializedBytes = transaction.serialize({ requireAllSignatures: false });
    const serializedTransaction = Buffer.from(serializedBytes).toString("base64");

    return NextResponse.json({
      ok: true,
      summaryText: `Vas a enviar ${amountSol} SOL a ${contacto.nombre}.`,
      recipientName: contacto.nombre,
      recipientWallet: contacto.wallet,
      amountSol,
      serializedTransaction,
    });
  } catch (error) {
    console.error("Error en /api/prepare-tx:", error);
    return NextResponse.json(
      { ok: false, message: "Hubo un problema de conexión con la red de prueba. Intenta de nuevo." },
      { status: 500 }
    );
  }
}