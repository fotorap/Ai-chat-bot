

import React from 'react';
import { GroundingSource } from '../types';
import useAudioPlayer from '../hooks/useAudioPlayer';
import { PlayIcon, PauseIcon, RedoIcon, LinkIcon, BackIcon } from './icons';

interface ResultViewProps {
  imageSrc: string;
  landmarkName: string;
  historyText: string;
  audioData: string;
  sources: GroundingSource[];
  onReset: () => void;
}

const ResultView: React.FC<ResultViewProps> = ({
  imageSrc,
  landmarkName,
  historyText,
  audioData,
  sources,
  onReset,
}) => {
  const { isPlaying, togglePlayPause, progress } = useAudioPlayer(audioData);

  return (
    <div className="w-full max-w-4xl mx-auto bg-gray-800/50 backdrop-blur-sm rounded-2xl shadow-2xl overflow-hidden animate-fade-in">
      <div className="grid md:grid-cols-2">
        <div className="relative group">
          <img src={imageSrc} alt={landmarkName} className="w-full h-full object-cover min-h-[300px] md:h-full" />
           <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
           <div className="absolute bottom-0 left-0 p-6">
                <h2 className="text-3xl font-bold text-white shadow-lg">{landmarkName}</h2>
            </div>
        </div>
        <div className="flex flex-col p-6 md:p-8">
          <div className="flex-grow overflow-y-auto max-h-[calc(100vh-250px)] md:max-h-[400px] pr-2 custom-scrollbar">
            <h3 className="text-xl font-semibold text-indigo-300 mb-3">A Glimpse into History</h3>
            <p className="text-gray-200 whitespace-pre-wrap leading-relaxed">{historyText}</p>
            
            {sources.length > 0 && (
                <div className="mt-6">
                    <h4 className="text-lg font-semibold text-indigo-300 mb-2">Sources</h4>
                    <ul className="space-y-2">
                        {sources.map((source, index) => (
                            <li key={index} className="flex items-start">
                                <LinkIcon className="w-4 h-4 text-gray-400 mt-1 mr-2 flex-shrink-0" />
                                <a href={source.uri} target="_blank" rel="noopener noreferrer" className="text-sm text-gray-400 hover:text-indigo-400 transition-colors break-all">
                                    {source.title}
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
          </div>
          
          <div className="mt-auto pt-6 flex flex-col sm:flex-row items-center gap-4">
            <button
              onClick={togglePlayPause}
              className="flex-shrink-0 w-16 h-16 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center transition-all duration-200 shadow-lg focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-indigo-500"
              aria-label={isPlaying ? 'Pause narration' : 'Play narration'}
            >
              {isPlaying ? <PauseIcon className="w-8 h-8"/> : <PlayIcon className="w-8 h-8 pl-1"/>}
            </button>
            <div className="w-full bg-gray-700 rounded-full h-2.5">
                <div className="bg-indigo-400 h-2.5 rounded-full" style={{ width: `${progress}%` }}></div>
            </div>
            <button
              onClick={onReset}
              className="flex items-center justify-center px-4 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded-lg transition-colors duration-200"
              aria-label="Back to Dashboard"
            >
              <BackIcon className="w-5 h-5 mr-2" />
              <span>Dashboard</span>
            </button>
          </div>
        </div>
      </div>
      {/* Fix: Removed non-standard "jsx" prop from style tag. */}
      <style>{`
        .animate-fade-in {
            animation: fadeIn 0.5s ease-in-out;
        }
        @keyframes fadeIn {
            from { opacity: 0; transform: scale(0.95); }
            to { opacity: 1; transform: scale(1); }
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 8px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #2d3748;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #4a5568;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #718096;
        }
      `}</style>
    </div>
  );
};

export default ResultView;