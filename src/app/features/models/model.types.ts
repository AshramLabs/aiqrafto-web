export type UploadStatus = 'PENDING' | 'READY' | 'FAILED' | 'DELETED';
export type ModelMediaType = 'model/stl' | 'model/obj' | 'model/3mf' | 'model/step';

export interface UploadedFile {
  id: string;
  purpose: 'PHOTO_REFERENCE' | 'DESIGN_REFERENCE' | 'MODEL_SOURCE';
  originalFilename: string;
  mediaType: string;
  sizeBytes: number;
  sha256: string;
  status: UploadStatus;
  createdAt: string;
  uploadedAt: string | null;
  deletedAt: string | null;
}

export interface FilePage {
  items: UploadedFile[];
  total: number;
  page: number;
  pageSize: number;
}

export interface UploadResponse extends UploadedFile {
  uploadUrl: string;
}

export interface GeometryReport {
  schemaVersion: 1;
  status: 'VALID' | 'INVALID' | 'NOT_EVALUATED';
  units: 'UNKNOWN';
  warnings: string[];
  errors: Array<{ code: string; message: string }>;
  metadata: {
    boundingBox: {
      min: { x: number; y: number; z: number };
      max: { x: number; y: number; z: number };
      dimensions: { x: number; y: number; z: number };
    } | null;
    vertexCount: number;
    faceCount: number;
    triangleCount: number;
    componentCount: number;
    watertight: boolean | null;
    nonManifoldEdgeCount: number | null;
    volume: number | null;
    surfaceArea: number | null;
  };
  previewAvailable: boolean;
}

export interface GeometryJob {
  fileId: string;
  status: 'QUEUED' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED';
  report: GeometryReport | null;
  attempts: number;
  createdAt: string;
  updatedAt: string;
  processedAt: string | null;
  previewAvailable: boolean;
}
