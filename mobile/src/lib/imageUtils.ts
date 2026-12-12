import * as ImageManipulator from 'expo-image-manipulator';

/**
 * Resizes and compresses a picked or captured image URI to a compact JPEG base64 payload
 * so AI vision requests and Cloudinary uploads remain fast on mobile networks.
 */
export async function compressMobileImage(
  uri: string,
  maxDimension = 1280
): Promise<{ uri: string; base64: string; dataUrl: string }> {
  const result = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: maxDimension } }],
    {
      compress: 0.8,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    }
  );

  const base64 = result.base64 || '';
  return {
    uri: result.uri,
    base64,
    dataUrl: `data:image/jpeg;base64,${base64}`,
  };
}
