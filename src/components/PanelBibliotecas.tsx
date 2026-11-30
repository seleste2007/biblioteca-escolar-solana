import { useState } from "react";
import type { PublicKey } from "@solana/web3.js";
import type { Biblioteca } from "../../clients/js/src/generated";
import { INTERFAZ } from "../config/interfaz";
import { ixCrearBiblioteca, ixEliminarBiblioteca } from "../solana/acciones";
import type { ConDireccion } from "../solana/lecturas";
import type { useOperacion } from "../useOperacion";

type Props = {
  bibliotecario: PublicKey;
  bibliotecas: ConDireccion<Biblioteca>[];
  seleccionada: string | null;
  seleccionar: (direccion: string | null) => void;
  op: ReturnType<typeof useOperacion>;
  bloqueado: boolean;
};

export function PanelBibliotecas({ bibliotecario, bibliotecas, seleccionada, seleccionar, op, bloqueado }: Props) {
  const [nombre, setNombre] = useState("");

  const crear = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = nombre.trim();
    if (await op.ejecutar(`Crear biblioteca "${n}"`, () => ixCrearBiblioteca(bibliotecario, n))) setNombre("");
  };

  return (
    <section className="panel">
      <h2>1 · Bibliotecas</h2>
      <form onSubmit={crear} className="formulario">
        <input
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder={`Ej. ${INTERFAZ.ejemplos.biblioteca}`}
          maxLength={32}
          disabled={bloqueado}
        />
        <button disabled={op.ocupado || bloqueado || !nombre.trim()}>Crear</button>
      </form>

      {bibliotecas.length === 0 ? (
        <p className="vacio">Aún no tienes bibliotecas.</p>
      ) : (
        <ul className="lista">
          {bibliotecas.map((b) => {
            const d = b.direccion.toBase58();
            return (
              <li key={d} className={d === seleccionada ? "activo" : ""} onClick={() => seleccionar(d)}>
                <div>
                  <b>{b.nombre}</b>
                  <small>{b.totalLibros} libro(s)</small>
                </div>
                <button
                  className="peligro"
                  title={b.totalLibros > 0 ? "El programa lo rechazará: todavía tiene libros" : "Eliminar biblioteca"}
                  disabled={op.ocupado}
                  onClick={async (e) => {
                    e.stopPropagation();
                    if (!confirm(`¿Eliminar la biblioteca "${b.nombre}"?`)) return;
                    if (
                      await op.ejecutar(`Eliminar biblioteca "${b.nombre}"`, () =>
                        ixEliminarBiblioteca(bibliotecario, b.direccion),
                      )
                    )
                      if (d === seleccionada) seleccionar(null);
                  }}
                >
                  🗑
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="regla">Regla: una biblioteca solo se elimina si ya no tiene libros.</p>
    </section>
  );
}
