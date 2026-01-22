#!/bin/bash

set -e

echo "Building RAM Machine for WebAssembly..."

if ! command -v wasm-pack &> /dev/null; then
    echo "wasm-pack not found. Installing..."
    curl https://rustwasm.github.io/wasm-pack/installer/init.sh -sSf | sh
fi

wasm-pack build --target web

echo "Build complete! Files are in ./pkg/"
echo "To test, run: python3 -m http.server 8000"
echo "Then open: http://localhost:8000"
