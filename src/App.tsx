import { useCallback, useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import type { Biblioteca, Libro, Prestamo } from "../clients/js/src/generated";
import { INTERFAZ } from "./config/interfaz";
import { EXPLORER_CUENTA, PROGRAM_ID_TEXTO, PROGRAMA_SIN_CONFIGURAR } from "./solana/config";
import { leerBibliotecas, leerLibros, leerPrestamos, type ConDireccion } from "./solana/lecturas";
import { traducirError } from "./solana/errores";
import { useOperacion } from "./useOperacion";
import { BarraEstado } from "./components/BarraEstado";
import { PanelBibliotecas } from "./components/PanelBibliotecas";
import { PanelLibros } from "./components/PanelLibros";
import { PanelPrestamos } from "./components/PanelPrestamos";

export default function App() {
  const { connection } = useConnection();
  const { publicKey } = useWallet();

  const [saldo, setSaldo] = useState<number | null>(null);
  const [bibliotecas, setBibliotecas] = useState<ConDireccion<Biblioteca>[]>([]);
  const [libros, setLibros] = useState<ConDireccion<Libro>[]>([]);
  const [prestamos, setPrestamos] = useState<ConDireccion<Prestamo>[]>([]);
  const [bibliotecaSel, setBibliotecaSel] = useState<string | null>(null);
  const [libroSel, setLibroSel] = useState<string | null>(null);
  const [errorLectura, setErrorLectura] = useState<string | null>(null);

  const biblioteca = bibliotecas.find((b) => b.direccion.toBase58() === bibliotecaSel) ?? null;
  const libro = libros.find((l) => l.direccion.toBase58() === libroSel) ?? null;

  // ---- Lecturas (RPC, sin firma) ----
  const recargar = useCallback(async () => {
    if (!publicKey) return;
    setErrorLectura(null);
    try {
      setSaldo((await connection.getBalance(publicKey)) / LAMPORTS_PER_SOL);
      if (PROGRAMA_SIN_CONFIGURAR) return;
      const bs = await leerBibliotecas(connection, publicKey);
      setBibliotecas(bs);
      const b = bs.find((x) => x.direccion.toBase58() === bibliotecaSel);
      if (!b) {
        setLibros([]);
        setPrestamos([]);
        return;
      }
      const ls = await leerLibros(connection, b.direccion);
      setLibros(ls);
      const l = ls.find((x) => x.direccion.toBase58() === libroSel);
      setPrestamos(l ? await leerPrestamos(connection, l.direccion) : []);
    } catch (e) {
      setErrorLectura(traducirError(e));
    }
  }, [connection, publicKey, bibliotecaSel, libroSel]);

  useEffect(() => {
    if (!publicKey) {
      setBibliotecas([]);
      setLibros([]);
      setPrestamos([]);
      setSaldo(null);
      setBibliotecaSel(null);
      setLibroSel(null);
      return;
    }
    void recargar();
  }, [publicKey, recargar]);

  const op = useOperacion(recargar);

  return (
    <div className="app">
      <header className="encabezado">
        <div>
          <h1>📖 {INTERFAZ.titulo}</h1>
          <p className="sub">{INTERFAZ.subtitulo}</p>
        </div>
        <WalletMultiButton />
      </header>

      <section className="info">
        <span>
          Red: <b>Devnet</b>
        </span>
        <span>
          Programa:{" "}
          <a href={EXPLORER_CUENTA(PROGRAM_ID_TEXTO)} target="_blank" rel="noreferrer">
            <code>{PROGRAM_ID_TEXTO.slice(0, 6)}…{PROGRAM_ID_TEXTO.slice(-6)}</code>
          </a>
        </span>
        {publicKey && (
          <span>
            Saldo: <b>{saldo === null ? "…" : saldo.toFixed(3)} SOL</b>
            {saldo !== null && saldo < 0.05 && (
              <a href="https://faucet.solana.com" target="_blank" rel="noreferrer">
                {" "}· pedir SOL
              </a>
            )}
          </span>
        )}
        {publicKey && (
          <button className="secundario" onClick={() => void recargar()} disabled={op.ocupado}>
            ↻ Recargar
          </button>
        )}
      </section>

      {PROGRAMA_SIN_CONFIGURAR && (
        <div className="aviso">
          ⚠️ El IDL todavía no tiene tu Program ID. Despliega el programa en Solana Playground y ejecuta{" "}
          <code>npm run configurar:idl -- --program-id &lt;TU_PROGRAM_ID&gt;</code>. Mientras tanto las
          operaciones están bloqueadas.
        </div>
      )}
      {errorLectura && <div className="aviso error">Error al leer cuentas: {errorLectura}</div>}

      <BarraEstado estado={op.estado} />

      {!publicKey ? (
        <div className="vacio grande">Conecta tu wallet (en Devnet) para empezar.</div>
      ) : (
        <main className="columnas">
          <PanelBibliotecas
            bibliotecario={publicKey}
            bibliotecas={bibliotecas}
            seleccionada={bibliotecaSel}
            seleccionar={(d) => {
              setBibliotecaSel(d);
              setLibroSel(null);
            }}
            op={op}
            bloqueado={PROGRAMA_SIN_CONFIGURAR}
          />
          <PanelLibros
            bibliotecario={publicKey}
            biblioteca={biblioteca}
            libros={libros}
            seleccionado={libroSel}
            seleccionar={setLibroSel}
            op={op}
          />
          <PanelPrestamos
            bibliotecario={publicKey}
            biblioteca={biblioteca}
            libro={libro}
            prestamos={prestamos}
            op={op}
          />
        </main>
      )}

      <footer>
        Proyecto final · Solana Engineering Track Advanced · WayLearn
      </footer>
    </div>
  );
}
