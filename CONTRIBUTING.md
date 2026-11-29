# Contribuciones a AbuelaAI

## 1. Flujo de Ramas (Git Workflow)

- `main` está protegida: solo se actualiza mediante Pull Request y con el check de CI `verificar-proyecto` en verde.
- `desarrollo` es la rama de integración diaria; todo trabajo parte de ella.
- Crea ramas desde `desarrollo`: `feat/frontend`, `feat/voice`, `feat/solana` (o `fix/...` cuando corresponda).
- Usa Conventional Commits, por ejemplo: `feat(ui): mostrar estado de la voz`.

## 2. Reglas de Seguridad

- Copia `.env.example` a `.env.local` antes de arrancar el proyecto.
- Nunca hagas commit de archivos `.env*` ni de frases semilla de wallets.
- `ELEVENLABS_API_KEY` debe vivir solo en el servidor, dentro de rutas API de Next.js; jamás con prefijo `NEXT_PUBLIC_`.

## 3. Propiedad de Carpetas por Rol (evitar conflictos)

- Rol 1 (Frontend/Wallet): `src/app/page.tsx`, `src/components/`.
- Rol 2 (Voz ElevenLabs): `src/app/api/voice/`, `src/lib/elevenlabs/`.
- Rol 3 (Solana/Reglas): `src/app/api/validate/`, `src/app/api/transaction/`, `src/lib/solana/`.
- Rol 4 (QA/DevOps): `src/types/`, `.github/workflows/`, `scripts/` y documentación (`*.md`).

## 4. Recursos QA y Solana Devnet Listos

- `src/types/abuela.ts`: contratos compartidos `EstadoUI` e `IntencionVoz`.
- `src/lib/solana/contacts.ts`: `CONTACTOS_PRUEBA`, `TOPE_MAXIMO_SOL = 0.5` (por defecto) y `buscarContactoPorNombre` (búsqueda insensible a mayúsculas y tildes).
- Desde la raíz del proyecto, ejecuta `node scripts/check-devnet.mjs` para comprobar la salud del RPC de Solana Devnet (`getBalance` contra `https://api.devnet.solana.com`) y los saldos en SOL de la wallet de Abuela y de los contactos de prueba. Si alguna consulta falla, el script marca error (`exit code 1`).
