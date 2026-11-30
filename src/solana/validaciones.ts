import { LIMITES } from "./config";

const bytes = (s: string) => new TextEncoder().encode(s).length;

/** Devuelve un mensaje de error o null si el texto es válido. Misma regla que el programa. */
export function validarTexto(valor: string, campo = "El texto"): string | null {
  if (!valor.trim()) return `${campo} no puede estar vacío`;
  if (bytes(valor) > LIMITES.texto) return `${campo} supera los ${LIMITES.texto} bytes`;
  return null;
}

export function validarEjemplares(valor: number): string | null {
  if (!Number.isInteger(valor) || valor < LIMITES.ejemplaresMin || valor > LIMITES.ejemplaresMax)
    return `Los ejemplares deben ser un entero entre ${LIMITES.ejemplaresMin} y ${LIMITES.ejemplaresMax}`;
  return null;
}
