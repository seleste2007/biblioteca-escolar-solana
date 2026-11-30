// LECTURAS: solo consultan el RPC, no piden firma ni cuestan SOL.
import { Connection, PublicKey, type GetProgramAccountsFilter } from "@solana/web3.js";
import bs58 from "bs58";
import {
  getBibliotecaDecoder,
  getLibroDecoder,
  getPrestamoDecoder,
  BIBLIOTECA_DISCRIMINATOR,
  LIBRO_DISCRIMINATOR,
  PRESTAMO_DISCRIMINATOR,
  type Biblioteca,
  type Libro,
  type Prestamo,
} from "../../clients/js/src/generated";
import { PROGRAM_ID } from "./config";

export type ConDireccion<T> = T & { direccion: PublicKey };

// Todas las cuentas empiezan con 8 bytes de discriminador; el primer campo
// (bibliotecario / biblioteca / libro) está en el offset 8. Así filtramos por "padre".
const filtros = (disc: ArrayLike<number>, padre: PublicKey): GetProgramAccountsFilter[] => [
  { memcmp: { offset: 0, bytes: bs58.encode(Uint8Array.from(disc)) } },
  { memcmp: { offset: 8, bytes: padre.toBase58() } },
];

async function leer<T>(
  connection: Connection,
  disc: ArrayLike<number>,
  padre: PublicKey,
  decodificar: (datos: Uint8Array) => T,
): Promise<ConDireccion<T>[]> {
  const cuentas = await connection.getProgramAccounts(PROGRAM_ID, {
    commitment: "confirmed",
    filters: filtros(disc, padre),
  });
  return cuentas.map(({ pubkey, account }) => ({
    ...decodificar(Uint8Array.from(account.data)),
    direccion: pubkey,
  }));
}

export const leerBibliotecas = (c: Connection, bibliotecario: PublicKey) =>
  leer<Biblioteca>(c, BIBLIOTECA_DISCRIMINATOR, bibliotecario, (d) => getBibliotecaDecoder().decode(d)).then((l) =>
    l.sort((a, b) => a.nombre.localeCompare(b.nombre)),
  );

export const leerLibros = (c: Connection, biblioteca: PublicKey) =>
  leer<Libro>(c, LIBRO_DISCRIMINATOR, biblioteca, (d) => getLibroDecoder().decode(d)).then((l) =>
    l.sort((a, b) => a.titulo.localeCompare(b.titulo)),
  );

// Préstamos activos primero, luego por fecha (más recientes arriba).
export const leerPrestamos = (c: Connection, libro: PublicKey) =>
  leer<Prestamo>(c, PRESTAMO_DISCRIMINATOR, libro, (d) => getPrestamoDecoder().decode(d)).then((l) =>
    l.sort((a, b) => Number(a.devuelto) - Number(b.devuelto) || Number(b.fechaPrestamo - a.fechaPrestamo)),
  );
