// Programa: Biblioteca Escolar (Solana + Anchor)
// Modelo: Biblioteca (bibliotecario) -> Libro -> Préstamo, todas como PDAs.
// Pegar en Solana Playground (src/lib.rs) y poner el Program ID en la línea de abajo.

use anchor_lang::prelude::*;

declare_id!("3gYEvmC2PEgr2cFRiPAVwhL9KcRJPc7UzTG82iEP5kf4");

const MAX_TEXTO: usize = 32;
const MAX_EJEMPLARES: u8 = 20;

#[program]
pub mod biblioteca_escolar {
    use super::*;

    // ---------- BIBLIOTECA ----------

    /// Crea una biblioteca. El firmante queda como bibliotecario (autoridad).
    pub fn crear_biblioteca(ctx: Context<CrearBiblioteca>, nombre: String) -> Result<()> {
        validar_texto(&nombre)?;
        let biblioteca = &mut ctx.accounts.biblioteca;
        biblioteca.bibliotecario = ctx.accounts.bibliotecario.key();
        biblioteca.nombre = nombre;
        biblioteca.total_libros = 0;
        biblioteca.bump = ctx.bumps.biblioteca;
        Ok(())
    }

    /// Cierra la biblioteca. Regla: solo si ya no tiene libros.
    pub fn eliminar_biblioteca(ctx: Context<EliminarBiblioteca>) -> Result<()> {
        require!(
            ctx.accounts.biblioteca.total_libros == 0,
            ErrorBiblioteca::BibliotecaConLibros
        );
        Ok(())
    }

    // ---------- LIBRO ----------

    /// Registra un libro con su número de ejemplares (1 a 20).
    pub fn agregar_libro(
        ctx: Context<AgregarLibro>,
        titulo: String,
        autor: String,
        ejemplares: u8,
    ) -> Result<()> {
        validar_texto(&titulo)?;
        validar_texto(&autor)?;
        validar_ejemplares(ejemplares)?;

        let libro = &mut ctx.accounts.libro;
        libro.biblioteca = ctx.accounts.biblioteca.key();
        libro.titulo = titulo;
        libro.autor = autor;
        libro.ejemplares = ejemplares;
        libro.disponibles = ejemplares;
        libro.prestamos_registrados = 0;
        libro.bump = ctx.bumps.libro;

        let biblioteca = &mut ctx.accounts.biblioteca;
        biblioteca.total_libros = biblioteca
            .total_libros
            .checked_add(1)
            .ok_or(ErrorBiblioteca::Desbordamiento)?;
        Ok(())
    }

    /// Cambia el número de ejemplares.
    /// Regla: no puede quedar por debajo de los ejemplares que están prestados ahora.
    pub fn actualizar_ejemplares(ctx: Context<ModificarLibro>, ejemplares: u8) -> Result<()> {
        validar_ejemplares(ejemplares)?;
        let libro = &mut ctx.accounts.libro;
        let prestados = libro
            .ejemplares
            .checked_sub(libro.disponibles)
            .ok_or(ErrorBiblioteca::Desbordamiento)?;
        require!(
            ejemplares >= prestados,
            ErrorBiblioteca::EjemplaresMenoresQuePrestados
        );
        libro.ejemplares = ejemplares;
        libro.disponibles = ejemplares - prestados;
        Ok(())
    }

    /// Cierra el libro. Regla: solo si no tiene préstamos registrados.
    pub fn eliminar_libro(ctx: Context<EliminarLibro>) -> Result<()> {
        require!(
            ctx.accounts.libro.prestamos_registrados == 0,
            ErrorBiblioteca::LibroConPrestamos
        );
        let biblioteca = &mut ctx.accounts.biblioteca;
        biblioteca.total_libros = biblioteca
            .total_libros
            .checked_sub(1)
            .ok_or(ErrorBiblioteca::Desbordamiento)?;
        Ok(())
    }

    // ---------- PRÉSTAMO ----------

    /// Presta un ejemplar a un lector. Regla: debe haber ejemplares disponibles.
    pub fn prestar_libro(ctx: Context<PrestarLibro>, lector: String) -> Result<()> {
        validar_texto(&lector)?;
        let libro = &mut ctx.accounts.libro;
        require!(libro.disponibles > 0, ErrorBiblioteca::SinEjemplares);
        libro.disponibles -= 1;
        libro.prestamos_registrados = libro
            .prestamos_registrados
            .checked_add(1)
            .ok_or(ErrorBiblioteca::Desbordamiento)?;

        let prestamo = &mut ctx.accounts.prestamo;
        prestamo.libro = libro.key();
        prestamo.lector = lector;
        prestamo.fecha_prestamo = Clock::get()?.unix_timestamp;
        prestamo.fecha_devolucion = 0;
        prestamo.devuelto = false;
        prestamo.bump = ctx.bumps.prestamo;
        Ok(())
    }

    /// Marca el préstamo como devuelto y libera el ejemplar.
    /// Regla: no se puede devolver dos veces.
    pub fn devolver_libro(ctx: Context<ModificarPrestamo>) -> Result<()> {
        let prestamo = &mut ctx.accounts.prestamo;
        require!(!prestamo.devuelto, ErrorBiblioteca::PrestamoYaDevuelto);
        prestamo.devuelto = true;
        prestamo.fecha_devolucion = Clock::get()?.unix_timestamp;

        let libro = &mut ctx.accounts.libro;
        libro.disponibles = libro
            .disponibles
            .checked_add(1)
            .ok_or(ErrorBiblioteca::Desbordamiento)?;
        Ok(())
    }

    /// Cierra el préstamo y devuelve la renta al bibliotecario.
    /// Regla: solo se pueden eliminar préstamos ya devueltos.
    pub fn eliminar_prestamo(ctx: Context<EliminarPrestamo>) -> Result<()> {
        require!(
            ctx.accounts.prestamo.devuelto,
            ErrorBiblioteca::PrestamoNoDevuelto
        );
        let libro = &mut ctx.accounts.libro;
        libro.prestamos_registrados = libro
            .prestamos_registrados
            .checked_sub(1)
            .ok_or(ErrorBiblioteca::Desbordamiento)?;
        Ok(())
    }
}

fn validar_texto(texto: &str) -> Result<()> {
    require!(!texto.trim().is_empty(), ErrorBiblioteca::TextoVacio);
    require!(texto.len() <= MAX_TEXTO, ErrorBiblioteca::TextoMuyLargo);
    Ok(())
}

fn validar_ejemplares(ejemplares: u8) -> Result<()> {
    require!(
        ejemplares >= 1 && ejemplares <= MAX_EJEMPLARES,
        ErrorBiblioteca::EjemplaresInvalidos
    );
    Ok(())
}

// ================= CUENTAS =================

#[account]
#[derive(InitSpace)]
pub struct Biblioteca {
    pub bibliotecario: Pubkey,
    #[max_len(32)]
    pub nombre: String,
    pub total_libros: u32,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Libro {
    pub biblioteca: Pubkey,
    #[max_len(32)]
    pub titulo: String,
    #[max_len(32)]
    pub autor: String,
    pub ejemplares: u8,
    pub disponibles: u8,
    pub prestamos_registrados: u32,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Prestamo {
    pub libro: Pubkey,
    #[max_len(32)]
    pub lector: String,
    pub fecha_prestamo: i64,
    pub fecha_devolucion: i64,
    pub devuelto: bool,
    pub bump: u8,
}

// ================= CONTEXTOS =================

#[derive(Accounts)]
#[instruction(nombre: String)]
pub struct CrearBiblioteca<'info> {
    #[account(mut)]
    pub bibliotecario: Signer<'info>,
    #[account(
        init,
        payer = bibliotecario,
        space = 8 + Biblioteca::INIT_SPACE,
        seeds = [b"biblioteca", bibliotecario.key().as_ref(), nombre.as_bytes()],
        bump
    )]
    pub biblioteca: Account<'info, Biblioteca>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct EliminarBiblioteca<'info> {
    #[account(mut)]
    pub bibliotecario: Signer<'info>,
    #[account(
        mut,
        close = bibliotecario,
        has_one = bibliotecario @ ErrorBiblioteca::NoAutorizado,
        seeds = [b"biblioteca", bibliotecario.key().as_ref(), biblioteca.nombre.as_bytes()],
        bump = biblioteca.bump
    )]
    pub biblioteca: Account<'info, Biblioteca>,
}

#[derive(Accounts)]
#[instruction(titulo: String)]
pub struct AgregarLibro<'info> {
    #[account(mut)]
    pub bibliotecario: Signer<'info>,
    #[account(
        mut,
        has_one = bibliotecario @ ErrorBiblioteca::NoAutorizado,
        seeds = [b"biblioteca", bibliotecario.key().as_ref(), biblioteca.nombre.as_bytes()],
        bump = biblioteca.bump
    )]
    pub biblioteca: Account<'info, Biblioteca>,
    #[account(
        init,
        payer = bibliotecario,
        space = 8 + Libro::INIT_SPACE,
        seeds = [b"libro", biblioteca.key().as_ref(), titulo.as_bytes()],
        bump
    )]
    pub libro: Account<'info, Libro>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ModificarLibro<'info> {
    pub bibliotecario: Signer<'info>,
    #[account(
        has_one = bibliotecario @ ErrorBiblioteca::NoAutorizado,
        seeds = [b"biblioteca", bibliotecario.key().as_ref(), biblioteca.nombre.as_bytes()],
        bump = biblioteca.bump
    )]
    pub biblioteca: Account<'info, Biblioteca>,
    #[account(
        mut,
        has_one = biblioteca @ ErrorBiblioteca::CuentaNoRelacionada,
        seeds = [b"libro", biblioteca.key().as_ref(), libro.titulo.as_bytes()],
        bump = libro.bump
    )]
    pub libro: Account<'info, Libro>,
}

#[derive(Accounts)]
pub struct EliminarLibro<'info> {
    #[account(mut)]
    pub bibliotecario: Signer<'info>,
    #[account(
        mut,
        has_one = bibliotecario @ ErrorBiblioteca::NoAutorizado,
        seeds = [b"biblioteca", bibliotecario.key().as_ref(), biblioteca.nombre.as_bytes()],
        bump = biblioteca.bump
    )]
    pub biblioteca: Account<'info, Biblioteca>,
    #[account(
        mut,
        close = bibliotecario,
        has_one = biblioteca @ ErrorBiblioteca::CuentaNoRelacionada,
        seeds = [b"libro", biblioteca.key().as_ref(), libro.titulo.as_bytes()],
        bump = libro.bump
    )]
    pub libro: Account<'info, Libro>,
}

#[derive(Accounts)]
#[instruction(lector: String)]
pub struct PrestarLibro<'info> {
    #[account(mut)]
    pub bibliotecario: Signer<'info>,
    #[account(
        has_one = bibliotecario @ ErrorBiblioteca::NoAutorizado,
        seeds = [b"biblioteca", bibliotecario.key().as_ref(), biblioteca.nombre.as_bytes()],
        bump = biblioteca.bump
    )]
    pub biblioteca: Account<'info, Biblioteca>,
    #[account(
        mut,
        has_one = biblioteca @ ErrorBiblioteca::CuentaNoRelacionada,
        seeds = [b"libro", biblioteca.key().as_ref(), libro.titulo.as_bytes()],
        bump = libro.bump
    )]
    pub libro: Account<'info, Libro>,
    #[account(
        init,
        payer = bibliotecario,
        space = 8 + Prestamo::INIT_SPACE,
        seeds = [b"prestamo", libro.key().as_ref(), lector.as_bytes()],
        bump
    )]
    pub prestamo: Account<'info, Prestamo>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ModificarPrestamo<'info> {
    pub bibliotecario: Signer<'info>,
    #[account(
        has_one = bibliotecario @ ErrorBiblioteca::NoAutorizado,
        seeds = [b"biblioteca", bibliotecario.key().as_ref(), biblioteca.nombre.as_bytes()],
        bump = biblioteca.bump
    )]
    pub biblioteca: Account<'info, Biblioteca>,
    #[account(
        mut,
        has_one = biblioteca @ ErrorBiblioteca::CuentaNoRelacionada,
        seeds = [b"libro", biblioteca.key().as_ref(), libro.titulo.as_bytes()],
        bump = libro.bump
    )]
    pub libro: Account<'info, Libro>,
    #[account(
        mut,
        has_one = libro @ ErrorBiblioteca::CuentaNoRelacionada,
        seeds = [b"prestamo", libro.key().as_ref(), prestamo.lector.as_bytes()],
        bump = prestamo.bump
    )]
    pub prestamo: Account<'info, Prestamo>,
}

#[derive(Accounts)]
pub struct EliminarPrestamo<'info> {
    #[account(mut)]
    pub bibliotecario: Signer<'info>,
    #[account(
        has_one = bibliotecario @ ErrorBiblioteca::NoAutorizado,
        seeds = [b"biblioteca", bibliotecario.key().as_ref(), biblioteca.nombre.as_bytes()],
        bump = biblioteca.bump
    )]
    pub biblioteca: Account<'info, Biblioteca>,
    #[account(
        mut,
        has_one = biblioteca @ ErrorBiblioteca::CuentaNoRelacionada,
        seeds = [b"libro", biblioteca.key().as_ref(), libro.titulo.as_bytes()],
        bump = libro.bump
    )]
    pub libro: Account<'info, Libro>,
    #[account(
        mut,
        close = bibliotecario,
        has_one = libro @ ErrorBiblioteca::CuentaNoRelacionada,
        seeds = [b"prestamo", libro.key().as_ref(), prestamo.lector.as_bytes()],
        bump = prestamo.bump
    )]
    pub prestamo: Account<'info, Prestamo>,
}

// ================= ERRORES =================

#[error_code]
pub enum ErrorBiblioteca {
    #[msg("El texto no puede estar vacío")]
    TextoVacio,
    #[msg("El texto supera los 32 caracteres")]
    TextoMuyLargo,
    #[msg("Los ejemplares deben estar entre 1 y 20")]
    EjemplaresInvalidos,
    #[msg("No puede haber menos ejemplares que los que están prestados")]
    EjemplaresMenoresQuePrestados,
    #[msg("No hay ejemplares disponibles para prestar")]
    SinEjemplares,
    #[msg("Solo el bibliotecario puede hacer esta operación")]
    NoAutorizado,
    #[msg("La cuenta no pertenece a esta biblioteca o libro")]
    CuentaNoRelacionada,
    #[msg("No se puede eliminar una biblioteca que todavía tiene libros")]
    BibliotecaConLibros,
    #[msg("No se puede eliminar un libro con préstamos registrados")]
    LibroConPrestamos,
    #[msg("Solo se pueden eliminar préstamos ya devueltos")]
    PrestamoNoDevuelto,
    #[msg("Este préstamo ya fue devuelto")]
    PrestamoYaDevuelto,
    #[msg("Desbordamiento numérico")]
    Desbordamiento,
}
