
import { useState, useEffect, useRef, useCallback } from 'react';
import { decodeAudioData, decode } from '../utils/audioUtils';

const useAudioPlayer = (base64Audio: string) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const progressIntervalRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const pausedTimeRef = useRef<number>(0);


  useEffect(() => {
    // Initialize AudioContext
    if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }

    // Decode audio data when component mounts or base64Audio changes
    let isMounted = true;
    const setupAudio = async () => {
      if (base64Audio && audioContextRef.current) {
        try {
          const decodedBuffer = await decodeAudioData(
            decode(base64Audio),
            audioContextRef.current,
            24000,
            1
          );
          if (isMounted) {
            audioBufferRef.current = decodedBuffer;
          }
        } catch (error) {
          console.error("Failed to decode audio data", error);
        }
      }
    };
    setupAudio();

    return () => {
      isMounted = false;
      // Cleanup on unmount
      if (sourceRef.current) {
        sourceRef.current.stop();
      }
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
      if(audioContextRef.current && audioContextRef.current.state !== 'closed') {
         // audioContextRef.current.close();
      }
    };
  }, [base64Audio]);


  const updateProgress = useCallback(() => {
    if (isPlaying && audioContextRef.current && audioBufferRef.current) {
      const elapsedTime = audioContextRef.current.currentTime - startTimeRef.current;
      const totalDuration = audioBufferRef.current.duration;
      const currentProgress = (elapsedTime / totalDuration) * 100;
      setProgress(Math.min(currentProgress, 100));
    }
  }, [isPlaying]);

  const play = useCallback(() => {
    if (!audioBufferRef.current || !audioContextRef.current) return;
    if (audioContextRef.current.state === 'suspended') {
        audioContextRef.current.resume();
    }
    
    sourceRef.current = audioContextRef.current.createBufferSource();
    sourceRef.current.buffer = audioBufferRef.current;
    sourceRef.current.connect(audioContextRef.current.destination);

    const offset = pausedTimeRef.current;
    sourceRef.current.start(0, offset);
    
    startTimeRef.current = audioContextRef.current.currentTime - offset;
    setIsPlaying(true);

    if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    progressIntervalRef.current = window.setInterval(updateProgress, 100);

    sourceRef.current.onended = () => {
        setIsPlaying(false);
        pausedTimeRef.current = 0;
        setProgress(0);
        if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    };
  }, [updateProgress]);


  const pause = useCallback(() => {
    if (sourceRef.current && audioContextRef.current) {
      sourceRef.current.stop();
      pausedTimeRef.current = audioContextRef.current.currentTime - startTimeRef.current;
      setIsPlaying(false);
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
    }
  }, []);

  const togglePlayPause = useCallback(() => {
    if (isPlaying) {
      pause();
    } else {
      play();
    }
  }, [isPlaying, pause, play]);

  return { isPlaying, togglePlayPause, progress };
};

export default useAudioPlayer;
