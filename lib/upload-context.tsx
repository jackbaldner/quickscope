'use client'

import { createContext, useContext, useState, useEffect, ReactNode } from 'react'

interface UploadContextValue {
  isUploading: boolean
  uploadFile: string | null
  setUploading: (uploading: boolean, file?: string) => void
}

const UploadContext = createContext<UploadContextValue>({
  isUploading: false,
  uploadFile: null,
  setUploading: () => {},
})

export function UploadProvider({ children }: { children: ReactNode }) {
  const [isUploading, setIsUploading] = useState(false)
  const [uploadFile, setUploadFile] = useState<string | null>(null)

  // Warn if user tries to close/refresh tab during upload
  useEffect(() => {
    if (!isUploading) return
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = 'File upload in progress — leave anyway?'
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [isUploading])

  function setUploading(uploading: boolean, file?: string) {
    setIsUploading(uploading)
    setUploadFile(uploading ? (file ?? null) : null)
  }

  return (
    <UploadContext.Provider value={{ isUploading, uploadFile, setUploading }}>
      {children}
    </UploadContext.Provider>
  )
}

export function useUpload() {
  return useContext(UploadContext)
}
