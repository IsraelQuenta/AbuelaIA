# Matriz QA — Prueba E2E en vivo (AbuelaAI)

Estado del código en `desarrollo`: ✅ Completado tras la prueba E2E en Solana Devnet.

| ID | Escenario | Pasos / evidencia | Criterio de aceptación | Estado |
| --- | --- | --- | --- | --- |
| **QA-01** | Envío exitoso ≤ 0.5 SOL + Phantom + Explorer | Conectar Phantom; grabar «Manda 0.1 SOL a Hijo Juan para sus medicinas»; revisar resumen; pulsar `Confirmar`; firmar; abrir enlace del comprobante | Envío de 0.1 SOL a Hijo Juan confirmado en Solana Devnet (Tx: `5FVhiJ...U6geB1`); resumen visible, `confirmTransaction(..., "confirmed")` OK y comprobante en Explorer | ✅ Completado |
| **QA-02** | Bloqueo > 0.5 SOL | Grabar «envía 5 SOL a Farmacia San Juan» | Bloqueo de envío de 5 SOL a Farmacia San Juan por superar `0.5 SOL`; aviso «El monto de 5 supera el límite permitido de 0.5 por operación. Por seguridad no podremos continuar con ese monto.»; modal en rojo y botón `Confirmar` deshabilitado; sin Phantom | ✅ Completado |
| **QA-03** | Cancelación «No, cancelar» sin disparar Phantom | Grabar «No, cancelar» y, por separado, pulsar `No, cancelar` en el modal | Cancelación explícita ejecutada sin abrir Phantom: `intencion: "CANCELAR"`, texto «De acuerdo, cancelamos esta acción. No se realizará ningún envío.» y cero ventanas de firma | ✅ Completado |
| **QA-04** | Contacto inexistente / audio ambiguo | Grabar `""`, «mm... no sé» y «envía 0.1 a Pedro» | Manejo controlado de contacto inexistente («Pedro»): error «No encontramos la dirección del contacto…» sin abrir Phantom; vacío/ambiguo → `NO_ENTENDIDO` | ✅ Completado |
| **QA-05** | Seguridad `.env.example` + CI verde | Verificar 4 variables con placeholders, `!.env.example` en `.gitignore`, sin secretos versionados; ejecutar `npm run lint` y `npm run build`; revisar job `verificar-proyecto` | GitHub Actions CI en verde (`44111cf`) y `.env.example` limpio sin secretos; linter y build sin errores | ✅ Completado |

> Nota de seguridad: `env.download` sigue sin seguimiento y contiene un valor con forma de clave real; no versionarlo.

Comandos desde la raíz:

```bash
npm run lint
npm run build
node scripts/check-devnet.mjs
```
