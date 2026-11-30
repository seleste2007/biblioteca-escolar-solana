// Pruebas del cliente (no envían transacciones). Ejecutar: npm test
import { describe, expect, it } from "vitest";
import { Keypair, PublicKey } from "@solana/web3.js";
import { pdaBiblioteca, pdaLibro, pdaPrestamo } from "../src/solana/pdas";
import { validarEjemplares, validarTexto } from "../src/solana/validaciones";
import { traducirError } from "../src/solana/errores";
import {
  ixActualizarEjemplares,
  ixAgregarLibro,
  ixCrearBiblioteca,
  ixPrestarLibro,
} from "../src/solana/acciones";
import { aWeb3 } from "../src/solana/tx";
import idl from "../idl.json";

const bibliotecario = Keypair.generate().publicKey;

describe("PDAs", () => {
  it("son deterministas y dependen del padre", () => {
    const b1 = pdaBiblioteca(bibliotecario, "Central");
    expect(pdaBiblioteca(bibliotecario, "Central").equals(b1)).toBe(true);
    expect(pdaBiblioteca(Keypair.generate().publicKey, "Central").equals(b1)).toBe(false);
    const libro = pdaLibro(b1, "Don Quijote");
    expect(pdaPrestamo(libro, "Juan")).toBeInstanceOf(PublicKey);
    expect(pdaPrestamo(libro, "Juan").equals(pdaPrestamo(libro, "María"))).toBe(false);
    expect(pdaLibro(pdaBiblioteca(bibliotecario, "Otra"), "Don Quijote").equals(libro)).toBe(false);
  });
});

describe("Validaciones (mismas reglas que el programa)", () => {
  it("rechaza textos vacíos o de más de 32 bytes", () => {
    expect(validarTexto("")).not.toBeNull();
    expect(validarTexto("   ")).not.toBeNull();
    expect(validarTexto("a".repeat(33))).not.toBeNull();
    expect(validarTexto("ñ".repeat(17))).not.toBeNull(); // 34 bytes en UTF-8
    expect(validarTexto("Biblioteca Central")).toBeNull();
  });
  it("solo acepta de 1 a 20 ejemplares enteros", () => {
    expect(validarEjemplares(0)).not.toBeNull();
    expect(validarEjemplares(21)).not.toBeNull();
    expect(validarEjemplares(2.5)).not.toBeNull();
    expect(validarEjemplares(1)).toBeNull();
    expect(validarEjemplares(20)).toBeNull();
  });
});

describe("Instrucciones generadas con Codama", () => {
  it("crear_biblioteca usa el discriminador del IDL y marca al bibliotecario como firmante", () => {
    const ix = aWeb3(ixCrearBiblioteca(bibliotecario, "Central"));
    const disc = idl.instructions.find((i) => i.name === "crear_biblioteca")!.discriminator;
    expect([...ix.data.subarray(0, 8)]).toEqual(disc);
    expect(ix.keys[0].pubkey.equals(bibliotecario)).toBe(true);
    expect(ix.keys[0].isSigner && ix.keys[0].isWritable).toBe(true);
    expect(ix.keys[1].pubkey.equals(pdaBiblioteca(bibliotecario, "Central"))).toBe(true);
    expect(ix.programId.toBase58()).toBe(idl.address);
  });

  it("agregar_libro y prestar_libro derivan las PDAs correctas", () => {
    const b = pdaBiblioteca(bibliotecario, "Central");
    const ixL = aWeb3(ixAgregarLibro(bibliotecario, b, "Don Quijote", "Cervantes", 3));
    expect(ixL.keys.map((k) => k.pubkey.toBase58())).toContain(pdaLibro(b, "Don Quijote").toBase58());
    expect(ixL.data[ixL.data.length - 1]).toBe(3); // ejemplares (u8) es el último argumento
    const l = pdaLibro(b, "Don Quijote");
    const ixP = aWeb3(ixPrestarLibro(bibliotecario, b, l, "Juan"));
    expect(ixP.keys.map((k) => k.pubkey.toBase58())).toContain(pdaPrestamo(l, "Juan").toBase58());
  });

  it("no construye instrucciones con datos inválidos", () => {
    const b = pdaBiblioteca(bibliotecario, "Central");
    const l = pdaLibro(b, "Don Quijote");
    expect(() => ixCrearBiblioteca(bibliotecario, "")).toThrow();
    expect(() => ixAgregarLibro(bibliotecario, b, "Libro", "", 1)).toThrow();
    expect(() => ixActualizarEjemplares(bibliotecario, b, l, 0)).toThrow();
    expect(() => ixPrestarLibro(bibliotecario, b, l, "x".repeat(40))).toThrow();
  });
});

describe("Errores", () => {
  it("traduce errores propios del programa", () => {
    const e = idl.errors.find((x) => x.name === "SinEjemplares")!;
    expect(traducirError(new Error(`custom program error: 0x${e.code.toString(16)}`))).toBe(e.msg);
  });
  it("detecta cuando el usuario cancela la firma", () => {
    expect(traducirError(new Error("User rejected the request."))).toMatch(/Cancelaste/);
  });
});
