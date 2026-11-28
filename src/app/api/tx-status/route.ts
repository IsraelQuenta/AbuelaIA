import { NextResponse } from "next/server";
import { Connection } from "@solana/web3.js";
import { getSolanaRpcUrl, getExplorerUrl } from "@/lib/solanaConfig";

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

    const connection = new Connection(getSolanaRpcUrl(), "confirmed");
    const statusResponse = await connection.getSignatureStatus(signature);
    const status = statusResponse.value;

    const isConfirmed =
      status?.confirmationStatus === "confirmed" ||
      status?.confirmationStatus === "finalized";

    return NextResponse.json({
      ok: true,
      confirmed: isConfirmed,
      confirmationStatus: status?.confirmationStatus || "pending",
      error: status?.err || null,
      explorerUrl: getExplorerUrl(signature),
    });
  } catch (error) {
    console.error("Error en /api/tx-status:", error);
    return NextResponse.json(
      { ok: false, message: "No se pudo verificar el estado de la transacción." },
      { status: 500 }
    );
  }
}