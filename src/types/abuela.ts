export type EstadoUI =
  | 'INACTIVO'
  | 'ESCUCHANDO'
  | 'PROCESANDO'
  | 'LEYENDO_RESUMEN'
  | 'ESPERANDO_FIRMA'
  | 'COMPLETADO'
  | 'BLOQUEADO';

export interface ContactoPrueba {
  id: string;
  nombre: string;
  alias: string[];
  parentesco: string;
  walletPublicKey: string;
}

export interface IntencionVoz {
  intencion: 'TRANSFERIR' | 'CONSULTA' | 'CANCELAR' | 'NO_ENTENDIDO';
  destinatario?: string;
  monto?: number;
  concepto?: string;
  textoLecturaPrevia: string;
}
