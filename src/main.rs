mod error;
mod operand;
mod instruction;
mod machine;
mod parser;
mod interpreter;

use clap::Parser;
use num_bigint::BigInt;
use std::fs;
use std::io::{self, BufRead};
use crate::parser::Program;
use crate::interpreter::Interpreter;
use crate::error::Result;

#[derive(Parser)]
#[command(name = "ram-machine")]
#[command(about = "Interpreter maszyny RAM", long_about = None)]
struct Args {
    #[arg(short, long)]
    program: String,

    #[arg(short, long)]
    input: Option<String>,
}

fn main() {
    let args = Args::parse();

    match run(&args) {
        Ok(_) => {}
        Err(e) => {
            eprintln!("Błąd: {}", e);
            std::process::exit(1);
        }
    }
}

fn run(args: &Args) -> Result<()> {
    let program_source = fs::read_to_string(&args.program)
        .map_err(|e| crate::error::RamError::IoError(e))?;
    
    let program = Program::parse(&program_source)?;

    let input_tape = if let Some(input_file) = &args.input {
        let content = fs::read_to_string(input_file)
            .map_err(|e| crate::error::RamError::IoError(e))?;
        parse_input_tape(&content)?
    } else {
        let stdin = io::stdin();
        let mut input = String::new();
        for line in stdin.lock().lines() {
            let line = line.map_err(|e| crate::error::RamError::IoError(e))?;
            input.push_str(&line);
            input.push('\n');
        }
        parse_input_tape(&input)?
    };

    let mut interpreter = Interpreter::new(program, input_tape);
    interpreter.run()?;

    for value in interpreter.get_output() {
        println!("{}", value);
    }

    Ok(())
}

fn parse_input_tape(input: &str) -> Result<Vec<BigInt>> {
    let mut tape = Vec::new();
    for token in input.split_whitespace() {
        let value = token.parse::<i64>()
            .map(BigInt::from)
            .map_err(|_| crate::error::RamError::ParseError {
                line: 0,
                message: format!("Invalid input value: {}", token),
            })?;
        tape.push(value);
    }
    Ok(tape)
}
