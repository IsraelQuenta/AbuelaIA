# AbuelaAI — Banca por Voz Accesible y Segura en Solana

Banca por voz accesible y segura en Solana Devnet para adultos mayores.

## Problema y Solución

La brecha digital financiera en adultos mayores se resuelve con comandos en lenguaje natural: la abuela graba su petición, el asistente muestra y sintetiza el **resumen previo en voz alta** y aplica límites anti-errores (`TOPE_MAXIMO_SOL = 0.5`) antes de permitir una firma. Solo después de la confirmación explícita se prepara, firma y envía la transacción a Solana Devnet.

## Arquitectura y Flujo del Sistema

Estado real en `desarrollo` (componentes y endpoints que existen hoy):

```text
  Navegador — src/app/page.tsx
  ├── layout.tsx -> WalletProvider.tsx -> Phantom Wallet (Devnet)
  ├── WalletConnection.tsx ....... conectar / desconectar wallet
  └── VoiceRecorder.tsx .......... micrófono, estados y comprobante
        │
        ├── MediaRecorder -> POST /api/voice
        │      ├── audio -> ElevenLabs STT (scribe_v1, spa) -> transcripción
        │      ├── transcripción -> src/lib/voice/prompt.ts
        │      │      ├── buscarContactoPorNombre()  (CONTACTOS_PRUEBA)
        │      │      ├── TOPE_MAXIMO_SOL = 0.5
        │      │      └── textoLecturaPrevia (resumen / cancelar / bloqueo)
        │      └── textoLecturaPrevia -> ElevenLabs TTS -> audioBase64
        │
        ├── ConfirmTransaction.tsx
        │      ├── prepararTransaccion() -> POST /api/prepare-tx
        │      │      (USAR_BACKEND_PREPARE_TX = true; valida contacto, saldo y tope)
        │      └── firmarYEnviar() -> Phantom sendTransaction()
        │             -> connection.confirmTransaction(signature, "confirmed")
        │
        ├── GET /api/tx-status (disponible; aún no consumido por la UI)
        │      -> getSignatureStatus() -> confirmed / pending + explorerUrl
        │
        └── TransactionReceipt.tsx
               -> https://explorer.solana.com/tx/<firma>?cluster=devnet

  DevOps: node scripts/check-devnet.mjs
        -> getBalance (RPC JSON) -> https://api.devnet.solana.com
```

Rutas presentes en `src/app/api/`: `/api/voice`, `/api/prepare-tx` y `/api/tx-status` (no hay `/api/validate`). El flujo usa `/api/prepare-tx` con `USAR_BACKEND_PREPARE_TX = true` en `prepararTransaccion.ts`: el servidor valida contacto, saldo y tope antes de devolver la transacción serializada. `/api/tx-status` está disponible para verificación adicional aunque hoy la UI confirma con `connection.confirmTransaction`. El `audioBase64` se devuelve desde `/api/voice`, pero hoy el componente muestra el resumen en texto; la reproducción automática aún no está cableada.

## Stack Tecnológico

Versiones exactas declaradas en `package.json`:

| Área | Paquetes |
| --- | --- |
| Framework y UI | `next@16.4.6`, `react@^19.3.1`, `react-dom@^19.3.1` |
| Solana | `@solana/kit@^8.6.0`, `@solana/kit-plugin-rpc@^0.23.0`, `@solana/kit-plugin-wallet@^0.23.0`, `@solana/react@^8.6.0`, `@solana/wallet-adapter-base@^0.9.28`, `@solana/wallet-adapter-phantom@^0.9.30`, `@solana/wallet-adapter-react@^0.15.40`, `@solana/wallet-adapter-react-ui@^0.9.40`, `@solana/wallet-adapter-wallets@^0.19.40`, `@solana/web3.js@^1.99.0` |
| Estilos | `tailwindcss@4.3.3`, `@tailwindcss/turbopack@4.3.3` |
| Lenguaje y calidad | `typescript@^5`, `eslint@^9`, `eslint-config-next@16.4.6`, `@types/node@^20`, `@types/react@^19`, `@types/react-dom@^19` |
| Scripts npm | `dev` (`next dev`), `build` (`next build`), `start` (`next start`), `lint` (`eslint`) |
| CI | GitHub Actions, Node.js 22, `npm ci` + `npm run lint` + `npm run build`, job `verificar-proyecto` |

ElevenLabs se consume por HTTPS desde `src/app/api/voice/route.ts`; no es dependencia npm.

## Instalación y Ejecución Local

```bash
git clone <URL_DEL_REPO> abuela-ai
cd abuela-ai
npm install
cp .env.example .env.local
npm run dev
```

`.env.example` contiene exactamente las variables que lee `src/`, con valores seguros:

```env
NEXT_PUBLIC_SOLANA_RPC_URL=https://api.devnet.solana.com
NEXT_PUBLIC_MAX_SOL_LIMIT=0.5
ELEVENLABS_API_KEY=your_elevenlabs_api_key_here
ELEVENLABS_VOICE_ID=your_elevenlabs_voice_id_here
```

- `ELEVENLABS_API_KEY` y `ELEVENLABS_VOICE_ID` son **solo servidor**: se usan en `/api/voice` y nunca llevan prefijo `NEXT_PUBLIC_`.
- `NEXT_PUBLIC_SOLANA_RPC_URL` y `NEXT_PUBLIC_MAX_SOL_LIMIT` son públicas y tienen los valores por defecto mostrados.
- El CI también define `NEXT_PUBLIC_SOLANA_NETWORK=devnet`; hoy ningún archivo de `src/` la consume.
- Nunca subas `.env.local`, frases semilla ni claves reales. `.env.example` está permitido explícitamente en `.gitignore`.

Abre `http://localhost:3000`: conecta Phantom en el panel `Billetera Solana` y usa `🎤 Comenzar a grabar` en el asistente de voz.

## Guía de Pruebas en Devnet

- Contactos precargados en `src/lib/solana/contacts.ts`:
  - **Hijo Juan** — alias `juan`, `hijo`, `hijo juan` — `F4v2cAK6rHFAe1o8SrvERnrc6c7VkQLdQD5MSPy3jhaw`
  - **Farmacia San Juan** — alias `farmacia`, `san juan`, `medicinas` — `94WJz8SywD5hHXKKx2ks6K6fh9ynX3ERuWTEdoC4Gwer`
- Tope: `0.5 SOL` por operación. Si el monto es mayor, `textoLecturaPrevia` avisa y `ConfirmTransaction` deshabilita `Confirmar`.
- Salud del RPC y saldos (Abuela + contactos) desde la raíz del proyecto:

```bash
node scripts/check-devnet.mjs
```

El script usa `fetch` nativo contra `https://api.devnet.solana.com` (`getBalance`) y termina con `exit code 1` si falla alguna consulta. Matriz completa en `docs/QA_MATRIX.md` y guion del demo en `docs/VIDEO_SCRIPT.md`.

## Capturas de Pantalla

![Resumen de confirmación antes de firmar](docs/screenshots/01-confirmacion.png)

*Resumen de la transacción mostrado antes de confirmar con Phantom.*

![Comprobante de transacción en Solana Devnet](docs/screenshots/02-comprobante-devnet.png)

*Envío de 0.1 SOL a Hijo Juan confirmado en Devnet (Tx: `5FVhiJ...U6geB1`).*

![Bloqueo por límite de 0.5 SOL](docs/screenshots/03-bloqueo-limite.png)

*Intento de 5 SOL a Farmacia San Juan bloqueado; `Confirmar` queda deshabilitado.*

## Video Demo (< 3 min)

Espacio reservado: link al video de 2:30 minutos; guion en `docs/VIDEO_SCRIPT.md`.
