import type { ContactoPrueba } from '../../types/abuela';

export const TOPE_MAXIMO_SOL = Number(process.env.NEXT_PUBLIC_MAX_SOL_LIMIT || 0.5);

export const CONTACTOS_PRUEBA: ContactoPrueba[] = [
  {
    id: '1',
    nombre: 'Hijo Juan',
    alias: ['juan', 'hijo', 'hijo juan'],
    parentesco: 'Hijo',
    walletPublicKey: 'F4v2cAK6rHFAe1o8SrvERnrc6c7VkQLdQD5MSPy3jhaw',
  },
  {
    id: '2',
    nombre: 'Farmacia San Juan',
    alias: ['farmacia', 'san juan', 'medicinas'],
    parentesco: 'Comercio',
    walletPublicKey: '94WJz8SywD5hHXKKx2ks6K6fh9ynX3ERuWTEdoC4Gwer',
  },
];

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function buscarContactoPorNombre(texto: string): ContactoPrueba | undefined {
  const textoNormalizado = normalizar(texto);
  let mejorCoincidencia:
    | { contacto: ContactoPrueba; indice: number; longitud: number }
    | undefined;

  for (const contacto of CONTACTOS_PRUEBA) {
    for (const nombre of [contacto.nombre, ...contacto.alias]) {
      const nombreNormalizado = normalizar(nombre);

      if (!nombreNormalizado) {
        continue;
      }

      const indice = textoNormalizado.indexOf(nombreNormalizado);

      if (indice === -1) {
        continue;
      }

      if (
        !mejorCoincidencia ||
        indice < mejorCoincidencia.indice ||
        (indice === mejorCoincidencia.indice &&
          nombreNormalizado.length > mejorCoincidencia.longitud)
      ) {
        mejorCoincidencia = { contacto, indice, longitud: nombreNormalizado.length };
      }
    }
  }

  return mejorCoincidencia?.contacto;
}
