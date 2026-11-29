import { readFile } from 'node:fs/promises';

const RPC_URL = 'https://api.devnet.solana.com';
const LAMPORTS_POR_SOL = 1_000_000_000;
const ABUELA_WALLET = 'Gt2c4LnhNBiou3TWQBqkHyfQCQA8B9U7FNAwJG4ja15x';

async function obtenerSaldoSol(walletPublicKey) {
  const respuesta = await fetch(RPC_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'getBalance',
      params: [walletPublicKey],
    }),
  });

  if (!respuesta.ok) {
    throw new Error(`HTTP ${respuesta.status}`);
  }

  const datos = await respuesta.json();

  if (datos.error) {
    throw new Error(datos.error.message);
  }

  if (typeof datos.result?.value !== 'number') {
    throw new Error('Respuesta RPC inválida');
  }

  return datos.result.value / LAMPORTS_POR_SOL;
}

async function cargarContactos() {
  try {
    const modulo = await import('../src/lib/solana/contacts.ts');
    return modulo.CONTACTOS_PRUEBA;
  } catch (error) {
    if (error?.code !== 'ERR_UNKNOWN_FILE_EXTENSION') {
      throw error;
    }

    const codigo = await readFile(
      new URL('../src/lib/solana/contacts.ts', import.meta.url),
      'utf8',
    );
    const patron = /nombre:\s*'([^']+)',[\s\S]*?walletPublicKey:\s*'([^']+)'/g;

    return [...codigo.matchAll(patron)].map(([, nombre, walletPublicKey]) => ({
      nombre,
      walletPublicKey,
    }));
  }
}

const contactos = await cargarContactos();

const billeteras = [
  { nombre: 'Abuela', walletPublicKey: ABUELA_WALLET },
  ...contactos,
];

for (const { nombre, walletPublicKey } of billeteras) {
  try {
    const saldo = await obtenerSaldoSol(walletPublicKey);
    console.log(`${nombre} (${walletPublicKey}): ${saldo} SOL`);
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : String(error);
    console.error(`${nombre} (${walletPublicKey}): ${mensaje}`);
    process.exitCode = 1;
  }
}
