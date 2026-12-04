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
export const mtsdfBakerAbi = {
  "artifactBaker": {
    "functions": {
      "bake": {
        "export": "gb_typography_mtsdf_bake",
        "parameters": [
          "sourcePointer",
          "sourceByteLength",
          "requestPointer",
          "requestByteLength"
        ],
        "result": "responsePointer"
      },
      "releaseSegmentedResponse": {
        "export": "gb_typography_mtsdf_segmented_release",
        "parameters": []
      },
      "responseByteLength": {
        "export": "gb_typography_mtsdf_bake_result_len",
        "parameters": [],
        "result": "byteLength"
      },
      "segmentedArtifactByteLength": {
        "export": "gb_typography_mtsdf_segmented_artifact_len",
        "parameters": [
          "artifactIndex"
        ],
        "result": "byteLength"
      },
      "segmentedArtifactCount": {
        "export": "gb_typography_mtsdf_segmented_artifact_count",
        "parameters": [],
        "result": "count"
      },
      "segmentedChunkByteLength": {
        "export": "gb_typography_mtsdf_segmented_chunk_len",
        "parameters": [
          "artifactIndex",
          "byteOffset"
        ],
        "result": "byteLength"
      },
      "segmentedChunkPointer": {
        "export": "gb_typography_mtsdf_segmented_chunk_ptr",
        "parameters": [
          "artifactIndex",
          "byteOffset"
        ],
        "result": "pointer"
      },
      "segmentedMetadataByteLength": {
        "export": "gb_typography_mtsdf_segmented_metadata_len",
        "parameters": [],
        "result": "byteLength"
      },
      "segmentedMetadataPointer": {
        "export": "gb_typography_mtsdf_segmented_metadata_ptr",
        "parameters": [],
        "result": "pointer"
      },
      "segmentedStatus": {
        "export": "gb_typography_mtsdf_segmented_status",
        "parameters": [],
        "result": "status"
      }
    },
    "response": {
      "artifactByteLengthOffset": 12,
      "headerAlignment": 4,
      "headerByteLength": 16,
      "magic": "PMMS",
      "magicOffset": 0,
      "metadataByteLengthOffset": 8,
      "payloadOffset": 16,
      "segmented": {
        "chunkByteLength": 8388608,
        "unavailableStatus": 4294967295
      },
      "statusOffset": 4,
      "successStatus": 0
    },
    "versions": {
      "generator": "0.0.0",
      "ktx2": "0.5.0",
      "msdfFormat": 0,
      "readFonts": "0.42.1",
      "skrifa": "0.45.1"
    }
  },
  "commands": {
    "close": 4,
    "cubic": 3,
    "line": 1,
    "move": 0,
    "quadratic": 2
  },
  "endianness": "little",
  "functions": {
    "allocate": "gb_typography_mtsdf_alloc",
    "deallocate": "gb_typography_mtsdf_dealloc",
    "generate": "gb_typography_mtsdf_generate",
    "resultLength": "gb_typography_mtsdf_result_len",
    "resultPointer": "gb_typography_mtsdf_result_ptr"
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
  "layouts": {
    "command": {
      "alignment": 4,
      "opcode": 0,
      "size": 28,
      "x0": 4,
      "x1": 12,
      "x2": 20,
      "y0": 8,
      "y1": 16,
      "y2": 24
    },
    "request": {
      "alignment": 4,
      "byteLength": 0,
      "commandCount": 8,
      "commandsOffset": 4,
      "innerHeight": 36,
      "innerWidth": 32,
      "maxX": 24,
      "maxY": 28,
      "minX": 16,
      "minY": 20,
      "paddingX": 40,
      "paddingY": 44,
      "size": 48,
      "unitsPerEm": 12
    }
  },
  "memory": "memory",
  "name": "gb-typography-mtsdf-baker",
  "output": {
    "format": "rgba8",
    "order": "row-major-top-down",
    "ownership": "borrowed-until-next-generate"
  },
  "pointerWidth": 32,
  "status": {
    "generationFailed": 3,
    "invalidOutline": 2,
    "invalidRequest": 1,
    "ok": 0
  },
  "version": 1
} as const

export type MtsdfBakerAbi = typeof mtsdfBakerAbi
