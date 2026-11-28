# Guion de Video Demo — AbuelaAI (2:40)

Duración total: **2:40**, por debajo del límite de 3 minutos. Las frases en «Locución» se leen tal cual. Lo que hoy no existe en `desarrollo` se anuncia explícitamente como pendiente; no se simulan transacciones reales.

## 0:00-0:30 — Problema y propuesta de valor

**Locución:**
> «AbuelaAI acerca la banca a quienes nunca usaron un celular para enviar dinero. La abuela habla en español, escucha el resumen antes de continuar, y un límite de medio SOL evita errores costosos. Todo sobre Solana Devnet.»

**En pantalla:**
- Abrir `http://localhost:3000` con `npm run dev`.
- Mostrar el panel real `Billetera Solana` y el texto `Conecta Phantom para continuar.`
- Hacer clic en `WalletMultiButton`, luego mostrar `Billetera conectada`, la dirección, `Red: Solana Devnet` y el botón `Desconectar`.

## 0:30-1:00 — Demo 1: Petición por voz + lectura previa en voz alta

**Locución:**
> «Le pido: “envía cero punto uno a Juan para medicinas”. El servidor escucha, entiende el contacto y me lee el resumen antes de mover nada.»

**En pantalla:**
- Abrir DevTools → Network y enviar `POST /api/voice` con `multipart/form-data`: campo `audio` (grabación) o `transcript` con `envía 0.1 a Juan para medicinas`. Hoy la home aún no tiene micrófono, por eso se usa la ruta directamente.
- Mostrar en la respuesta:
  - `transcripcion: "envía 0.1 a Juan para medicinas"`
  - `intencionVoz.destinatario: "Hijo Juan"`
  - `intencionVoz.textoLecturaPrevia: "Antes de continuar, te resumo: enviar 0.1 para Hijo Juan, por concepto de medicinas. ¿Confirmas que está bien?"`
- Reproducir el `audioBase64` devuelto por ElevenLabs TTS (`audio/mpeg`).

## 1:00-1:30 — Demo 2: Bloqueo de seguridad al superar 0.5 SOL

**Locución:**
> «Ahora digo: “envía cero punto ocho a Juan”. El sistema se niega: el tope es medio SOL por operación. No hay resumen de envío, no hay firma, no hay transacción.»

**En pantalla:**
- Repetir `POST /api/voice` con `transcript: "envía 0.8 a Juan para medicinas"`.
- Mostrar `intencionVoz.textoLecturaPrevia: "El monto de 0.8 supera el límite permitido de 0.5 por operación. Por seguridad no podremos continuar con ese monto."`
- Señalar `src/types/abuela.ts`: el estado `BLOQUEADO` ya está tipado, pero todavía no tiene tarjeta visual en la UI.
- Confirmar que Phantom **no** muestra ninguna ventana de firma.

## 1:30-2:15 — Demo 3: Aprobación + firma en Phantom Devnet + comprobante en explorer.solana.com

**Locución:**
> «Con el resumen aprobado, el flujo objetivo es que Phantom pida la firma en Devnet y que el comprobante se verifique en explorer.solana.com. Ese tramo aún está pendiente en la rama desarrollo: hoy la wallet solo se conecta, no existe prepare-tx ni tx-status. Por eso la matriz QA-01 sigue en rojo.»

**En pantalla:**
- Mantener la wallet conectada con el panel real `Billetera Solana`.
- Mostrar `src/types/abuela.ts` con `ESPERANDO_FIRMA` y `COMPLETADO`, y una tarjeta de texto plano: `Pendiente: firma Phantom + Tx Hash`.
- No mostrar un Tx Hash inventado. Al integrarse, aquí aparecerá el enlace verificado en `explorer.solana.com`.

## 2:15-2:40 — Arquitectura y cierre

**Locución:**
> «Ya tenemos la base: voz con ElevenLabs, reglas y contactos en el servidor, límite de medio SOL y Phantom en Devnet. Lo que sigue es conectar la confirmación, la preparación de la transacción y su comprobante. AbuelaAI: habla, escucha, confirma y firma.»

**En pantalla:**
- Mostrar el diagrama de `README.md` → «Arquitectura y Flujo del Sistema».
- Cerrar con el job `verificar-proyecto` de `.github/workflows/ci.yml` (lint + build) y la fila final de `docs/QA_MATRIX.md`.
