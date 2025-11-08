
import React, { useState, useCallback } from 'react';
import { UploadIcon, CameraIcon } from './icons';

interface FileUploaderProps {
  onFileUpload: (file: File) => void;
  accept: string;
}

const FileUploader: React.FC<FileUploaderProps> = ({ onFileUpload, accept }) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      onFileUpload(event.target.files[0]);
    }
     // Reset the input value to allow re-uploading the same file
     event.target.value = '';
  };

  const handleUseCamera = () => {
    document.getElementById('camera-file')?.click();
  };

  const handleDragEnter = useCallback((e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      onFileUpload(e.dataTransfer.files[0]);
    }
  }, [onFileUpload]);

  return (
    <div className="flex flex-col items-center justify-center w-full space-y-4">
      <label
        htmlFor="dropzone-file"
        className={`flex flex-col items-center justify-center w-full h-56 border-2 border-dashed rounded-lg cursor-pointer transition-colors duration-300
        ${isDragging ? 'border-indigo-400 bg-gray-700' : 'border-gray-600 bg-gray-800 hover:bg-gray-700'}`}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        <div className="flex flex-col items-center justify-center pt-5 pb-6">
          <UploadIcon className="w-10 h-10 mb-4 text-gray-400" />
          <p className="mb-2 text-sm text-gray-400">
            <span className="font-semibold">Click to upload</span> or drag and drop
          </p>
          <p className="text-xs text-gray-500">{accept.replace(/image\//g, '').toUpperCase()}</p>
        </div>
        <input id="dropzone-file" type="file" className="hidden" onChange={handleFileChange} accept={accept} />
      </label>

      {accept.startsWith("image/") && (
        <>
            <div className="flex items-center w-full">
                <hr className="w-full border-gray-600" />
                <span className="px-4 font-medium text-gray-400">OR</span>
                <hr className="w-full border-gray-600" />
            </div>

            <button
                type="button"
                onClick={handleUseCamera}
                className="flex items-center justify-center w-full px-6 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors duration-200 font-semibold shadow-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-indigo-500"
            >
                <CameraIcon className="w-6 h-6 mr-3" />
                Use Camera
            </button>
            <input id="camera-file" type="file" className="hidden" onChange={handleFileChange} accept="image/*" capture="environment" />
        </>
      )}
    </div>
  );
};

export default FileUploader;
