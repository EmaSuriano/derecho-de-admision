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
export type {
  BakeProgress,
  BakeProgressListener,
  BakeProgressPhase,
  BakeArtifact,
  RasterBakeArtifact,
  RasterBakeDescriptorOf,
  RasterBakeFontContext,
  RasterBakeOptionsOf,
  RasterBakePlan,
  RasterBakeRequest,
  RasterBakerModule,
  RasterPackaging,
  RasterPagePayloadReport,
  RasterPayloadReport,
  BakeWarning,
  FontPayloadReport,
  SerializedBakeError,
} from './bake.js';
export { typography, type Typography } from './typography.js';
export { TypographyError, type TypographyErrorCode } from './typography-error.js';
export {
  TypographyEngineStatusError,
  glyphEngineStatusErrorDetails,
  type TypographyEngineFault,
  type TypographyEngineStatusCode,
  type TypographyEngineStatusDetails,
} from './engine-error.js';
export type {
  TypographyBindingSet,
  BorrowedCommandSequence,
  BatchIdentity,
  BufferPatch,
  BufferUpdate,
  ClipIdentity,
  CommandBufferView,
  Codec,
  DisplayList,
  DisplayListBatch,
  DisplayListChanges,
  DisplayListChild,
  DisplayListInstanceSpan,
  DisplayListPhase,
  DisplayListRootInstance,
  DisplayListTransform,
  EncodeContext,
  TypographyBatchBindingInput,
  TypographyBufferDeclaration,
  TypographyBufferBindingInput,
  TypographyCommandCapacity,
  TypographyConfig,
  TypographyConfigBindings,
  TypographyConfigFor,
  TypographyConfigHandle,
  TypographyCommandLimits,
  TypographyCopy,
  TypographyCopyDestination,
  TypographyCopyRequest,
  TypographyDrawBindingInput,
  TypographyFontConfig,
  TypographyFormattedText,
  TypographyHandle,
  TypographyHandleFonts,
  TypographyInstanceKind,
  TypographyInstanceSpanBindingInput,
  TypographyNamedRoot,
  PreparedRendererCommit,
  TypographyRenderer,
  TypographyRoot,
  TypographyRootCreateOptions,
  TypographyRootInstanceBindingInput,
  TypographyRootRecipe,
  TypographyRootRecipeContext,
  TypographyRootServices,
  TypographyShapeOptions,
  TypographySchema,
  TypographyTextSpan,
  TypographyTextController,
  TypographyTextState,
  InstanceIdentity,
  InstanceSpanIdentity,
  ResourceLease,
  ResourceUpdate,
  RendererContext,
  ResolveContext,
  Retirement,
  SelectedGlyphConfig,
  SemanticIdentity,
  TransformUpdate,
} from './config/typography.js';
export type {
  CodecBuffer,
  CodecBufferId,
  CodecCapability,
  CodecCapabilitySet,
  CodecDescriptor,
  CodecInput,
  CodecInputScope,
  CodecOperation,
  CodecProgram,
  CodecScalarType,
  CodecTransformMode,
  CodecProgramId,
  CodecIdFactory,
  CodecResourceId,
  CodecTechniqueId,
} from './config/codec.js';
export type {
  CodecBufferDeclaration,
  CodecBufferDeclarations,
  CodecScalarKind,
  TechniqueBindingDeclaration,
  TechniqueBufferResourceDeclaration,
  TechniqueCustomGeometryKind,
  TechniqueGeometryCoordinates,
  TechniqueGeometryDeclaration,
  TechniqueGeometryKind,
  TechniqueGeometryResourceDeclaration,
  TechniqueRenderDeclaration,
  TechniqueResourceDeclaration,
  TechniqueResourceDeclarations,
  TechniqueResourceGroupDeclaration,
  TechniqueResourceGroupMembers,
  TechniqueSchema,
  TechniqueSchemaDeclaration,
  TechniqueSuppliedGeometryKind,
  TechniqueTextureArrayResourceDeclaration,
  TechniqueTextureResourceDeclaration,
} from './config/schema.js';
export type {
  CompiledCodecProgramBody,
  CodecColorChannels,
  CodecF32Expressions,
  CodecF32Value,
  CodecProgramBuilder,
  CodecProgramOptions,
  CodecProgramSemantics,
  CodecProgramSystemBuffers,
  CodecU32Expressions,
  CodecU32Value,
  TechniqueCodecProgramBuilder,
  TechniqueCodecStores,
} from './config/codec-program.js';
export type {
  PortableAccessor,
  PortableBufferPayload,
  PortableBufferView,
  PortableComponentType,
  PortableCustomVertexSemantic,
  PortableDrawRange,
  PortableGeometryIndices,
  PortableGeometryPayload,
  PortableLeafResource,
  PortableResource,
  PortableResourceGroupPayload,
  PortableResourceKind,
  PortableTextureArrayPayload,
  PortableTextureFormat,
  PortableTexturePayload,
  PortableTopology,
  PortableVertexAttribute,
  PortableVertexInput,
  PortableVertexSemantic,
} from './config/resources.js';
export type {
  CompiledRasterFont,
  CompiledRasterFontResource,
  CompiledRasterFontView,
  RasterFontBinding,
  RasterCodec,
  RasterCodecFontCompiler,
  RasterCodecFont,
  RasterCodecBodyFactory,
  RasterCodecProgramOptions,
  RasterCodecSystem,
} from './config/raster.js';
export type {
  FontFace,
  FontFaceConfig,
  FontFaceDeclaredFormat,
  FontFaceFormat,
  FontFaceFormatDeclaration,
  FontFaceSelection,
  FontFaceSource,
  FontFaceRasterOf,
} from './font-face.js';
export type {
  FontFaceTransfer,
  SerializedFontFace,
  SerializedFontFaceRaster,
  SerializedFontFaceResource,
  SerializedFontFaceResourceIdentity,
} from './font-face-transfer.js';

export type { Font, FontMetrics, RasterDecodeFont } from './font.js';

export type { FontSlot, LocalGlyphId, RasterKey, Fingerprint } from './identity.js';
// A technique stamps this in its own extension so a core font and its raster agree through one
// comparison; a third-party technique needs it for the same reason a first-party one does.
export { compatibilityFingerprint } from './internal/raster-identity.js';
export { fingerprint } from './identity.js';

export { glyphFlags } from './layout.js';
export type {
  BaselineMetrics,
  BorrowedGlyph,
  BorrowedGlyphLayout,
  LayoutBox,
  ParagraphIntrinsicWidths,
  TypographyLayout,
  TypographyLayoutInspection,
  ParagraphLayoutSummary,
  ParagraphLineMetrics,
  ParagraphMeasurement,
} from './layout.js';

export type { TypographyCaret, TypographyKey } from './typography-placement.js';

// Font operations can throw this application-visible error; loader construction remains package-private.
export { TypographyFontError } from './loader.js';

export type { FontSelection, FontStack } from './loaded-font.js';
export { createFontStack } from './loaded-font.js';

export type {
  AxisConstraint,
  ColorInput,
  TypographyBufferCapacity,
  LinearRgbaInput,
  ParagraphBaseProperties,
  ParagraphContentProperties,
  ParagraphProperties,
  PropertyList,
  TextFlow,
  TextFlowBounds,
  TextFlowExclusion,
  TextFlowPoint,
  TextFlowRegion,
  TextFlowShape,
  TextDecorationStyle,
} from './text-properties.js';
export { Constraints, ParagraphLayout, TextStyle } from './text-properties.js';

export type {
  FormattedText,
  ParagraphSpan,
  SpanFormat,
  SpanStyle,
  SpanTag,
  TextInput,
  TextLiteral,
  TextSpanFragment,
  UnboundSpanTag,
} from './formatted-text.js';
export { span, txt } from './formatted-text.js';
export type {
  JsonValue,
  RasterKind,
  RasterKindOf,
  RasterReference,
  RasterDecodeArtifact,
  RasterResourceSource,
  RasterOptionsArgument,
  RasterSource,
  StaticNumberTuple,
  RuntimeRasterBakeRequest,
  RuntimeRasterBakerLoader,
  RuntimeRasterBakerModule,
} from './raster.js';

export type {
  RasterDataOf,
  RasterResourceId,
  RasterFormat,
  RasterFormatDescriptorOf,
  RasterFormatId,
  RasterOptionsOf,
  RasterFormatInput,
  RasterFormatMetadata,
  RasterFormatRequest,
  RasterFormatRequestMetadata,
  RasterFormatTypesOf,
  RasterTextEffect,
} from './config/raster-format.js';

export type { RasterCoverage, RasterUnicodeRange } from './raster-coverage.js';

export type { FontFeature } from './font-feature.js';

export {
  bitmap,
  type BitmapData,
  type BitmapDescriptor,
  type BitmapFormatOptions,
  type BitmapOptions,
  type BitmapPageData,
  type BitmapStrikeData,
} from './raster/bitmap.js';
export {
  msdf,
  type MsdfBinding,
  type MsdfConfiguration,
  type MsdfData,
  type MsdfDescriptor,
  type MsdfOptions,
  type MsdfPageData,
} from './raster/msdf.js';
export { slug, type SlugData, type SlugDescriptor, type SlugOptions, type SlugPageData } from './raster/slug.js';
