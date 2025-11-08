
import React from 'react';
import { PhotoTourState } from '../types';

interface LoaderProps {
  state?: PhotoTourState;
  message?: string;
}

const Loader: React.FC<LoaderProps> = ({ state, message }) => {
  const getMessage = () => {
    if (message) return message;
    switch (state) {
      case PhotoTourState.ANALYZING:
        return 'Analyzing your photo to identify the landmark...';
      case PhotoTourState.FETCHING_HISTORY:
        return 'Researching the landmark\'s history...';
      case PhotoTourState.GENERATING_AUDIO:
        return 'Generating your narrated audio clip...';
      default:
        return 'Processing...';
    }
  };

  return (
    <div className="flex flex-col items-center justify-center text-center p-8">
      <div className="w-16 h-16 border-4 border-dashed rounded-full animate-spin border-indigo-400"></div>
      <p className="mt-4 text-lg text-gray-300">{getMessage()}</p>
    </div>
  );
};

export default Loader;
