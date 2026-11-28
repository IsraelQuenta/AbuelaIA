
"use client";

import {
  useWallet,
} from "@solana/wallet-adapter-react";

import { WalletMultiButton } from
  "@solana/wallet-adapter-react-ui";

export default function WalletConnection() {
  const { connected, publicKey, disconnect } = useWallet();

  return (
    <section className="rounded-xl border p-5 space-y-4">
      <h2 className="text-xl font-bold">
        Billetera Solana
      </h2>

      <WalletMultiButton />

      {connected && publicKey ? (
        <div className="space-y-2">
          <p className="text-green-600 font-semibold">
            Billetera conectada
          </p>

          <p className="text-sm break-all">
            Dirección: {publicKey.toBase58()}
          </p>

          <p className="text-sm">
            Red: Solana Devnet
          </p>

          <button
            onClick={() => disconnect()}
            className="rounded-lg bg-red-600 text-white px-4 py-2"
          >
            Desconectar
          </button>
        </div>
      ) : (
        <p className="text-gray-500">
          Conecta Phantom para continuar.
        </p>
      )}
    </section>
  );
}