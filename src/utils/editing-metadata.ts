// Enumerable plain data survives JSX spreads and Server Component serialization.
export const metadataKey = '__payloadVisualEditor'

export type EditingMetadata = {
  paths: Record<string, string>
  version: 1
}

export function readMetadata(source: object): EditingMetadata | undefined {
  if (!source || !Object.hasOwn(source, metadataKey)) {
    return
  }
  const metadata = (source as Record<string, unknown>)[metadataKey]
  if (
    metadata &&
    typeof metadata === 'object' &&
    'version' in metadata &&
    metadata.version === 1 &&
    'paths' in metadata &&
    metadata.paths &&
    typeof metadata.paths === 'object' &&
    !Array.isArray(metadata.paths)
  ) {
    return metadata as EditingMetadata
  }
}
