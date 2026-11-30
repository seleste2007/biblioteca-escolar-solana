import { PublicKey } from "@solana/web3.js";
import { PROGRAM_ID } from "./config";
import { SEED_BIBLIOTECA, SEED_LIBRO, SEED_PRESTAMO } from "./seeds";

const texto = (s: string) => new TextEncoder().encode(s);

/** Biblioteca: ["biblioteca", bibliotecario, nombre] */
export function pdaBiblioteca(bibliotecario: PublicKey, nombre: string, programId = PROGRAM_ID): PublicKey {
  return PublicKey.findProgramAddressSync(
    [texto(SEED_BIBLIOTECA), bibliotecario.toBytes(), texto(nombre)],
    programId,
  )[0];
}

/** Libro: ["libro", biblioteca, titulo] */
export function pdaLibro(biblioteca: PublicKey, titulo: string, programId = PROGRAM_ID): PublicKey {
  return PublicKey.findProgramAddressSync(
    [texto(SEED_LIBRO), biblioteca.toBytes(), texto(titulo)],
    programId,
  )[0];
}

/** Préstamo: ["prestamo", libro, lector] */
export function pdaPrestamo(libro: PublicKey, lector: string, programId = PROGRAM_ID): PublicKey {
  return PublicKey.findProgramAddressSync(
    [texto(SEED_PRESTAMO), libro.toBytes(), texto(lector)],
    programId,
  )[0];
}
