# 📖 Biblioteca Escolar en Solana

Proyecto final del **Solana Engineering Track: Advanced (WayLearn)**.

| Dato | Valor |
|---|---|
| **Ruta elegida** | Proyecto propio |
| **Nombre para el certificado** | `SELESTE RUBI MARCOS JUAN` |
| **Correo de registro** | `marcosjuanseleste@gmail.com` |
| **Red** | Devnet |
| **Program ID** | `3gYEvmC2PEgr2cFRiPAVwhL9KcRJPc7UzTG82iEP5kf4` |
| **Transacción verificable** | [prestar_libro en el Explorer](https://explorer.solana.com/tx/22UUTHUvLsXVZAPHTuiwWTmh3LBm5BQvpCxvUpyAPqBvDXvhrzARw4EoWHXmx7ZupXNgqF5jFQnm78wCLBw5Ug2U?cluster=devnet) |

---

## 1. Propósito

Una app para que un **bibliotecario** lleve en la blockchain el control de su **biblioteca**: qué **libros** tiene, cuántos **ejemplares** hay de cada uno y qué **préstamos** se han hecho a cada lector.
Cada registro es una cuenta de Solana (PDA) ligada a su "padre", y solo el bibliotecario que creó la biblioteca puede modificarla.

```
Bibliotecario (wallet)
  └── Biblioteca  PDA ["biblioteca", bibliotecario, nombre]
        └── Libro     PDA ["libro", biblioteca, titulo]
              └── Préstamo  PDA ["prestamo", libro, lector]
```

## 2. Estructura del repositorio

```
programa/lib.rs              Programa en Rust + Anchor (se despliega con Solana Playground)
idl.json                     IDL del programa (genera el cliente)
clients/js/src/generated/    Cliente TypeScript generado con Codama (no editar a mano)
scripts/                     generar-cliente.mjs · configurar-idl.mjs
src/solana/
  config.ts                  Program ID, RPC y límites
  seeds.ts · pdas.ts         Derivación de direcciones PDA
  lecturas.ts                Lecturas por RPC (getProgramAccounts + decoders de Codama)
  acciones.ts                Construcción de instrucciones con el cliente Codama
  tx.ts                      Simulación, firma con la wallet, envío y confirmación
  validaciones.ts            Mismas reglas del programa, validadas antes de firmar
  errores.ts                 Traduce errores del programa/wallet a mensajes en español
src/components/              Paneles de Bibliotecas, Libros, Préstamos y barra de estado
tests/cliente.test.ts        Pruebas del cliente (Vitest, sin transacciones)
tests-playground/anchor.test.ts  Pruebas del programa en Devnet (Solana Playground)
```

## 3. Instrucciones del programa

| Instrucción | Qué hace | Reglas que valida el programa |
|---|---|---|
| `crear_biblioteca(nombre)` | Crea la biblioteca; el firmante queda como bibliotecario | Nombre de 1 a 32 bytes |
| `agregar_libro(titulo, autor, ejemplares)` | Registra un libro con sus ejemplares | Solo el bibliotecario · textos 1-32 · **1 a 20 ejemplares** |
| `actualizar_ejemplares(ejemplares)` | Cambia cuántos ejemplares hay | Solo el bibliotecario · **no puede quedar por debajo de los prestados** |
| `prestar_libro(lector)` | Crea un préstamo y descuenta un ejemplar disponible | Solo el bibliotecario · **debe haber ejemplares disponibles** |
| `devolver_libro()` | Marca el préstamo como devuelto y guarda la fecha | Solo el bibliotecario · **no se puede devolver dos veces** |
| `eliminar_prestamo()` | Cierra la cuenta del préstamo y devuelve la renta | Solo el bibliotecario · **solo si ya fue devuelto** |
| `eliminar_libro()` | Cierra la cuenta del libro | Solo el bibliotecario · **solo si no tiene préstamos registrados** |
| `eliminar_biblioteca()` | Cierra la cuenta de la biblioteca | Solo el bibliotecario · **solo si no tiene libros** |

**Permisos y pertenencia de cuentas:** cada cuenta se valida con `seeds` + `bump` y `has_one`:
la biblioteca debe pertenecer al firmante (`has_one = bibliotecario`), el libro a la biblioteca (`has_one = biblioteca`) y el préstamo al libro (`has_one = libro`).
Las cuentas se cierran con `close = bibliotecario`, así la renta regresa a su wallet.
Los contadores (`total_libros`, `disponibles`, `prestamos_registrados`) usan `checked_add/sub`.
Las fechas de préstamo y devolución se toman del reloj de la red (`Clock::get()`), no del navegador.

**Correspondencia con lo que pide la evaluación:**

| Competencia | Dónde se demuestra |
|---|---|
| Creación de cuentas | `crear_biblioteca`, `agregar_libro`, `prestar_libro` |
| Lectura | El frontend lee bibliotecas, libros y préstamos con `getProgramAccounts` |
| Modificación | `actualizar_ejemplares`, `devolver_libro` |
| Permisos | `has_one = bibliotecario` en todas las operaciones; otra wallet es rechazada |
| Baja o cierre condicionado | `eliminar_prestamo` (solo devuelto), `eliminar_libro` (sin préstamos), `eliminar_biblioteca` (sin libros) |

## 4. Mi contribución

Es un proyecto propio, no una modificación del registro de ventas. Hice lo siguiente:

- Diseñé el modelo de tres niveles **Biblioteca → Libro → Préstamo** con PDAs encadenadas.
- Escribí las **8 instrucciones**, con reglas de negocio de inventario: no prestar si no hay ejemplares, no reducir ejemplares por debajo de los prestados y no borrar nada que todavía tenga registros dependientes.
- Agregué el flujo de **devolución**: guarda la fecha con el reloj de la red y libera el ejemplar; un préstamo devuelto no se puede devolver otra vez.
- Generé el cliente con **Codama** a partir del IDL y lo conecté a un frontend **React + Wallet Adapter**.
- El frontend **simula la transacción antes de pedir la firma**, así que si el programa la rechaza se muestra el motivo en español sin gastar SOL.
- Escribí pruebas del cliente (Vitest) y pruebas del programa en Devnet con **casos de rechazo**.
- Usé IA como apoyo para generar parte del código; revisé cada instrucción, la desplegué y probé el flujo completo y los rechazos en Devnet.

## 5. Despliegue del programa (Solana Playground)

1. Abre <https://beta.solpg.io>, crea un proyecto **Anchor (Rust)** y pega `programa/lib.rs` en `src/lib.rs`.
2. Conéctate a **Devnet** con el botón "Not connected" (eso crea la wallet de Playground). Pide SOL con `solana airdrop 2` en la terminal o en <https://faucet.solana.com>.
3. Haz clic en **Build** y luego en **Deploy**. Copia el **Program ID** y pégalo en la tabla de arriba.
4. Copia `tests-playground/anchor.test.ts` a la carpeta `tests/` de Playground y presiona **Test**. Las firmas de las transacciones aparecen en la consola.

## 6. Configuración y ejecución del frontend

Requisitos: **Node.js 22.12 o superior**, una wallet en el navegador (Phantom, Solflare o Backpack) configurada en **Devnet** y con algo de SOL.

```bash
npm ci
npm run configurar:idl -- --program-id <TU_PROGRAM_ID>
npm run dev
```

> El `idl.json` del repo ya corresponde a `programa/lib.rs`; solo falta poner el Program ID.
> Si cambias `programa/lib.rs`, exporta el IDL de Playground a `tmp-idl/biblioteca_escolar.json` y usa
> `npm run configurar:idl -- ./tmp-idl/biblioteca_escolar.json --program-id <TU_PROGRAM_ID>`.

Abre <http://localhost:5173> y conecta tu wallet.

**En Codespaces:** Code → Codespaces → Create codespace. El contenedor instala las dependencias y genera el cliente solo. Luego ejecuta `npm run dev` y abre el puerto 5173 en una pestaña donde tengas la wallet.

Variables opcionales: copia `.env.example` a `.env.local` y pon `VITE_RPC_URL` si quieres usar otro RPC de Devnet.

Otros comandos:

| Comando | Para qué |
|---|---|
| `npm run cliente` | Regenera el cliente Codama desde `idl.json` |
| `npm test` | Pruebas del cliente |
| `npm run verificar` | Revisión de tipos + pruebas + build |

## 7. Cómo probar y verificar

**Pruebas automáticas**
- `npm test`: comprueba las PDAs, las validaciones, que las instrucciones usen el discriminador del IDL y la traducción de errores (8 pruebas).
- Playground → **Test**: hace el flujo completo en Devnet y 8 casos de rechazo (`EjemplaresInvalidos`, `SinEjemplares`, `EjemplaresMenoresQuePrestados`, `PrestamoNoDevuelto`, `LibroConPrestamos`, `BibliotecaConLibros`, otra wallet intentando registrar una devolución y `PrestamoYaDevuelto`).

**Prueba manual en el frontend**
1. Crea la biblioteca `Biblioteca UTSEM` → aprueba en la wallet → aparece el enlace al Explorer.
2. Selecciónala y agrega el libro `Cien años de soledad` con **1 ejemplar**.
3. Selecciona el libro y préstalo a `Juan Pérez`. Disponibles pasa a 0.
4. Intenta prestarlo a `Ana López`: el programa lo rechaza con *"No hay ejemplares disponibles para prestar"*.
5. Intenta eliminar el préstamo de Juan: se rechaza con *"Solo se pueden eliminar préstamos ya devueltos"*.
6. Intenta eliminar el libro o la biblioteca: se rechazan porque todavía tienen registros.
7. Pulsa **Devolver** en el préstamo de Juan: queda "Devuelto" con fecha y el ejemplar vuelve a estar disponible. Pulsar **Devolver** otra vez se rechaza.
8. Elimina el préstamo, luego el libro y luego la biblioteca: las tres operaciones se confirman y las listas se actualizan.

Cada operación confirmada muestra su firma con un enlace a `explorer.solana.com` (devnet).

## 8. Evidencias

Firmas obtenidas al correr `tests-playground/anchor.test.ts` en Solana Playground (13 pruebas aprobadas, 0 fallidas).

Historial del programa en el Explorer: `https://explorer.solana.com/address/3gYEvmC2PEgr2cFRiPAVwhL9KcRJPc7UzTG82iEP5kf4?cluster=devnet`

| Operación | Firma (Devnet) |
|---|---|
| crear_biblioteca | [`4JDFAZUfCRPrZvWqcswj…`](https://explorer.solana.com/tx/4JDFAZUfCRPrZvWqcswjVgQ4dDnhodCDZVbrhqyQ1uBaCximgnMFDmbTX6BWx66uJ74W4Y7gwLpz1GpZqoAoZtuE?cluster=devnet) |
| agregar_libro | [`22vEBPjjfotXGsHbD27S…`](https://explorer.solana.com/tx/22vEBPjjfotXGsHbD27SXU59FfGJgmdU5v9Ep6rVtU92HFbtwjLEUgUZmXyD76XGaWgjqHH5fYZfiPxcSoWM2GZZ?cluster=devnet) |
| prestar_libro | [`22UUTHUvLsXVZAPHTuiw…`](https://explorer.solana.com/tx/22UUTHUvLsXVZAPHTuiwWTmh3LBm5BQvpCxvUpyAPqBvDXvhrzARw4EoWHXmx7ZupXNgqF5jFQnm78wCLBw5Ug2U?cluster=devnet) |
| devolver_libro | [`4k2CBtGgR4zZTkp5BnYT…`](https://explorer.solana.com/tx/4k2CBtGgR4zZTkp5BnYT6WsCPQmMcioSctegZ87FRPpjWpeV9h9FAusm1QbAjEpeRGG6uuBcc9KiN8krp1aQogX7?cluster=devnet) |
| actualizar_ejemplares | [`Ysb6gsgLApMz1rnDRRyM…`](https://explorer.solana.com/tx/Ysb6gsgLApMz1rnDRRyMjC9DKab1yN8HAi3uCHNrXGVFCdwxEBNzd3TqA8zokVfkFMYgXxe7gAMVD76q2dDUHJr?cluster=devnet) |
| eliminar_prestamo | [`pPdhbKFm57Xwh4hxggjF…`](https://explorer.solana.com/tx/pPdhbKFm57Xwh4hxggjFvcDpNypXHqgEXTcfrkWfEqCUwHLLXnET1L1imHfKVU7oxsNtsqxEBxoXCBViGwCdA7X?cluster=devnet) |
| eliminar_libro | [`375erkDmCRLN5PTK6ZuV…`](https://explorer.solana.com/tx/375erkDmCRLN5PTK6ZuVjG8sQhhJJQvsEDueV1mYvnsz3bcnd2G2GMQ5imZCuTu7c6Ybo5KtGJWhjFwduZHqteyg?cluster=devnet) |
| eliminar_biblioteca | [`4o6FDWay4f59PbwY5xeZ…`](https://explorer.solana.com/tx/4o6FDWay4f59PbwY5xeZY2pFtEsuFKLPFZvzwRGAUrrtSJPfYTFG7bHX3q6WJWYjUS7LJy8MhMwGsxSVZAqQk3LJ?cluster=devnet) |
| Rechazo: prestar sin ejemplares | El programa lo rechaza en la simulación y no se envía. Ver `images/rechazo.png` |

![Pantalla principal](images/app.png)
![Operación confirmada](images/confirmacion.png)
![Regla rechazada](images/rechazo.png)

## 9. Tecnologías

Rust · Anchor 0.30 · Solana Playground · Codama · @solana/kit · @solana/web3.js · Wallet Adapter · React 19 · Vite · TypeScript · Vitest
