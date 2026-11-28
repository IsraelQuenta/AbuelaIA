export interface Contacto {
  nombre: string;
  wallet: string;
}

export const MAX_SOL_POR_OPERACION = 0.5;

export const CONTACTOS_FRECUENTES: Record<string, Contacto> = {
  "hijo juan": {
    nombre: "Hijo Juan",
    wallet: "2uvAzMUeq9XL1bpKoRuxhQT3DW4uazWPaueDPFgoKVE1",
  },
  "farmacia": {
    nombre: "Farmacia San José",
    wallet: "TTotEuiGykEBustGJ7QpeP1dEzp1cZVWmAfq6Ci2ftx",
  },
  "nieto": {
    nombre: "Nieto Mateo",
    wallet: "127ELQ6j5FHNu6p6DyoDArbckKXhRtDdqCcRALQV5Yma",
  },
};

export function getSolanaRpcUrl(): string {
  return process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com";
}

export function getExplorerUrl(signature: string): string {
  return `https://explorer.solana.com/tx/${signature}?cluster=devnet`;
}