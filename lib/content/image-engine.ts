import fs from 'fs';
import path from 'path';
import { MEDIA_REGISTRY } from '../../content/media/media.registry';
import { MediaAsset } from '../types/v2';

/**
 * M06. IMAGE ENGINE
 * Resolves verified media assets by imageId, enforces public approval,
 * and checks physical file existence under public/.
 */

export function getMediaAssetById(
  imageId: string | null | undefined,
  registry: readonly MediaAsset[] = MEDIA_REGISTRY
): MediaAsset | null {
  if (!imageId) return null;
  return registry.find((m) => m.imageId === imageId) ?? null;
}

export function getApprovedMediaAsset(
  imageId: string | null | undefined,
  registry: readonly MediaAsset[] = MEDIA_REGISTRY
): MediaAsset | null {
  const asset = getMediaAssetById(imageId, registry);
  if (!asset || !asset.approvedForPublic) {
    return null;
  }
  return asset;
}

export function mediaFileExistsOnDisk(
  asset: MediaAsset,
  publicDir: string = path.join(process.cwd(), 'public')
): boolean {
  const rel = asset.filePath.replace(/^\/+/, '');
  return fs.existsSync(path.join(publicDir, rel));
}
