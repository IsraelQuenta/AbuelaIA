# Guion de Video Demo — AbuelaAI (2:30)

Duración total: **2:30** (límite: 3:00). Las frases en «Locución» se leen tal cual y las acciones corresponden a la UI real de `desarrollo`.

## 0:00-0:30 — Problema y propuesta de valor

**Locución:**
> «AbuelaAI permite enviar dinero con la voz sin saber de criptomonedas. La abuela habla en español, ve el resumen antes de continuar y un límite de medio SOL evita errores. Todo en Solana Devnet.»

**En pantalla:**
- `npm run dev` y abrir `http://localhost:3000`.
- Mostrar `Billetera Solana` y pulsar el botón de Phantom; esperar `Billetera conectada` y `Red: Solana Devnet`.

## 0:30-1:00 — Comando de voz + resumen leído en voz alta

**Locución:**
> «Manda cero punto uno SOL a Hijo Juan para sus medicinas. AbuelaIA repite: enviar 0.1 para Hijo Juan, por concepto de medicinas. ¿Confirmas que está bien?»

**En pantalla:**
- En `Asistente de voz`, pulsar `🎤 Comenzar a grabar`, decir la frase y pulsar `⏹ Detener y procesar`.
- Mostrar `Dijiste: "Manda 0.1 SOL a Hijo Juan para sus medicinas"` y la tarjeta con `textoLecturaPrevia`.
- En DevTools → Network, resaltar `POST /api/voice` y el campo `audioBase64` (`audio/mpeg`) devuelto por TTS; la UI muestra el texto, la reproducción automática aún no está cableada.

## 1:00-1:30 — Bloqueo al superar 0.5 SOL

**Locución:**
> «Ahora intento enviar cero punto ocho. El sistema dice que supera el límite de cero punto cinco y no me deja confirmar. No hay firma ni transacción.»

**En pantalla:**
- Repetir la grabación con «envía 0.8 a Juan para medicinas».
- Mostrar en la respuesta `textoLecturaPrevia`: «El monto de 0.8 supera el límite permitido de 0.5 por operación. Por seguridad no podremos continuar con ese monto.»
- Mostrar el modal `Resumen de transferencia` con el aviso rojo y `Confirmar` deshabilitado; Phantom no se abre.

## 1:30-2:15 — Aprobación, firma en Phantom y comprobante verificado

**Locución:**
> «Sí, confirmo. Phantom pide la firma en Devnet, la red confirma y el comprobante se abre en explorer.solana.com con la firma de la transacción.»

**En pantalla:**
- En un envío válido de 0.1 SOL, pulsar `Confirmar` en el modal.
- Aprobar en la ventana de Phantom; mostrar `Esperando confirmación en Phantom…` y luego `Comprobante de transacción (Confirmada en Devnet)`.
- Pulsar `Consultar en Solana Explorer ↗`: la URL generada es `https://explorer.solana.com/tx/<firma>?cluster=devnet`.

## 2:15-2:30 — Arquitectura y cierre

**Locución:**
> «Voz con ElevenLabs, reglas y contactos en el servidor, límite de seguridad, Phantom y Explorer: habla, escucha, confirma y firma.»

**En pantalla:**
- Mostrar el diagrama de `README.md` → «Arquitectura y Flujo del Sistema» y cerrar con el job `verificar-proyecto` en verde.
