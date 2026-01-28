# Interpreter maszyny RAM

Implementacja interpretera i parsera dla maszyny RAM (Random Access Machine) w języku Rust.

## Budowanie

### Aplikacja CLI

```bash
cargo build --release
```

### WebAssembly

```bash
# Zainstaluj wasm-pack jeśli jeszcze nie masz
curl https://rustwasm.github.io/wasm-pack/installer/init.sh -sSf | sh

# Zbuduj moduł WASM
wasm-pack build --target web

# Uruchom lokalny serwer (np. używając Python)
python3 -m http.server 8000
# lub
python -m http.server 8000

# Otwórz w przeglądarce: http://localhost:8000
```

## Użycie

### CLI

```bash
# Uruchom program z taśmą wejściową ze stdin
echo -e "5 3" | cargo run --release -- -p examples/add.ram

# Lub z plikiem wejściowym
cargo run --release -- -p examples/add.ram -i input.txt
```

### WebAssembly

Otwórz `index.html` w przeglądarce po zbudowaniu modułu WASM. Interfejs zawiera:
- Pole do wpisywania programu RAM
- Pole do wpisywania taśmy wejściowej (liczby oddzielone białymi znakami)
- Przycisk do uruchomienia programu
- Pole wyświetlające wyniki

### Format pliku wejściowego

Plik wejściowy zawiera liczby całkowite oddzielone białymi znakami (spacje, tabulatory, nowe linie):
```
5 3
```

lub
```
5
3
```

### Format programu RAM

Program składa się z linii zawierających instrukcje:

- Instrukcje: `LOAD`, `STORE`, `ADD`, `SUB`, `MULT`, `DIV`, `READ`, `WRITE`, `JUMP`, `JGTZ`, `JZERO`, `HALT`
- Adresowanie:
  - `=x` - bezpośrednia wartość
  - `x` - adresowanie bezpośrednie
  - `^x` - adresowanie pośrednie
- Etykiety: `label:` przed instrukcją
- Komentarze: linie zaczynające się od `#`

Przykład:
```ram
READ 1
LOAD =1
STORE 2
petla: LOAD 1
SUB 2
JZERO koniec
JUMP petla
koniec: WRITE 2
HALT
```

## Przykłady

W katalogu `examples/` znajdują się przykładowe programy:
- `add.ram` - dodawanie dwóch liczb
- `factorial.ram` - obliczanie silni

## Struktura projektu

- `src/error.rs` - obsługa błędów
- `src/operand.rs` - definicje operandów
- `src/instruction.rs` - definicje instrukcji
- `src/machine.rs` - stan maszyny RAM
- `src/parser.rs` - parser kodu RAM
- `src/interpreter.rs` - interpreter maszyny RAM
- `src/main.rs` - CLI interface
- `src/lib.rs` - WebAssembly interface
- `index.html` - interfejs webowy