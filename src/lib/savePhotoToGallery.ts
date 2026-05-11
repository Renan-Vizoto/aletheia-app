import * as MediaLibrary from 'expo-media-library';

export type SavePhotoToGalleryResult = 'saved' | 'denied' | 'failed';

/**
 * Pede permissão só para adicionar fotos à galeria e grava a imagem no rolo do usuário.
 */
export async function savePhotoToGallery(localUri: string): Promise<SavePhotoToGalleryResult> {
  if (!localUri) return 'failed';
  try {
    const perm = await MediaLibrary.requestPermissionsAsync(true);
    if (!perm.granted) return 'denied';
    await MediaLibrary.saveToLibraryAsync(localUri);
    return 'saved';
  } catch {
    return 'failed';
  }
}
