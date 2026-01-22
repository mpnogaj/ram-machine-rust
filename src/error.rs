use thiserror::Error;

#[derive(Error, Debug)]
pub enum RamError {
    #[error("Parse error at line {line}: {message}")]
    ParseError { line: usize, message: String },

    #[error("IO error: {0}")]
    IoError(#[from] std::io::Error),

    #[error("Label not found: {0}")]
    LabelNotFound(String),

    #[error("Division by zero")]
    DivisionByZero,

    #[error("Empty input tape")]
    EmptyInputTape,

    #[error("Invalid memory address: {0}")]
    InvalidMemoryAddress(i64),
}

pub type Result<T> = std::result::Result<T, RamError>;
