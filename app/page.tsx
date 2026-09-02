'use client';

import { useState, useCallback } from 'react';
import { FileDropZone } from '@/components/FileDropZone';
import { PlayerShell } from '@/components/PlayerShell';

export default function Home() {
  const [fileData, setFileData] = useState<{ url: string; name: string } | null>(null);

  const handleFile = useCallback((url: string, name: string) => {
    // Revoke previous blob URL to free memory
    if (fileData?.url?.startsWith('blob:')) {
      URL.revokeObjectURL(fileData.url);
    }
    setFileData({ url, name });
  }, [fileData]);

  const handleChangeFile = useCallback(() => {
    setFileData(null);
  }, []);

  if (!fileData) {
    return <FileDropZone onFile={handleFile} />;
  }

  return (
    <PlayerShell
      fileUrl={fileData.url}
      filename={fileData.name}
      onChangeFile={handleChangeFile}
    />
  );
}
