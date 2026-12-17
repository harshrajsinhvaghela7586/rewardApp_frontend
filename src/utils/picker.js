import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Alert } from 'react-native';

const MAX_BYTES = 5 * 1024 * 1024; // backend limit: 5 MB per file

function tooBig(size) {
  if (size && size > MAX_BYTES) {
    Alert.alert('File too large', 'Please choose a file smaller than 5 MB.');
    return true;
  }
  return false;
}

// Photo from the gallery. No forced crop, so the whole document stays visible.
export async function pickImage() {
  // No storage permission is requested: the system photo picker gives access only to the photo the user chooses
  // (this is what Google Play requires for apps that only upload a few documents).
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.82,
    allowsEditing: false,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (tooBig(asset.fileSize)) return null;
  return { uri: asset.uri, name: asset.fileName || `document_${Date.now()}.jpg`, type: asset.mimeType || 'image/jpeg' };
}

// PDF or image from the phone's files (used for the previous insurance document)
export async function pickDocument() {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (tooBig(asset.size)) return null;
  return { uri: asset.uri, name: asset.name || `document_${Date.now()}`, type: asset.mimeType || 'application/octet-stream' };
}

export function validEmail(v){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)}
export function validName(v){return /^[A-Za-z .'-]{2,60}$/.test(v)}
