use num_bigint::BigInt;
use crate::error::{RamError, Result};

#[derive(Debug, Clone, PartialEq)]
pub enum Operand {
    Immediate(BigInt),
    Direct(usize),
    Indirect(usize),
}

impl Operand {
    pub fn parse(s: &str) -> Result<Self> {
        let s = s.trim();
        
        if s.starts_with('=') {
            let value = s[1..].parse::<i64>()
                .map_err(|_| RamError::ParseError {
                    line: 0,
                    message: format!("Invalid immediate value: {}", s),
                })?;
            Ok(Operand::Immediate(BigInt::from(value)))
        } else if s.starts_with('^') {
            let addr = s[1..].parse::<usize>()
                .map_err(|_| RamError::ParseError {
                    line: 0,
                    message: format!("Invalid indirect address: {}", s),
                })?;
            Ok(Operand::Indirect(addr))
        } else {
            let addr = s.parse::<usize>()
                .map_err(|_| RamError::ParseError {
                    line: 0,
                    message: format!("Invalid direct address: {}", s),
                })?;
            Ok(Operand::Direct(addr))
        }
    }
}
