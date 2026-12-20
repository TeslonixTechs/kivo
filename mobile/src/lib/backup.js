import { Platform } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import JSZip from "jszip";
import { Buffer } from "buffer";

global.Buffer = global.Buffer || Buffer;

export const createBackup = async (profile, kits, activities) => {
  const zip = new JSZip();
  const manifestKits = await Promise.all(kits.map(async (kit) => {
    const materials = await Promise.all((kit.materials || []).map(async (material) => {
      const { uri, ...metadata } = material;
      if (uri) {
        const path = `materials/${encodeURIComponent(kit.id)}/${encodeURIComponent(material.id || material.name)}`;
        const base64 = await new File(uri).base64();
        zip.file(path, base64, { base64: true });
        return { ...metadata, backupPath: path };
      }
      return metadata;
    }));
    return { ...kit, materials };
  }));
  zip.file("manifest.json", JSON.stringify({
    format: "kivo-backup",
    version: 1,
    exportedAt: new Date().toISOString(),
    profile,
    kits: manifestKits,
    activities,
  }));
  return zip.generateAsync({ type: "base64", compression: "DEFLATE" });
};

export const pickBackup = async () => {
  const result = await DocumentPicker.getDocumentAsync({
    type: "application/zip",
    copyToCacheDirectory: Platform.OS !== "android",
  });
  if (result.canceled) return null;
  return result.assets[0];
};

export const readBackup = async (asset) => {
  const base64 = await new File(asset.uri).base64();
  const zip = await JSZip.loadAsync(base64, { base64: true });
  const manifestFile = zip.file("manifest.json");
  if (!manifestFile) throw new Error("This ZIP does not contain a Kivo backup manifest.");
  const manifest = JSON.parse(await manifestFile.async("text"));
  if (!manifest || manifest.format !== "kivo-backup" || manifest.version !== 1 ||
    !Array.isArray(manifest.kits)) {
    throw new Error("This backup format or version is not supported.");
  }
  const kits = await Promise.all(manifest.kits.map(async (kit) => {
    if (!kit || typeof kit.id !== "string" || typeof kit.title !== "string" ||
      !Array.isArray(kit.materials)) {
      throw new Error("A study kit in this backup is invalid.");
    }
    const materials = await Promise.all(kit.materials.map(async (material) => {
      if (!material.backupPath) return material;
      const file = zip.file(material.backupPath);
      if (!file) throw new Error(`A material file is missing from "${kit.title}".`);
      const bytes = await file.async("base64");
      const safeName = material.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const destination = new File(
        Paths.document,
        `kivo-${material.id || Date.now()}-${safeName}`,
      );
      destination.create({ overwrite: true });
      await destination.write(bytes, { encoding: "base64" });
      const { backupPath, ...metadata } = material;
      return { ...metadata, uri: destination.uri };
    }));
    return { ...kit, materials };
  }));
  return {
    profile: manifest.profile || null,
    kits,
    activities: Array.isArray(manifest.activities) ? manifest.activities : [],
  };
};
