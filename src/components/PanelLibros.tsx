import { useState } from "react";
import type { PublicKey } from "@solana/web3.js";
import type { Biblioteca, Libro } from "../../clients/js/src/generated";
import { INTERFAZ } from "../config/interfaz";
import { LIMITES } from "../solana/config";
import { ixActualizarEjemplares, ixAgregarLibro, ixEliminarLibro } from "../solana/acciones";
import type { ConDireccion } from "../solana/lecturas";
import type { useOperacion } from "../useOperacion";

type Props = {
  bibliotecario: PublicKey;
  biblioteca: ConDireccion<Biblioteca> | null;
  libros: ConDireccion<Libro>[];
  seleccionado: string | null;
  seleccionar: (direccion: string | null) => void;
  op: ReturnType<typeof useOperacion>;
};

export function PanelLibros({ bibliotecario, biblioteca, libros, seleccionado, seleccionar, op }: Props) {
  const [titulo, setTitulo] = useState("");
  const [autor, setAutor] = useState("");
  const [ejemplares, setEjemplares] = useState("1");

  if (!biblioteca)
    return (
      <section className="panel">
        <h2>2 · Libros</h2>
        <p className="vacio">Selecciona una biblioteca.</p>
      </section>
    );

  const agregar = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = titulo.trim();
    if (
      await op.ejecutar(`Agregar libro "${t}"`, () =>
        ixAgregarLibro(bibliotecario, biblioteca.direccion, t, autor.trim(), Number(ejemplares)),
      )
    ) {
      setTitulo("");
      setAutor("");
      setEjemplares("1");
    }
  };

  return (
    <section className="panel">
      <h2>2 · Libros de {biblioteca.nombre}</h2>
      <form onSubmit={agregar} className="formulario columna">
        <input
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder={`Título. Ej. ${INTERFAZ.ejemplos.titulo}`}
          maxLength={32}
        />
        <input
          value={autor}
          onChange={(e) => setAutor(e.target.value)}
          placeholder={`Autor. Ej. ${INTERFAZ.ejemplos.autor}`}
          maxLength={32}
        />
        <div className="formulario">
          <label className="etiqueta-campo">
            Ejemplares
            <input
              type="number"
              min={LIMITES.ejemplaresMin}
              max={LIMITES.ejemplaresMax}
              value={ejemplares}
              onChange={(e) => setEjemplares(e.target.value)}
              className="nota"
            />
          </label>
          <button disabled={op.ocupado || !titulo.trim() || !autor.trim() || ejemplares === ""}>Agregar libro</button>
        </div>
      </form>

      {libros.length === 0 ? (
        <p className="vacio">Esta biblioteca no tiene libros.</p>
      ) : (
        <ul className="lista">
          {libros.map((l) => (
            <FilaLibro
              key={l.direccion.toBase58()}
              libro={l}
              activo={l.direccion.toBase58() === seleccionado}
              seleccionar={() => seleccionar(l.direccion.toBase58())}
              op={op}
              actualizar={(n) =>
                op.ejecutar(`Cambiar ejemplares de "${l.titulo}" a ${n}`, () =>
                  ixActualizarEjemplares(bibliotecario, biblioteca.direccion, l.direccion, n),
                )
              }
              eliminar={async () => {
                if (!confirm(`¿Eliminar el libro "${l.titulo}"?`)) return;
                if (
                  await op.ejecutar(`Eliminar libro "${l.titulo}"`, () =>
                    ixEliminarLibro(bibliotecario, biblioteca.direccion, l.direccion),
                  )
                )
                  if (l.direccion.toBase58() === seleccionado) seleccionar(null);
              }}
            />
          ))}
        </ul>
      )}
      <p className="regla">
        Reglas: los ejemplares no pueden bajar de los que están prestados, y un libro solo se elimina si no
        tiene préstamos registrados.
      </p>
    </section>
  );
}

function FilaLibro({
  libro,
  activo,
  seleccionar,
  op,
  actualizar,
  eliminar,
}: {
  libro: ConDireccion<Libro>;
  activo: boolean;
  seleccionar: () => void;
  op: ReturnType<typeof useOperacion>;
  actualizar: (ejemplares: number) => Promise<boolean>;
  eliminar: () => Promise<void>;
}) {
  const [cantidad, setCantidad] = useState(String(libro.ejemplares));
  const prestados = libro.ejemplares - libro.disponibles;

  return (
    <li className={`libro ${activo ? "activo" : ""}`} onClick={seleccionar}>
      <div className="cabecera">
        <div>
          <b>{libro.titulo}</b>
          <small>{libro.autor}</small>
        </div>
        <span className={`etiqueta ${libro.disponibles > 0 ? "ok" : "pendiente"}`}>
          {libro.disponibles}/{libro.ejemplares} disponibles
        </span>
      </div>
      <small>
        {prestados} prestado(s) ahora · {libro.prestamosRegistrados} préstamo(s) registrados
      </small>
      <div className="acciones" onClick={(e) => e.stopPropagation()}>
        <input
          type="number"
          min={LIMITES.ejemplaresMin}
          max={LIMITES.ejemplaresMax}
          value={cantidad}
          onChange={(e) => setCantidad(e.target.value)}
          className="nota"
        />
        <button
          className="secundario"
          disabled={op.ocupado || cantidad === "" || Number(cantidad) === libro.ejemplares}
          title={`No puede ser menor que ${prestados} (prestados ahora)`}
          onClick={() => void actualizar(Number(cantidad))}
        >
          Cambiar ejemplares
        </button>
        <button
          className="peligro"
          disabled={op.ocupado}
          title={
            libro.prestamosRegistrados > 0 ? "El programa lo rechazará: tiene préstamos registrados" : "Eliminar libro"
          }
          onClick={() => void eliminar()}
        >
          🗑
        </button>
      </div>
    </li>
  );
}
