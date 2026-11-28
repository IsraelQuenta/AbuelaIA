# Matriz QA — Prueba E2E en vivo (AbuelaAI)

Estado del código en `desarrollo`: ✅ listo · ◐ parcial · ❌ pendiente.

| ID | Escenario | Pasos / evidencia | Criterio de aceptación | Estado |
| --- | --- | --- | --- | --- |
| **QA-01** | Envío exitoso ≤ 0.5 SOL + Phantom + Explorer | Conectar Phantom; grabar «Manda 0.1 SOL a Hijo Juan para sus medicinas»; revisar resumen; pulsar `Confirmar`; firmar; abrir enlace del comprobante | Resumen visible, firma en Devnet, `confirmTransaction(..., "confirmed")` OK y Tx Hash abierto en `explorer.solana.com/tx/<firma>?cluster=devnet` | ✅ Backend activo (`USAR_BACKEND_PREPARE_TX = true`) y lint/build verdes; ◐ pendiente E2E real en Devnet con Phantom |
| **QA-02** | Bloqueo > 0.5 SOL | Grabar «envía 0.8 a Juan para medicinas» | `textoLecturaPrevia` = «El monto de 0.8 supera el límite permitido de 0.5 por operación. Por seguridad no podremos continuar con ese monto.»; modal en rojo y botón `Confirmar` deshabilitado; sin Phantom | ✅ `prompt.ts` + `ConfirmTransaction.tsx` |
| **QA-03** | Cancelación «No, cancelar» sin disparar Phantom | Grabar «No, cancelar» y, por separado, pulsar `No, cancelar` en el modal | `intencion: "CANCELAR"`, texto «De acuerdo, cancelamos esta acción. No se realizará ningún envío.»; cero ventanas de firma | ✅ Ruta vocal y botón del modal |
| **QA-04** | Contacto inexistente / audio ambiguo | Grabar `""`, «mm... no sé» y «envía 0.1 a Pedro» | Vacío/ambiguo → `NO_ENTENDIDO`; «Pedro» → error «No encontramos la dirección del contacto…» sin abrir Phantom | ◐ UI bloquea al no encontrar contacto y `/api/prepare-tx` valida destinatario/saldo/tope; falta reproducción automática del `audioBase64` |
| **QA-05** | Seguridad `.env.example` + CI verde | Verificar 4 variables con placeholders, `!.env.example` en `.gitignore`, sin secretos versionados; ejecutar `npm run lint` y `npm run build`; revisar job `verificar-proyecto` | Ejemplo limpio, values ficticios, linter/build sin errores y GitHub Actions en verde | ✅ Ejemplo, lint y build locales; ◐ Actions en GitHub por confirmar; aviso: `env.download` (sin seguimiento) contiene un valor con forma de clave real, no versionarlo |

Comandos desde la raíz:

```bash
npm run lint
npm run build
node scripts/check-devnet.mjs
```
