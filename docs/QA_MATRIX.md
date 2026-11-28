# Matriz QA — Prueba E2E en vivo (AbuelaAI)

Leyenda: ✅ listo · ◐ parcial · ❌ pendiente. Estado observado en la rama `desarrollo`.

| ID | Escenario | Pasos / evidencia | Criterio de aceptación | Estado |
| --- | --- | --- | --- | --- |
| **QA-01** | Envío exitoso ≤ 0.5 SOL + lectura previa + firma en Phantom Devnet + Tx Hash verificado en `explorer.solana.com` | `POST /api/voice` con `transcript: "envía 0.1 a Juan para medicinas"`; conectar Phantom; esperar firma; copiar Tx Hash | El resumen se lee en voz alta, Phantom firma en Devnet y el hash se abre en `explorer.solana.com` | ◐ Resumen y tope listos; faltan UI de voz, `/api/validate`, `/api/prepare-tx`, `/api/tx-status`, firma y explorer |
| **QA-02** | Bloqueo de seguridad al intentar enviar > 0.5 SOL | `POST /api/voice` con `transcript: "envía 0.8 a Juan para medicinas"` | `textoLecturaPrevia` = «El monto de 0.8 supera el límite permitido de 0.5 por operación. Por seguridad no podremos continuar con ese monto.»; sin Phantom | ◐ Bloqueo en `src/lib/voice/prompt.ts`; falta tarjeta visual `BLOQUEADO` |
| **QA-03** | Cancelación explícita por voz («No, cancelar») sin disparar Phantom | `POST /api/voice` con `transcript: "No, cancelar"` | `intencion: "CANCELAR"` y «De acuerdo, cancelamos esta acción. No se realizará ningún envío.»; cero ventanas de firma | ✅ Backend; ❌ botón/UI de cancelación |
| **QA-04** | Audio ambiguo o destinatario inexistente | `POST /api/voice` con `transcript: ""`, `transcript: "mm... no sé"` y `transcript: "envía 0.1 a Pedro"` | Vacío/ambiguo → `NO_ENTENDIDO` con «¿Puedes repetirlo despacio, por favor?»; destinatario inexistente → no debe crear `TRANSFERIR` | ◐ Vacío/ambiguo OK; ❌ con Pedro el código cae al texto completo como `destinatario` y continúa como transferencia |
| **QA-05** | Auditoría DevOps & Seguridad | Revisar `.env.example` y `.gitignore`; confirmar repo público; ejecutar `npm run build`; verificar GitHub Actions | Ejemplo sin llaves reales, sin `.env*` ni frases semilla enGit, job `verificar-proyecto` en verde | ◐ `.gitignore` y CI configurados; ❌ `.env.example` no existe; visibilidad pública y resultados de GitHub por confirmar |

Comandos rápidos desde la raíz:

```bash
npm run lint
npm run build
node scripts/check-devnet.mjs
```
