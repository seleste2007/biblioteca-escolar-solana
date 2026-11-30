// Pruebas para Solana Playground (pestaña "Test").
// Copia este archivo a la carpeta tests/ de tu proyecto en beta.solpg.io y presiona "Test".
// Envían transacciones REALES a Devnet con la wallet de Playground (pg.wallet).

describe("Biblioteca Escolar", () => {
  const sufijo = Date.now().toString().slice(-6); // nombres únicos en cada ejecución
  const nombreBiblioteca = `Bib-${sufijo}`;
  const titulo = `Libro ${sufijo}`;

  const enc = (s: string) => Buffer.from(s, "utf8");
  const pid = pg.PROGRAM_ID;
  const bibliotecario = pg.wallet.publicKey;

  const [biblioteca] = web3.PublicKey.findProgramAddressSync(
    [enc("biblioteca"), bibliotecario.toBuffer(), enc(nombreBiblioteca)], pid);
  const [libro] = web3.PublicKey.findProgramAddressSync(
    [enc("libro"), biblioteca.toBuffer(), enc(titulo)], pid);
  const prestamoDe = (lector: string) =>
    web3.PublicKey.findProgramAddressSync([enc("prestamo"), libro.toBuffer(), enc(lector)], pid)[0];
  const pJuan = prestamoDe("Juan");
  const pMaria = prestamoDe("María");
  const pPedro = prestamoDe("Pedro");

  const sistema = web3.SystemProgram.programId;
  const ctxLibro = { bibliotecario, biblioteca, libro };
  const ctxPrestamo = (prestamo: web3.PublicKey) => ({ bibliotecario, biblioteca, libro, prestamo });

  /**
   * Devnet a veces tarda en reflejar una transacción ya confirmada.
   * Vuelve a leer (hasta ~30 s) hasta que el dato cumpla la condición.
   */
  async function leerHasta<T>(leer: () => Promise<T>, listo: (v: T) => boolean): Promise<T> {
    let ultimo: any;
    for (let i = 0; i < 30; i++) {
      try {
        ultimo = await leer();
        if (listo(ultimo)) return ultimo;
      } catch (e) {
        ultimo = e; // la cuenta todavía no aparece en el RPC
      }
      // Playground no tiene setTimeout: esperamos ~1 s comprobando el reloj.
      const fin = Date.now() + 1000;
      while (Date.now() < fin) {}
    }
    if (ultimo instanceof Error) throw ultimo;
    return ultimo;
  }

  /** Espera que la promesa falle con el error indicado (caso de rechazo). */
  async function debeFallar(p: Promise<unknown>, error: string | string[]) {
    const esperados = Array.isArray(error) ? error : [error];
    try {
      await p;
    } catch (e) {
      const texto = String(e) + JSON.stringify((e as any).logs ?? "");
      assert.ok(esperados.some((x) => texto.includes(x)), `Se esperaba ${error} y llegó: ${texto}`);
      console.log(`   ✔ rechazado correctamente: ${error}`);
      return;
    }
    assert.fail(`La operación debía fallar con ${error}`);
  }

  it("crea la biblioteca y un libro con 2 ejemplares", async () => {
    let tx = await pg.program.methods.crearBiblioteca(nombreBiblioteca)
      .accounts({ bibliotecario, biblioteca, systemProgram: sistema }).rpc();
    console.log("crear_biblioteca:", tx);

    tx = await pg.program.methods.agregarLibro(titulo, "Gabriel García Márquez", 2)
      .accounts({ ...ctxLibro, systemProgram: sistema }).rpc();
    console.log("agregar_libro:", tx);

    const b = await leerHasta(() => pg.program.account.biblioteca.fetch(biblioteca), (x) => x.totalLibros === 1);
    const l = await leerHasta(() => pg.program.account.libro.fetch(libro), (x) => x.disponibles === 2);
    assert.equal(b.totalLibros, 1);
    assert.equal(l.ejemplares, 2);
    assert.equal(l.disponibles, 2);
  });

  it("RECHAZA un libro con 0 ejemplares", async () => {
    const [otro] = web3.PublicKey.findProgramAddressSync(
      [enc("libro"), biblioteca.toBuffer(), enc(`Cero ${sufijo}`)], pid);
    await debeFallar(
      pg.program.methods.agregarLibro(`Cero ${sufijo}`, "Autor", 0)
        .accounts({ bibliotecario, biblioteca, libro: otro, systemProgram: sistema }).rpc(),
      "EjemplaresInvalidos",
    );
  });

  it("presta los 2 ejemplares", async () => {
    let tx = await pg.program.methods.prestarLibro("Juan")
      .accounts({ ...ctxPrestamo(pJuan), systemProgram: sistema }).rpc();
    console.log("prestar_libro (Juan):", tx);
    tx = await pg.program.methods.prestarLibro("María")
      .accounts({ ...ctxPrestamo(pMaria), systemProgram: sistema }).rpc();
    console.log("prestar_libro (María):", tx);

    const l = await leerHasta(() => pg.program.account.libro.fetch(libro), (x) => x.disponibles === 0);
    assert.equal(l.disponibles, 0);
    assert.equal(l.prestamosRegistrados, 2);
  });

  it("RECHAZA prestar cuando no quedan ejemplares", async () => {
    await debeFallar(
      pg.program.methods.prestarLibro("Pedro").accounts({ ...ctxPrestamo(pPedro), systemProgram: sistema }).rpc(),
      "SinEjemplares",
    );
  });

  it("RECHAZA bajar los ejemplares por debajo de los prestados", async () => {
    await debeFallar(
      pg.program.methods.actualizarEjemplares(1).accounts(ctxLibro).rpc(),
      "EjemplaresMenoresQuePrestados",
    );
  });

  it("RECHAZA eliminar un préstamo que no se ha devuelto", async () => {
    await debeFallar(
      pg.program.methods.eliminarPrestamo().accounts(ctxPrestamo(pJuan)).rpc(),
      "PrestamoNoDevuelto",
    );
  });

  it("RECHAZA eliminar el libro mientras tenga préstamos", async () => {
    await debeFallar(pg.program.methods.eliminarLibro().accounts(ctxLibro).rpc(), "LibroConPrestamos");
  });

  it("RECHAZA eliminar la biblioteca mientras tenga libros", async () => {
    await debeFallar(
      pg.program.methods.eliminarBiblioteca().accounts({ bibliotecario, biblioteca }).rpc(),
      "BibliotecaConLibros",
    );
  });

  it("RECHAZA que otra wallet registre una devolución", async () => {
    const intruso = web3.Keypair.generate();
    // El intruso no necesita SOL: la transacción falla antes de cobrar comisión.
    const ix = await pg.program.methods.devolverLibro()
      .accounts({ bibliotecario: intruso.publicKey, biblioteca, libro, prestamo: pJuan }).instruction();
    const tx = new web3.Transaction().add(ix);
    tx.feePayer = bibliotecario;
    tx.recentBlockhash = (await pg.connection.getLatestBlockhash()).blockhash;
    tx.partialSign(intruso);
    const firmada = await pg.wallet.signTransaction(tx);
    // has_one = bibliotecario → NoAutorizado (6005 = 0x1775), o seeds → ConstraintSeeds (2006 = 0x7d6)
    await debeFallar(pg.connection.sendRawTransaction(firmada.serialize()), ["0x1775", "0x7d6", "NoAutorizado"]);
  });

  it("devuelve el libro de Juan y libera un ejemplar", async () => {
    const tx = await pg.program.methods.devolverLibro().accounts(ctxPrestamo(pJuan)).rpc();
    console.log("devolver_libro (Juan):", tx);
    const p = await leerHasta(() => pg.program.account.prestamo.fetch(pJuan), (x) => x.devuelto);
    const l = await leerHasta(() => pg.program.account.libro.fetch(libro), (x) => x.disponibles === 1);
    assert.equal(p.devuelto, true);
    assert.equal(l.disponibles, 1);
  });

  it("RECHAZA devolver dos veces el mismo préstamo", async () => {
    await debeFallar(pg.program.methods.devolverLibro().accounts(ctxPrestamo(pJuan)).rpc(), "PrestamoYaDevuelto");
  });

  it("aumenta los ejemplares a 3", async () => {
    const tx = await pg.program.methods.actualizarEjemplares(3).accounts(ctxLibro).rpc();
    console.log("actualizar_ejemplares:", tx);
    const l = await leerHasta(() => pg.program.account.libro.fetch(libro), (x) => x.ejemplares === 3);
    assert.equal(l.ejemplares, 3);
    assert.equal(l.disponibles, 2); // 3 ejemplares - 1 prestado (María)
  });

  it("cierra todo: préstamos → libro → biblioteca y recupera la renta", async () => {
    let tx = await pg.program.methods.devolverLibro().accounts(ctxPrestamo(pMaria)).rpc();
    console.log("devolver_libro (María):", tx);
    tx = await pg.program.methods.eliminarPrestamo().accounts(ctxPrestamo(pJuan)).rpc();
    console.log("eliminar_prestamo (Juan):", tx);
    tx = await pg.program.methods.eliminarPrestamo().accounts(ctxPrestamo(pMaria)).rpc();
    console.log("eliminar_prestamo (María):", tx);
    tx = await pg.program.methods.eliminarLibro().accounts(ctxLibro).rpc();
    console.log("eliminar_libro:", tx);
    tx = await pg.program.methods.eliminarBiblioteca().accounts({ bibliotecario, biblioteca }).rpc();
    console.log("eliminar_biblioteca:", tx);

    const cerrada = (cuenta: web3.PublicKey) => leerHasta(() => pg.connection.getAccountInfo(cuenta), (x) => x === null);
    assert.equal(await cerrada(pJuan), null);
    assert.equal(await cerrada(libro), null);
    assert.equal(await cerrada(biblioteca), null);
  });
});
