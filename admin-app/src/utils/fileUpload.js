/**
 * File Upload Utility
 * Handles file uploads with progress tracking
 */

/**
 * Upload file with progress tracking
 */
export async function uploadFileWithProgress(
  file,
  url,
  options = {}
) {
  const {
    onProgress,
    onSuccess,
    onError,
    headers = {},
    fieldName = 'file',
  } = options;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    
    formData.append(fieldName, file);

    // Track upload progress
    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable && onProgress) {
        const percentComplete = (e.loaded / e.total) * 100;
        onProgress(percentComplete);
      }
    });

    // Handle completion
    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const response = JSON.parse(xhr.responseText);
          if (onSuccess) {
            onSuccess(response);
          }
          resolve(response);
        } catch (_parseErr) {
          const formatError = new Error('Invalid response format');
          if (onError) {
            onError(formatError);
          }
          reject(formatError);
        }
      } else {
        try {
          const error = JSON.parse(xhr.responseText);
          const errorObj = new Error(error.error?.message || 'Upload failed');
          if (onError) {
            onError(errorObj);
          }
          reject(errorObj);
        } catch {
          const errorObj = new Error(`Upload failed with status ${xhr.status}`);
          if (onError) {
            onError(errorObj);
          }
          reject(errorObj);
        }
      }
    });

    // Handle errors
    xhr.addEventListener('error', () => {
      const error = new Error('Network error during upload');
      if (onError) {
        onError(error);
      }
      reject(error);
    });

    // Handle abort
    xhr.addEventListener('abort', () => {
      const error = new Error('Upload cancelled');
      if (onError) {
        onError(error);
      }
      reject(error);
    });

    // Start upload
    xhr.open('POST', url);
    
    // Set headers
    Object.entries(headers).forEach(([key, value]) => {
      xhr.setRequestHeader(key, value);
    });

    xhr.send(formData);

    // Return abort function
    return () => xhr.abort();
  });
}

/**
 * Upload multiple files with progress
 */
export async function uploadMultipleFiles(
  files,
  url,
  options = {}
) {
  const {
    onFileProgress,
    onFileSuccess,
    onFileError,
    onAllComplete,
    headers = {},
    fieldName = 'files',
  } = options;

  const results = [];
  const errors = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const formData = new FormData();
    formData.append(fieldName, file);

    try {
      const result = await uploadFileWithProgress(file, url, {
        onProgress: (progress) => {
          if (onFileProgress) {
            onFileProgress(file, progress, i);
          }
        },
        headers,
        fieldName,
      });

      results.push({ file, result, index: i });
      if (onFileSuccess) {
        onFileSuccess(file, result, i);
      }
    } catch (error) {
      errors.push({ file, error, index: i });
      if (onFileError) {
        onFileError(file, error, i);
      }
    }
  }

  if (onAllComplete) {
    onAllComplete(results, errors);
  }

  return { results, errors };
}

/**
 * Validate file before upload
 */
export function validateFileBeforeUpload(file, options = {}) {
  const {
    maxSize = 10 * 1024 * 1024, // 10MB
    allowedTypes = [],
    allowedExtensions = [],
  } = options;

  // Check file size
  if (file.size > maxSize) {
    return {
      valid: false,
      error: `File size exceeds maximum of ${(maxSize / 1024 / 1024).toFixed(1)}MB`,
    };
  }

  // Check file type
  if (allowedTypes.length > 0 && !allowedTypes.includes(file.type)) {
    return {
      valid: false,
      error: `File type ${file.type} is not allowed`,
    };
  }

  // Check file extension
  if (allowedExtensions.length > 0) {
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (!extension || !allowedExtensions.includes(extension)) {
      return {
        valid: false,
        error: `File extension .${extension} is not allowed`,
      };
    }
  }

  return { valid: true };
}

