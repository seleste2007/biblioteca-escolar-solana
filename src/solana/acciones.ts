// OPERACIONES FIRMADAS: construyen instrucciones con el cliente Codama
// y las envían con la wallet (ver tx.ts).
import { PublicKey } from "@solana/web3.js";
import { address, createNoopSigner } from "@solana/kit";
import {
  getActualizarEjemplaresInstruction,
  getAgregarLibroInstruction,
  getCrearBibliotecaInstruction,
  getDevolverLibroInstruction,
  getEliminarBibliotecaInstruction,
  getEliminarLibroInstruction,
  getEliminarPrestamoInstruction,
  getPrestarLibroInstruction,
} from "../../clients/js/src/generated";
import { PROGRAM_ID_TEXTO } from "./config";
import { pdaBiblioteca, pdaLibro, pdaPrestamo } from "./pdas";
import type { InstruccionKit } from "./tx";
import { validarEjemplares, validarTexto } from "./validaciones";

const cfg = { programAddress: address(PROGRAM_ID_TEXTO) };
const a = (pk: PublicKey) => address(pk.toBase58());
// La wallet firma después; aquí solo marcamos al bibliotecario como firmante.
const firmante = (pk: PublicKey) => createNoopSigner(a(pk));

function comprobar(...errores: (string | null)[]) {
  const e = errores.find(Boolean);
  if (e) throw new Error(e);
}

// ---------- BIBLIOTECA ----------

export function ixCrearBiblioteca(bibliotecario: PublicKey, nombre: string): InstruccionKit {
  comprobar(validarTexto(nombre, "El nombre de la biblioteca"));
  return getCrearBibliotecaInstruction(
    {
      bibliotecario: firmante(bibliotecario),
      biblioteca: a(pdaBiblioteca(bibliotecario, nombre)),
      nombre,
    },
    cfg,
  );
}

export function ixEliminarBiblioteca(bibliotecario: PublicKey, biblioteca: PublicKey): InstruccionKit {
  return getEliminarBibliotecaInstruction(
    { bibliotecario: firmante(bibliotecario), biblioteca: a(biblioteca) },
    cfg,
  );
}

// ---------- LIBRO ----------

export function ixAgregarLibro(
  bibliotecario: PublicKey,
  biblioteca: PublicKey,
  titulo: string,
  autor: string,
  ejemplares: number,
): InstruccionKit {
  comprobar(validarTexto(titulo, "El título"), validarTexto(autor, "El autor"), validarEjemplares(ejemplares));
  return getAgregarLibroInstruction(
    {
      bibliotecario: firmante(bibliotecario),
      biblioteca: a(biblioteca),
      libro: a(pdaLibro(biblioteca, titulo)),
      titulo,
      autor,
      ejemplares,
    },
    cfg,
  );
}

export function ixActualizarEjemplares(
  bibliotecario: PublicKey,
  biblioteca: PublicKey,
  libro: PublicKey,
  ejemplares: number,
): InstruccionKit {
  comprobar(validarEjemplares(ejemplares));
  return getActualizarEjemplaresInstruction(
    { bibliotecario: firmante(bibliotecario), biblioteca: a(biblioteca), libro: a(libro), ejemplares },
    cfg,
  );
}

export function ixEliminarLibro(bibliotecario: PublicKey, biblioteca: PublicKey, libro: PublicKey): InstruccionKit {
  return getEliminarLibroInstruction(
    { bibliotecario: firmante(bibliotecario), biblioteca: a(biblioteca), libro: a(libro) },
    cfg,
  );
}

// ---------- PRÉSTAMO ----------

export function ixPrestarLibro(
  bibliotecario: PublicKey,
  biblioteca: PublicKey,
  libro: PublicKey,
  lector: string,
): InstruccionKit {
  comprobar(validarTexto(lector, "El nombre del lector"));
  return getPrestarLibroInstruction(
    {
      bibliotecario: firmante(bibliotecario),
      biblioteca: a(biblioteca),
      libro: a(libro),
      prestamo: a(pdaPrestamo(libro, lector)),
      lector,
    },
    cfg,
  );
}

export function ixDevolverLibro(
  bibliotecario: PublicKey,
  biblioteca: PublicKey,
  libro: PublicKey,
  prestamo: PublicKey,
): InstruccionKit {
  return getDevolverLibroInstruction(
    { bibliotecario: firmante(bibliotecario), biblioteca: a(biblioteca), libro: a(libro), prestamo: a(prestamo) },
    cfg,
  );
}

export function ixEliminarPrestamo(
  bibliotecario: PublicKey,
  biblioteca: PublicKey,
  libro: PublicKey,
  prestamo: PublicKey,
): InstruccionKit {
  return getEliminarPrestamoInstruction(
    { bibliotecario: firmante(bibliotecario), biblioteca: a(biblioteca), libro: a(libro), prestamo: a(prestamo) },
    cfg,
  );
}
