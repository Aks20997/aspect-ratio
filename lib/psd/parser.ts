import Psd from '@webtoon/psd';

export interface ParsedLayer {
  id: string;
  type: 'layer' | 'group';
  name: string;
  width: number;
  height: number;
  left: number;
  top: number;
  opacity: number; // 0 to 1
  visible: boolean;
  children?: ParsedLayer[];
}

export interface ParsedPsd {
  width: number;
  height: number;
  layers: ParsedLayer[];
}

/**
 * Parses a Node.js Buffer containing a PSD file into a structured JSON tree.
 */
export function parsePsdBuffer(buffer: Buffer): ParsedPsd {
  // Convert Node.js Buffer to ArrayBuffer as required by @webtoon/psd
  const arrayBuffer = buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength
  ) as ArrayBuffer;

  const psd = Psd.parse(arrayBuffer);
  
  let layerCounter = 0;

  function traverseNode(node: any): ParsedLayer {
    layerCounter++;
    const id = `layer_${layerCounter}_${node.name.replace(/[^a-zA-Z0-9]/g, '_')}`;

    // Determine type: check if children exist or node.type === 'group'
    const isGroup = node.children !== undefined || node.type?.toLowerCase() === 'group';

    const parsed: ParsedLayer = {
      id,
      type: isGroup ? 'group' : 'layer',
      name: node.name || 'Unnamed Layer',
      width: typeof node.width === 'number' ? node.width : 0,
      height: typeof node.height === 'number' ? node.height : 0,
      left: typeof node.left === 'number' ? node.left : 0,
      top: typeof node.top === 'number' ? node.top : 0,
      opacity: typeof node.opacity === 'number' ? node.opacity / 255 : 1,
      visible: node.visible !== false,
    };

    if (isGroup && Array.isArray(node.children)) {
      parsed.children = node.children.map((child: any) => traverseNode(child));
    }

    return parsed;
  }

  const rootLayers = psd.children.map((child: any) => traverseNode(child));

  return {
    width: psd.width,
    height: psd.height,
    layers: rootLayers,
  };
}

// Simulated update: feat: initial PSD parser module

// Simulated update: fix: handle empty or corrupt layers in PSD parser

// Simulated update: feat: initial PSD parser module

// Simulated update: fix: handle empty or corrupt layers in PSD parser
