# AbuelaAI — Banca por Voz Accesible y Segura en Solana

Banca por voz accesible y segura en Solana Devnet para adultos mayores.

## Problema y Solución

La brecha digital financiera en adultos mayores se resuelve con comandos en lenguaje natural: la abuela dicta el envío, el asistente **lee siempre el resumen en voz alta antes de continuar** y aplica límites de seguridad anti-errores (`TOPE_MAXIMO_SOL = 0.5`) para frenar montos peligrosos. La intención final debe pasar por confirmación y firma en Phantom Devnet antes de existir en la blockchain.

## Arquitectura y Flujo del Sistema

Estado real en `desarrollo` (lo que ya está en el repo):

```text
  Navegador
  ├── src/app/layout.tsx  -> WalletProvider.tsx  -> Phantom Wallet (Devnet)
  └── src/app/page.tsx    -> WalletConnection.tsx (conectar / desconectar)
                                  ▲
                                  │  Falta: UI de micrófono / botón "Escuchar"

  Integración pendiente en la UI:  POST /api/voice  (única ruta API implementada)
      ├── audio (File)  -> ElevenLabs STT (scribe_v1, spa) -> transcripción
      ├── transcripción -> src/lib/voice/prompt.ts
      │                    ├── buscarContactoPorNombre()  (CONTACTOS_PRUEBA)
      │                    ├── TOPE_MAXIMO_SOL = 0.5       (límite anti-errores)
      │                    └── textoLecturaPrevia         (resumen / cancelar / bloqueo)
      └── textoLecturaPrevia -> ElevenLabs TTS (eleven_multilingual_v2) -> audioBase64

  DevOps: node scripts/check-devnet.mjs
      -> getBalance (RPC JSON) -> https://api.devnet.solana.com
```

Flujo objetivo del producto (pendiente de implementar en el repo):

```text
  Voz de la abuela
      -> /api/voice (STT/TTS + lectura previa)
      -> confirmación por voz
      -> /api/validate + /api/prepare-tx  [PENDIENTE]
      -> firma en Phantom Devnet          [PENDIENTE: hoy solo se conecta la wallet]
      -> /api/tx-status                    [PENDIENTE]
      -> comprobante en explorer.solana.com [PENDIENTE]
```

Hoy **no existen** `/api/validate`, `/api/prepare-tx` ni `/api/tx-status`; el anterior bloque es el contrato de integración acordado para el demo, no código ya fusionado.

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

ElevenLabs no es una dependencia npm: se consume vía HTTPS desde `src/app/api/voice/route.ts`.

## Instalación y Ejecución Local

```bash
git clone <URL_DEL_REPO> abuela-ai
cd abuela-ai
npm install
cp .env.example .env.local
npm run dev
```

Contenido de `.env.local` con las variables que realmente lee el código:

```env
ELEVENLABS_API_KEY=
ELEVENLABS_VOICE_ID=
NEXT_PUBLIC_SOLANA_RPC_URL=https://api.devnet.solana.com
NEXT_PUBLIC_MAX_SOL_LIMIT=0.5
```

- `ELEVENLABS_API_KEY` y `ELEVENLABS_VOICE_ID` se usan **solo en servidor**, dentro de `/api/voice`; nunca con prefijo `NEXT_PUBLIC_`.
- `NEXT_PUBLIC_SOLANA_RPC_URL` y `NEXT_PUBLIC_MAX_SOL_LIMIT` tienen los valores por defecto mostrados.
- El CI también define `NEXT_PUBLIC_SOLANA_NETWORK=devnet`, pero hoy ningún archivo lo consume.
- **Nota de auditoría:** `.env.example` aún no está presente en `desarrollo`; mientras se incorpora, crea `.env.local` con el bloque anterior. Nunca hagas commit de `.env*` ni de frases semilla.

Abre `http://localhost:3000`: verás el panel `Billetera Solana` y el botón de Phantom. Para probar la voz sin UI, envía `multipart/form-data` a `POST /api/voice` con `audio` (archivo) o `transcript` (texto).

## Guía de Pruebas en Devnet

- Contactos precargados en `src/lib/solana/contacts.ts`:
  - **Hijo Juan** — alias `juan`, `hijo`, `hijo juan` — `F4v2cAK6rHFAe1o8SrvERnrc6c7VkQLdQD5MSPy3jhaw`
  - **Farmacia San Juan** — alias `farmacia`, `san juan`, `medicinas` — `94WJz8SywD5hHXKKx2ks6K6fh9ynX3ERuWTEdoC4Gwer`
- Tope de gasto: `0.5 SOL` por operación. Si el monto es mayor, `textoLecturaPrevia` bloquea la operación por seguridad.
- Salud del RPC y saldos (Abuela + contactos) desde la raíz del proyecto:

```bash
node scripts/check-devnet.mjs
```

El script usa `fetch` nativo contra `https://api.devnet.solana.com` (`getBalance`) y termina con `exit code 1` si alguna consulta falla. Para la matriz completa, ver `docs/QA_MATRIX.md`; para el guion del demo, `docs/VIDEO_SCRIPT.md`.

## Capturas de Pantalla

Espacio reservado: agregar aquí las capturas del panel de wallet, el resumen leído en voz alta y el comprobante en `explorer.solana.com`.

## Video Demo (< 3 min)

Espacio reservado: link al video de 2:40 minutos; guion en `docs/VIDEO_SCRIPT.md`.
