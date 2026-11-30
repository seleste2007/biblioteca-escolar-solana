import { useState } from "react";
import type { PublicKey } from "@solana/web3.js";
import type { Biblioteca, Libro, Prestamo } from "../../clients/js/src/generated";
import { INTERFAZ } from "../config/interfaz";
import { ixDevolverLibro, ixEliminarPrestamo, ixPrestarLibro } from "../solana/acciones";
import type { ConDireccion } from "../solana/lecturas";
import type { useOperacion } from "../useOperacion";

type Props = {
  bibliotecario: PublicKey;
  biblioteca: ConDireccion<Biblioteca> | null;
  libro: ConDireccion<Libro> | null;
  prestamos: ConDireccion<Prestamo>[];
  op: ReturnType<typeof useOperacion>;
};

const fecha = (segundos: bigint) =>
  new Date(Number(segundos) * 1000).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" });

export function PanelPrestamos({ bibliotecario, biblioteca, libro, prestamos, op }: Props) {
  const [lector, setLector] = useState("");

  if (!biblioteca || !libro)
    return (
      <section className="panel">
        <h2>3 · Préstamos</h2>
        <p className="vacio">Selecciona un libro.</p>
      </section>
    );

  const prestar = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = lector.trim();
    if (
      await op.ejecutar(`Prestar "${libro.titulo}" a ${n}`, () =>
        ixPrestarLibro(bibliotecario, biblioteca.direccion, libro.direccion, n),
      )
    )
      setLector("");
  };

  return (
    <section className="panel">
      <h2>3 · Préstamos de “{libro.titulo}”</h2>
      <form onSubmit={prestar} className="formulario">
        <input
          value={lector}
          onChange={(e) => setLector(e.target.value)}
          placeholder={`Lector. Ej. ${INTERFAZ.ejemplos.lector}`}
          maxLength={32}
        />
        <button
          disabled={op.ocupado || !lector.trim()}
          title={libro.disponibles === 0 ? "El programa lo rechazará: no hay ejemplares disponibles" : ""}
        >
          Prestar
        </button>
      </form>
      <p className="regla">Disponibles ahora: {libro.disponibles} de {libro.ejemplares}</p>

      {prestamos.length === 0 ? (
        <p className="vacio">Este libro no tiene préstamos.</p>
      ) : (
        <ul className="lista prestamos">
          {prestamos.map((p) => (
            <li key={p.direccion.toBase58()} className="prestamo">
              <div className="cabecera">
                <b>{p.lector}</b>
                {p.devuelto ? (
                  <span className="etiqueta ok">Devuelto</span>
                ) : (
                  <span className="etiqueta pendiente">Prestado</span>
                )}
              </div>
              <p className="descripcion">
                Prestado: {fecha(p.fechaPrestamo)}
                {p.devuelto && <> · Devuelto: {fecha(p.fechaDevolucion)}</>}
              </p>
              <div className="acciones">
                <button
                  disabled={op.ocupado}
                  title={p.devuelto ? "El programa lo rechazará: ya fue devuelto" : ""}
                  onClick={() =>
                    void op.ejecutar(`Devolver préstamo de ${p.lector}`, () =>
                      ixDevolverLibro(bibliotecario, biblioteca.direccion, libro.direccion, p.direccion),
                    )
                  }
                >
                  ↩ Devolver
                </button>
                <button
                  className="peligro"
                  disabled={op.ocupado}
                  title={p.devuelto ? "Eliminar préstamo" : "El programa lo rechazará: aún no se devuelve"}
                  onClick={() => {
                    if (!confirm(`¿Eliminar el préstamo de ${p.lector}?`)) return;
                    void op.ejecutar(`Eliminar préstamo de ${p.lector}`, () =>
                      ixEliminarPrestamo(bibliotecario, biblioteca.direccion, libro.direccion, p.direccion),
                    );
                  }}
                >
                  🗑
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="regla">
        Reglas: solo se presta si hay ejemplares disponibles, un préstamo no se devuelve dos veces y solo se
        eliminan préstamos ya devueltos.
      </p>
    </section>
  );
}
