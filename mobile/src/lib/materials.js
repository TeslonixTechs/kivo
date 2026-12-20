import { Platform } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { File, Paths, UploadType } from "expo-file-system";
import { apiUrl } from "./api";

const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const TEXT_FILE_RE = /\.(txt|md|csv|tsv|json|xml|html?|ya?ml|log|tex|srt|vtt)$/i;
const RTF_FILE_RE = /\.rtf$/i;
const IMAGE_FILE_RE = /\.(png|jpe?g|gif|webp|bmp)$/i;

const isTextMaterial = (material) =>
  TEXT_FILE_RE.test(material.name || "") || /^text\//i.test(material.type || "");

const isImageMaterial = (material) =>
  IMAGE_FILE_RE.test(material.name || "") || /^image\//i.test(material.type || "");

const parseJson = (text) => {
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return {};
  }
};

export const pickMaterials = async () => {
  const result = await DocumentPicker.getDocumentAsync({
    type: "*/*",
    copyToCacheDirectory: Platform.OS !== "android",
    multiple: true,
  });
  if (result.canceled) return [];
  return Promise.all(result.assets.map(async (asset) => {
    const id = makeId();
    const displayName = asset.name || "Uploaded material";
    const safeName = displayName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const destination = new File(Paths.document, `kivo-${id}-${safeName}`);
    await new File(asset.uri).copy(destination);
    return {
      id,
      name: displayName,
      size: asset.size || 0,
      type: asset.mimeType || "application/octet-stream",
      uri: destination.uri,
      role: "lecture",
      createdAt: new Date().toISOString(),
    };
  }));
};

const directText = async (material) => {
  const source = {
    id: material.id,
    name: material.name,
    role: material.role || "lecture",
    segments: [],
    limitations: [],
  };
  if (RTF_FILE_RE.test(material.name || "") || /^text\/rtf$/i.test(material.type || "") ||
    /^application\/rtf$/i.test(material.type || "")) {
    const rtf = await new File(material.uri).text();
    source.segments.push({
      sourceId: `${material.id}-document`,
      location: "Document",
      text: rtf
        .replace(/\\'[0-9a-f]{2}/gi, " ")
        .replace(/\\par[d]?/gi, "\n")
        .replace(/\\tab/gi, " ")
        .replace(/\\[a-z]+-?\d* ?/gi, "")
        .replace(/[{}]/g, "")
        .replace(/\s+/g, " ")
        .trim(),
    });
    source.limitations.push("RTF formatting and layout are not retained.");
  } else if (isTextMaterial(material)) {
    source.segments.push({
      sourceId: `${material.id}-document`,
      location: "Document",
      text: await new File(material.uri).text(),
    });
  } else if (isImageMaterial(material)) {
    source.limitations.push(
      "Image and diagram content was not analyzed; add a text description or an accessible text source.",
    );
  } else {
    source.limitations.push("This file type is not supported for text extraction.");
  }
  return source;
};

const isRtfMaterial = (material) =>
  RTF_FILE_RE.test(material.name || "") ||
  /^(text|application)\/rtf$/i.test(material.type || "");

export const extractMaterial = async (material) => {
  if (isRtfMaterial(material) || isTextMaterial(material) || isImageMaterial(material)) {
    return directText(material);
  }

  const endpoint = apiUrl("/api/extract");
  const mimeType = material.type || "application/octet-stream";
  const fileName = material.name || "Uploaded material";

  if (Platform.OS === "web") {
    const blob = await (await fetch(material.uri)).blob();
    const form = new FormData();
    form.append("file", blob, fileName);
    form.append("sourceId", String(material.id));
    form.append("role", String(material.role || "lecture"));
    form.append("name", fileName);
    const response = await fetch(endpoint, { method: "POST", body: form });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || "Material extraction failed.");
    return payload.source;
  }

  const result = await new File(material.uri).upload(endpoint, {
    httpMethod: "POST",
    uploadType: UploadType.MULTIPART,
    fieldName: "file",
    mimeType,
    sessionType: "foreground",
    parameters: {
      sourceId: String(material.id),
      role: String(material.role || "lecture"),
      name: fileName,
    },
  });
  const payload = parseJson(result.body);
  if (result.status < 200 || result.status >= 300) {
    throw new Error(payload.error || "Material extraction failed.");
  }
  return payload.source;
};
