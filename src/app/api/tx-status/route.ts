import { NextResponse } from "next/server";
import { connection } from "@/lib/solana/connection";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const signature = searchParams.get("signature");

    if (!signature) {
      return NextResponse.json(
        { ok: false, message: "Falta el identificador de la transacción." },
        { status: 400 }
      );
    }

    const statusResponse = await connection.getSignatureStatus(signature);
    const status = statusResponse.value;

    const isConfirmed =
      status?.confirmationStatus === "confirmed" ||
      status?.confirmationStatus === "finalized";

    const explorerUrl = `https://explorer.solana.com/tx/${signature}?cluster=devnet`;

    return NextResponse.json({
      ok: true,
      confirmed: isConfirmed,
      confirmationStatus: status?.confirmationStatus || "pending",
      error: status?.err || null,
      explorerUrl,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      "digest" in error &&
      error.digest === "NEXT_PRERENDER_INTERRUPTED"
    ) {
      throw error;
    }

    console.error("Error en /api/tx-status:", error);
    return NextResponse.json(
      { ok: false, message: "No se pudo verificar el estado de la transacción." },
      { status: 500 }
    );
  }
}
