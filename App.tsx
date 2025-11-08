

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { CurrentView, PhotoTourState, GroundingSource, ChatMessage, VeoStatus } from './types';
import FileUploader from './components/FileUploader';
import Loader from './components/Loader';
import ResultView from './components/ResultView';
import * as geminiService from './services/geminiService';
import { 
  BackIcon, ChatIcon, EditIcon, ImageIcon, LiveIcon, MicIcon, SendIcon, StopIcon, ThinkingIcon, TourIcon, VideoIcon 
} from './components/icons';
import { GoogleGenAI, GenerateContentResponse, Chat, Modality, LiveServerMessage, Blob } from '@google/genai';
import { decode, encode, decodeAudioData } from './utils/audioUtils';

// --- Reusable UI Components ---

const BackButton = ({ onClick }: { onClick: () => void }) => (
  <button onClick={onClick} className="absolute top-4 left-4 flex items-center gap-2 px-4 py-2 bg-gray-700/50 hover:bg-gray-600/50 backdrop-blur-sm rounded-lg transition-colors">
    <BackIcon className="w-5 h-5" />
    <span>Dashboard</span>
  </button>
);

const FeaturePage = ({ title, children, onBack }: { title: string; children: React.ReactNode; onBack: () => void }) => (
    <div className="w-full max-w-4xl mx-auto animate-fade-in relative">
        <BackButton onClick={onBack} />
        <h1 className="text-4xl font-bold text-center text-white mb-8 pt-16">{title}</h1>
        {children}
    </div>
);

const FeatureCard = ({ icon, title, description, onClick }: { icon: React.ReactNode, title: string, description: string, onClick: () => void }) => (
    <div onClick={onClick} className="bg-gray-800/50 backdrop-blur-sm p-6 rounded-2xl shadow-lg hover:shadow-indigo-500/30 border border-gray-700 hover:border-indigo-500 transition-all duration-300 cursor-pointer flex flex-col items-center text-center transform hover:-translate-y-1">
        <div className="w-16 h-16 mb-4 text-indigo-400">{icon}</div>
        <h3 className="text-xl font-semibold text-white mb-2">{title}</h3>
        <p className="text-gray-400 text-sm">{description}</p>
    </div>
);


const App: React.FC = () => {
  const [view, setView] = useState<CurrentView>(CurrentView.DASHBOARD);
  
  // --- Photo Tour Guide State ---
  const [photoTourState, setPhotoTourState] = useState<PhotoTourState>(PhotoTourState.IDLE);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [landmarkName, setLandmarkName] = useState<string>('');
  const [landmarkHistory, setLandmarkHistory] = useState<string>('');
  const [sources, setSources] = useState<GroundingSource[]>([]);
  const [audioData, setAudioData] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // --- Chatbot State ---
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [useThinkingMode, setUseThinkingMode] = useState(false);
  const chatRef = useRef<Chat | null>(null);

  // --- Image Generator State ---
  const [imgGenPrompt, setImgGenPrompt] = useState('');
  const [imgGenAspectRatio, setImgGenAspectRatio] = useState('1:1');
  const [generatedImg, setGeneratedImg] = useState<string | null>(null);
  const [isImgGenLoading, setIsImgGenLoading] = useState(false);

  // --- Image Editor State ---
  const [imgEditFile, setImgEditFile] = useState<File | null>(null);
  const [imgEditPrompt, setImgEditPrompt] = useState('');
  const [editedImg, setEditedImg] = useState<string | null>(null);
  const [isImgEditLoading, setIsImgEditLoading] = useState(false);

  // --- Veo Generator State ---
  const [veoPrompt, setVeoPrompt] = useState('');
  const [veoAspectRatio, setVeoAspectRatio] = useState('16:9');
  const [veoStatus, setVeoStatus] = useState<VeoStatus>(VeoStatus.IDLE);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [hasSelectedKey, setHasSelectedKey] = useState(false);

  // --- Live Chat State ---
  const [isLiveSessionActive, setIsLiveSessionActive] = useState(false);
  const [liveTranscription, setLiveTranscription] = useState<{user: string, model: string}[]>([]);
  const currentUserTranscription = useRef('');
  const currentModelTranscription = useRef('');
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  
  const resetAll = () => {
    setError(null);
    setPhotoTourState(PhotoTourState.IDLE);
    setUploadedImage(null);
    // ... reset all other states
    setView(CurrentView.DASHBOARD);
  };

  // --- Photo Tour Guide Logic ---
  const handlePhotoUpload = useCallback(async (file: File) => {
    setError(null);
    const imageUrl = URL.createObjectURL(file);
    setUploadedImage(imageUrl);
    
    try {
      setPhotoTourState(PhotoTourState.ANALYZING);
      const recognizedName = await geminiService.recognizeLandmark(file);
      setLandmarkName(recognizedName);

      setPhotoTourState(PhotoTourState.FETCHING_HISTORY);
      const historyResult = await geminiService.fetchLandmarkHistory(recognizedName);
      setLandmarkHistory(historyResult.history);
      setSources(historyResult.sources);

      setPhotoTourState(PhotoTourState.GENERATING_AUDIO);
      const audio = await geminiService.generateSpeech(historyResult.history);
      setAudioData(audio);

      setPhotoTourState(PhotoTourState.RESULT);

    } catch (e) {
      console.error(e);
      const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred.';
      setError(`Processing failed: ${errorMessage}`);
      setPhotoTourState(PhotoTourState.IDLE);
      if (uploadedImage) {
        URL.revokeObjectURL(uploadedImage);
        setUploadedImage(null);
      }
    }
  }, [uploadedImage]);
    
  const handlePhotoTourReset = () => {
    setPhotoTourState(PhotoTourState.IDLE);
    if(uploadedImage) URL.revokeObjectURL(uploadedImage);
    setUploadedImage(null);
    setLandmarkName('');
    setLandmarkHistory('');
    setSources([]);
    setAudioData(null);
    setError(null);
    setView(CurrentView.DASHBOARD);
  };
  
  // --- Chatbot Logic ---
  const handleChatSend = async () => {
    if (!chatInput.trim() || isChatLoading) return;
    const userMessage: ChatMessage = { role: 'user', content: chatInput };
    setChatMessages(prev => [...prev, userMessage]);
    setChatInput('');
    setIsChatLoading(true);

    try {
        if (!chatRef.current) {
            chatRef.current = geminiService.createChat(useThinkingMode);
        }
        const response = await chatRef.current.sendMessage({ message: userMessage.content });
        const modelMessage: ChatMessage = { role: 'model', content: response.text };
        setChatMessages(prev => [...prev, modelMessage]);
    } catch (e) {
        const errorMsg = e instanceof Error ? e.message : 'An error occurred.';
        const errorMessage: ChatMessage = { role: 'model', content: `Error: ${errorMsg}` };
        setChatMessages(prev => [...prev, errorMessage]);
    } finally {
        setIsChatLoading(false);
    }
  };

  useEffect(() => {
    chatRef.current = null; // Reset chat session when mode changes
  }, [useThinkingMode]);

  // --- Image Generator Logic ---
  const handleImageGenerate = async () => {
    if (!imgGenPrompt.trim() || isImgGenLoading) return;
    setIsImgGenLoading(true);
    setGeneratedImg(null);
    setError(null);
    try {
      const base64Image = await geminiService.generateImage(imgGenPrompt, imgGenAspectRatio as "1:1" | "16:9" | "9:16" | "4:3" | "3:4");
      setGeneratedImg(`data:image/jpeg;base64,${base64Image}`);
    } catch (e) {
        console.error(e);
        const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred.';
        setError(`Image generation failed: ${errorMessage}`);
    } finally {
        setIsImgGenLoading(false);
    }
  };

  // --- Image Editor Logic ---
  const handleImageEdit = async () => {
    if (!imgEditFile || !imgEditPrompt.trim() || isImgEditLoading) return;
    setIsImgEditLoading(true);
    setEditedImg(null);
    setError(null);
    try {
        const result = await geminiService.editImage(imgEditFile, imgEditPrompt);
        setEditedImg(`data:image/png;base64,${result}`);
    } catch(e) {
        console.error(e);
        const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred.';
        setError(`Image editing failed: ${errorMessage}`);
    } finally {
        setIsImgEditLoading(false);
    }
  };

  // --- Veo Generator Logic ---
  const checkApiKey = useCallback(async () => {
    const hasKey = await window.aistudio.hasSelectedApiKey();
    setHasSelectedKey(hasKey);
    return hasKey;
  }, []);

  useEffect(() => {
    if (view === CurrentView.VIDEO_GENERATOR) {
      checkApiKey();
    }
  }, [view, checkApiKey]);

  const handleVideoGenerate = async () => {
    if (!veoPrompt.trim() || veoStatus !== VeoStatus.IDLE) return;
    
    if (!(await checkApiKey())) {
      await window.aistudio.openSelectKey();
      // Assume success after dialog opens to avoid race conditions
      setHasSelectedKey(true);
      return; 
    }

    setVeoStatus(VeoStatus.GENERATING);
    setGeneratedVideoUrl(null);
    setError(null);
    try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        let operation = await geminiService.generateVideo(ai, veoPrompt, veoAspectRatio as '16:9' | '9:16');
        setVeoStatus(VeoStatus.POLLING);
        while (operation && !operation.done) {
            await new Promise(resolve => setTimeout(resolve, 10000));
            operation = await geminiService.pollVideoOperation(ai, operation);
        }

        if (operation?.response) {
            const downloadLink = operation.response.generatedVideos?.[0]?.video?.uri;
            if (downloadLink) {
              const videoResponse = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
              const videoBlob = await videoResponse.blob();
              setGeneratedVideoUrl(URL.createObjectURL(videoBlob));
            } else {
              throw new Error("Video URI not found in response.");
            }
        } else {
          throw new Error("Video generation operation failed.");
        }
        setVeoStatus(VeoStatus.DONE);
    } catch(e) {
        console.error(e);
        const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred.';
        setError(`Video generation failed: ${errorMessage}`);
        if (errorMessage.includes("Requested entity was not found")) {
            setError("API Key error. Please re-select your key.");
            setHasSelectedKey(false);
        }
        setVeoStatus(VeoStatus.IDLE);
    }
  };

  // --- Live Chat Logic ---
  const startLiveSession = async () => {
      if (isLiveSessionActive) return;

      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      if (!inputAudioContextRef.current) inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      if (!outputAudioContextRef.current) outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      let nextStartTime = 0;
      const sources = new Set<AudioBufferSourceNode>();

      try {
          mediaStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
          setIsLiveSessionActive(true);
          setLiveTranscription([]);
      
          sessionPromiseRef.current = ai.live.connect({
              model: 'gemini-2.5-flash-native-audio-preview-09-2025',
              callbacks: {
                  onopen: () => {
                      if (!inputAudioContextRef.current || !mediaStreamRef.current) return;
                      const source = inputAudioContextRef.current.createMediaStreamSource(mediaStreamRef.current);
                      scriptProcessorRef.current = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
                      scriptProcessorRef.current.onaudioprocess = (audioProcessingEvent) => {
                          const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                          const pcmBlob: Blob = {
                              data: encode(new Uint8Array(new Int16Array(inputData.map(x => x * 32768)).buffer)),
                              mimeType: 'audio/pcm;rate=16000',
                          };
                          sessionPromiseRef.current?.then((session) => {
                              session.sendRealtimeInput({ media: pcmBlob });
                          });
                      };
                      source.connect(scriptProcessorRef.current);
                      scriptProcessorRef.current.connect(inputAudioContextRef.current.destination);
                  },
                  onmessage: async (message: LiveServerMessage) => {
                      // Handle transcription
                      if (message.serverContent?.inputTranscription) {
                        currentUserTranscription.current += message.serverContent.inputTranscription.text;
                      }
                      if (message.serverContent?.outputTranscription) {
                        currentModelTranscription.current += message.serverContent.outputTranscription.text;
                      }
                      if (message.serverContent?.turnComplete) {
                          const fullInput = currentUserTranscription.current;
                          const fullOutput = currentModelTranscription.current;
                          setLiveTranscription(prev => [...prev, { user: fullInput, model: fullOutput }]);
                          currentUserTranscription.current = '';
                          currentModelTranscription.current = '';
                      }

                      // Handle audio playback
                      const audioData = message.serverContent?.modelTurn?.parts[0]?.inlineData.data;
                      if (audioData && outputAudioContextRef.current) {
                          nextStartTime = Math.max(nextStartTime, outputAudioContextRef.current.currentTime);
                          const audioBuffer = await decodeAudioData(decode(audioData), outputAudioContextRef.current, 24000, 1);
                          const sourceNode = outputAudioContextRef.current.createBufferSource();
                          sourceNode.buffer = audioBuffer;
                          sourceNode.connect(outputAudioContextRef.current.destination);
                          sourceNode.addEventListener('ended', () => sources.delete(sourceNode));
                          sourceNode.start(nextStartTime);
                          nextStartTime += audioBuffer.duration;
                          sources.add(sourceNode);
                      }
                      if (message.serverContent?.interrupted) {
                          sources.forEach(s => s.stop());
                          sources.clear();
                          nextStartTime = 0;
                      }
                  },
                  onerror: (e: ErrorEvent) => {
                      console.error('Live session error:', e);
                      setError('Live session error. Please try again.');
                      stopLiveSession();
                  },
                  onclose: (e: CloseEvent) => {
                      stopLiveSession();
                  },
              },
              config: {
                  responseModalities: [Modality.AUDIO],
                  inputAudioTranscription: {},
                  outputAudioTranscription: {},
                  speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
              },
          });
      } catch(e) {
        console.error("Failed to start live session", e);
        setError("Could not access microphone.");
        setIsLiveSessionActive(false);
      }
  };

  const stopLiveSession = useCallback(() => {
    sessionPromiseRef.current?.then(session => session.close());
    sessionPromiseRef.current = null;
    mediaStreamRef.current?.getTracks().forEach(track => track.stop());
    scriptProcessorRef.current?.disconnect();
    inputAudioContextRef.current?.close().then(() => inputAudioContextRef.current = null);
    outputAudioContextRef.current?.close().then(() => outputAudioContextRef.current = null);
    setIsLiveSessionActive(false);
  }, []);

  useEffect(() => {
      return () => {
          if (isLiveSessionActive) {
              stopLiveSession();
          }
      };
  }, [isLiveSessionActive, stopLiveSession]);

  // --- Render Functions ---
  const renderDashboard = () => (
    <div className="w-full max-w-4xl mx-auto">
        <h1 className="text-4xl md:text-5xl font-bold text-center text-white mb-2">
            AI Creative Suite
        </h1>
        <p className="text-center text-lg text-gray-300 mb-8">
            Explore the power of Gemini. Choose a tool to get started.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <FeatureCard icon={<TourIcon/>} title="Photo Tour Guide" description="Identify a landmark from a photo and get a narrated history." onClick={() => setView(CurrentView.PHOTO_TOUR)} />
            <FeatureCard icon={<ChatIcon/>} title="Chatbot" description="Have a conversation, ask questions, and get instant answers." onClick={() => setView(CurrentView.CHATBOT)} />
            <FeatureCard icon={<ImageIcon/>} title="Image Generation" description="Create stunning visuals from a simple text description." onClick={() => setView(CurrentView.IMAGE_GENERATOR)} />
            <FeatureCard icon={<EditIcon/>} title="Image Editor" description="Edit your photos with text commands to add or remove objects." onClick={() => setView(CurrentView.IMAGE_EDITOR)} />
            <FeatureCard icon={<VideoIcon/>} title="Video Generation" description="Bring your ideas to life by generating short video clips from text." onClick={() => setView(CurrentView.VIDEO_GENERATOR)} />
            <FeatureCard icon={<LiveIcon/>} title="Live Conversation" description="Speak directly with an AI in a real-time, natural conversation." onClick={() => setView(CurrentView.LIVE_CHAT)} />
        </div>
    </div>
  );

  const renderPhotoTourGuide = () => {
    switch (photoTourState) {
        case PhotoTourState.IDLE: return (
          <FeaturePage title="Photo Tour Guide" onBack={resetAll}>
            <p className="text-center text-lg text-gray-300 mb-8">Upload a photo of a landmark and get an AI-narrated history lesson.</p>
            {error && <div className="bg-red-900 border border-red-700 text-red-200 px-4 py-3 rounded-lg relative mb-6 text-center" role="alert">{error}</div>}
            <FileUploader onFileUpload={handlePhotoUpload} accept="image/png, image/jpeg, image/webp" />
          </FeaturePage>
        );
        case PhotoTourState.ANALYZING:
        case PhotoTourState.FETCHING_HISTORY:
        case PhotoTourState.GENERATING_AUDIO:
            return <Loader state={photoTourState} />;
        case PhotoTourState.RESULT:
            if (uploadedImage && landmarkHistory && audioData) {
                return <ResultView imageSrc={uploadedImage} landmarkName={landmarkName} historyText={landmarkHistory} audioData={audioData} sources={sources} onReset={handlePhotoTourReset} />;
            }
            handlePhotoTourReset(); return null;
        default: return null;
    }
  };

  const renderChatbot = () => (
    <FeaturePage title="Chatbot" onBack={resetAll}>
      <div className="bg-gray-800/50 rounded-2xl shadow-xl flex flex-col h-[70vh]">
        <div className="flex-grow p-4 space-y-4 overflow-y-auto custom-scrollbar">
          {chatMessages.map((msg, index) => (
            <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-lg px-4 py-2 rounded-xl ${msg.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-gray-700 text-gray-200'}`}>
                {msg.content}
              </div>
            </div>
          ))}
          {isChatLoading && <div className="flex justify-start"><div className="px-4 py-2 rounded-xl bg-gray-700 text-gray-200">...</div></div>}
        </div>
        <div className="p-4 border-t border-gray-700">
           <div className="flex items-center space-x-2 mb-2">
                <input type="checkbox" id="thinking-mode" checked={useThinkingMode} onChange={(e) => setUseThinkingMode(e.target.checked)} className="form-checkbox h-5 w-5 text-indigo-600 bg-gray-700 border-gray-600 rounded focus:ring-indigo-500" />
                <label htmlFor="thinking-mode" className="flex items-center text-sm text-gray-300">
                    <ThinkingIcon className="w-5 h-5 mr-1 text-indigo-400" /> Advanced Thinking Mode (Slower, more complex tasks)
                </label>
            </div>
          <div className="flex items-center gap-4">
            <input type="text" value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyPress={(e) => e.key === 'Enter' && handleChatSend()} placeholder="Type your message..." className="w-full bg-gray-700 text-white placeholder-gray-400 border border-gray-600 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            <button onClick={handleChatSend} disabled={isChatLoading} className="p-3 bg-indigo-600 rounded-full text-white hover:bg-indigo-500 disabled:bg-gray-500 transition-colors">
              <SendIcon className="w-6 h-6" />
            </button>
          </div>
        </div>
      </div>
    </FeaturePage>
  );

  const renderImageGenerator = () => (
    <FeaturePage title="Image Generation" onBack={resetAll}>
        {error && <div className="bg-red-900 border border-red-700 text-red-200 px-4 py-3 rounded-lg relative mb-6 text-center" role="alert">{error}</div>}
        <div className="space-y-4">
            <textarea value={imgGenPrompt} onChange={e => setImgGenPrompt(e.target.value)} placeholder="e.g., A photo of an astronaut riding a horse on Mars" className="w-full h-24 bg-gray-700 text-white placeholder-gray-400 border border-gray-600 rounded-lg p-4 focus:outline-none focus:ring-2 focus:ring-indigo-500"></textarea>
            <div className="flex items-center gap-4">
                <label className="text-gray-300">Aspect Ratio:</label>
                <select value={imgGenAspectRatio} onChange={e => setImgGenAspectRatio(e.target.value)} className="bg-gray-700 text-white border border-gray-600 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                    <option value="1:1">Square (1:1)</option>
                    <option value="16:9">Landscape (16:9)</option>
                    <option value="9:16">Portrait (9:16)</option>
                    <option value="4:3">Standard (4:3)</option>
                    <option value="3:4">Tall (3:4)</option>
                </select>
                <button onClick={handleImageGenerate} disabled={isImgGenLoading} className="ml-auto px-6 py-2 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-500 disabled:bg-gray-500 transition-colors">Generate</button>
            </div>
        </div>
        <div className="mt-8 flex justify-center items-center h-96 bg-gray-800/50 rounded-lg">
            {isImgGenLoading ? <Loader message="Generating your masterpiece..." /> : generatedImg ? <img src={generatedImg} alt="Generated" className="max-h-full max-w-full object-contain rounded-lg" /> : <p className="text-gray-400">Your generated image will appear here</p>}
        </div>
    </FeaturePage>
  );

  const renderImageEditor = () => (
    <FeaturePage title="Image Editor" onBack={resetAll}>
        {error && <div className="bg-red-900 border border-red-700 text-red-200 px-4 py-3 rounded-lg relative mb-6 text-center" role="alert">{error}</div>}
        <div className="grid md:grid-cols-2 gap-8">
            <div>
                <h3 className="text-lg font-semibold mb-2">1. Upload your Image</h3>
                <FileUploader onFileUpload={setImgEditFile} accept="image/png, image/jpeg, image/webp" />
            </div>
            <div>
                 <h3 className="text-lg font-semibold mb-2">2. Describe your edit</h3>
                 <div className="space-y-4">
                    <textarea value={imgEditPrompt} onChange={e => setImgEditPrompt(e.target.value)} placeholder="e.g., Add a party hat on the cat" className="w-full h-24 bg-gray-700 text-white placeholder-gray-400 border border-gray-600 rounded-lg p-4 focus:outline-none focus:ring-2 focus:ring-indigo-500"></textarea>
                    <button onClick={handleImageEdit} disabled={isImgEditLoading || !imgEditFile} className="w-full px-6 py-3 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-500 disabled:bg-gray-500 transition-colors">Apply Edit</button>
                 </div>
            </div>
        </div>
        <div className="mt-8 flex justify-center items-center h-96 bg-gray-800/50 rounded-lg">
            {isImgEditLoading ? <Loader message="Applying your edit..." /> : editedImg ? <img src={editedImg} alt="Edited" className="max-h-full max-w-full object-contain rounded-lg" /> : <p className="text-gray-400">Your edited image will appear here</p>}
        </div>
    </FeaturePage>
  );

  const renderVeoGenerator = () => (
    <FeaturePage title="Video Generation" onBack={resetAll}>
      {error && <div className="bg-red-900 border border-red-700 text-red-200 px-4 py-3 rounded-lg relative mb-6 text-center" role="alert">{error}</div>}
      <div className="space-y-4">
        <textarea value={veoPrompt} onChange={e => setVeoPrompt(e.target.value)} placeholder="e.g., A majestic lion roaring on a cliff at sunrise" className="w-full h-24 bg-gray-700 text-white placeholder-gray-400 border border-gray-600 rounded-lg p-4 focus:outline-none focus:ring-2 focus:ring-indigo-500"></textarea>
        <div className="flex items-center gap-4">
          <label className="text-gray-300">Aspect Ratio:</label>
          <select value={veoAspectRatio} onChange={e => setVeoAspectRatio(e.target.value)} className="bg-gray-700 text-white border border-gray-600 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500">
            <option value="16:9">Landscape (16:9)</option>
            <option value="9:16">Portrait (9:16)</option>
          </select>
          {hasSelectedKey ? 
            <button onClick={handleVideoGenerate} disabled={veoStatus !== VeoStatus.IDLE} className="ml-auto px-6 py-2 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-500 disabled:bg-gray-500 transition-colors">Generate</button>
            :
            <button onClick={() => window.aistudio.openSelectKey().then(() => setHasSelectedKey(true))} className="ml-auto px-6 py-2 bg-amber-600 text-white font-semibold rounded-lg hover:bg-amber-500 transition-colors">Select API Key</button>
          }
        </div>
        {!hasSelectedKey && <p className="text-amber-400 text-sm text-center mt-2">Video generation requires an API key. Please select one to proceed. <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noopener noreferrer" className="underline">Billing info</a>.</p>}
      </div>
      <div className="mt-8 flex justify-center items-center min-h-96 bg-gray-800/50 rounded-lg">
        {veoStatus === VeoStatus.GENERATING || veoStatus === VeoStatus.POLLING ? <Loader message="Generating video... This can take a few minutes." /> : generatedVideoUrl ? <video src={generatedVideoUrl} controls autoPlay loop className="max-h-full max-w-full object-contain rounded-lg" /> : <p className="text-gray-400">Your generated video will appear here</p>}
      </div>
    </FeaturePage>
  );

  const renderLiveChat = () => (
    <FeaturePage title="Live Conversation" onBack={resetAll}>
        <div className="bg-gray-800/50 rounded-2xl shadow-xl flex flex-col h-[70vh]">
            <div className="flex-grow p-4 space-y-4 overflow-y-auto custom-scrollbar">
                {liveTranscription.map((turn, index) => (
                    <div key={index} className="space-y-2">
                        <p><strong className="text-indigo-400">You:</strong> {turn.user}</p>
                        <p><strong className="text-teal-400">AI:</strong> {turn.model}</p>
                    </div>
                ))}
            </div>
            <div className="p-4 border-t border-gray-700 flex justify-center">
                {!isLiveSessionActive ? (
                    <button onClick={startLiveSession} className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-500 transition-colors">
                        <MicIcon className="w-6 h-6" /> Start Conversation
                    </button>
                ) : (
                    <button onClick={stopLiveSession} className="flex items-center gap-2 px-6 py-3 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-500 transition-colors">
                        <StopIcon className="w-6 h-6" /> Stop Conversation
                    </button>
                )}
            </div>
             {isLiveSessionActive && 
                <div className="text-center pb-4 text-sm text-gray-400 animate-pulse">
                  Listening...
                </div>
              }
        </div>
    </FeaturePage>
  );

  const renderContent = () => {
    switch (view) {
      case CurrentView.DASHBOARD: return renderDashboard();
      case CurrentView.PHOTO_TOUR: return renderPhotoTourGuide();
      case CurrentView.CHATBOT: return renderChatbot();
      case CurrentView.IMAGE_GENERATOR: return renderImageGenerator();
      case CurrentView.IMAGE_EDITOR: return renderImageEditor();
      case CurrentView.VIDEO_GENERATOR: return renderVeoGenerator();
      case CurrentView.LIVE_CHAT: return renderLiveChat();
      default: return renderDashboard();
    }
  };

  return (
    <main className="min-h-screen w-full bg-gray-900 bg-grid-white/[0.05] relative flex items-center justify-center p-4">
       <div className="absolute pointer-events-none inset-0 flex items-center justify-center bg-gray-900 [mask-image:radial-gradient(ellipse_at_center,transparent_20%,black)]"></div>
      <div className="relative z-10 w-full h-full flex items-center justify-center">
        {renderContent()}
      </div>
      {/* Fix: Removed non-standard "jsx" prop from style tag. */}
       <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 8px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #4a5568;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #718096;
        }
        .animate-fade-in {
            animation: fadeIn 0.5s ease-in-out;
        }
        @keyframes fadeIn {
            from { opacity: 0; transform: scale(0.98); }
            to { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </main>
  );
};

export default App;