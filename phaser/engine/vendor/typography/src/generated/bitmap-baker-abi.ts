/*
MIT License

Copyright (c) 2026 Poimandres

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
// Generated from Rust compiler layout facts. Do not edit.
export const bitmapBakerAbi = {
  "endianness": "little",
  "functions": {
    "allocate": {
      "export": "pmndrs_bitmap_baker_alloc",
      "parameters": [
        "byteLength"
      ],
      "result": "pointer"
    },
    "bake": {
      "export": "pmndrs_bitmap_baker_bake",
      "parameters": [
        "sourcePointer",
        "sourceByteLength",
        "requestPointer",
        "requestByteLength"
      ],
      "result": "responsePointer"
    },
    "deallocate": {
      "export": "pmndrs_bitmap_baker_dealloc",
      "parameters": [
        "pointer",
        "byteLength"
      ]
    },
    "responseByteLength": {
      "export": "pmndrs_bitmap_baker_result_len",
      "parameters": [],
      "result": "byteLength"
    }
  },
  "imports": {
    "progress": {
      "module": "env",
      "name": "gb_typography_bake_progress",
      "parameters": [
        "completed",
        "total"
      ]
    }
  },
  "memory": "memory",
  "name": "gb-typography-bitmap-baker",
  "pointerWidth": 32,
  "response": {
    "artifactByteLengthOffset": 12,
    "headerAlignment": 4,
    "headerByteLength": 16,
    "magic": "PMBM",
    "magicOffset": 0,
    "metadataByteLengthOffset": 8,
    "payloadOffset": 16,
    "statusOffset": 4,
    "successStatus": 0
  },
  "version": 0,
  "versions": {
    "bitmapFormat": 0,
    "generator": "0.0.0",
    "ktx2": "0.5.0",
    "readFonts": "0.42.1",
    "skrifa": "0.45.1",
    "zeno": "0.3.3"
  }
} as const

export type BitmapBakerAbi = typeof bitmapBakerAbi
