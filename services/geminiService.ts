

import { GoogleGenAI, Modality, Chat, GenerateContentResponse, Part } from '@google/genai';
import { GroundingSource } from '../types';

if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable not set");
}

const fileToGenerativePart = async (file: File): Promise<Part> => {
    const base64EncodedDataPromise = new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result.split(',')[1]);
        } else {
            reject(new Error("Failed to read file as data URL."));
        }
      };
      reader.onerror = (error) => reject(error);
      reader.readAsDataURL(file);
    });
    return {
      inlineData: { data: await base64EncodedDataPromise, mimeType: file.type },
    };
};

// --- Photo Tour Guide Services ---

export const recognizeLandmark = async (file: File) => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    try {
        const imagePart = await fileToGenerativePart(file);
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: {
                parts: [
                    imagePart,
                    { text: "Identify the landmark and its city/country in this image. Respond with only the name of the landmark, city, and country. For example: 'Eiffel Tower, Paris, France'." }
                ]
            }
        });
        return response.text.trim();
    } catch (error) {
        console.error("Error recognizing landmark:", error);
        throw new Error("Could not identify the landmark in the photo.");
    }
};


export const fetchLandmarkHistory = async (landmarkName: string): Promise<{ history: string, sources: GroundingSource[] }> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: `Generate a concise, engaging historical summary of ${landmarkName}, suitable for a short audio tour clip. Focus on interesting facts and key historical events. Ensure the summary is well-structured and easy to follow for a general audience.`,
            config: {
              tools: [{googleSearch: {}}],
            },
         });
        
         const history = response.text;
         const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
         const sources: GroundingSource[] = rawChunks
            .filter(chunk => chunk.web && chunk.web.uri && chunk.web.title)
            .map(chunk => ({
                uri: chunk.web.uri,
                title: chunk.web.title,
            }));

        return { history, sources };
    } catch (error) {
        console.error("Error fetching landmark history:", error);
        throw new Error("Could not fetch history for the landmark.");
    }
};

export const generateSpeech = async (text: string): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash-preview-tts",
            contents: [{ parts: [{ text: `Read this passage in a clear, engaging, and slightly enthusiastic tone, as if you are a tour guide: "${text}"` }] }],
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: 'Kore' },
                  },
              },
            },
          });
        
        const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!audioData) {
            throw new Error("No audio data returned from API.");
        }
        return audioData;
    } catch (error) {
        console.error("Error generating speech:", error);
        throw new Error("Could not generate audio for the history text.");
    }
};

// --- Chatbot Service ---
export const createChat = (useThinkingMode: boolean): Chat => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const modelConfig = useThinkingMode 
        ? { model: 'gemini-2.5-pro', config: { thinkingConfig: { thinkingBudget: 32768 } } }
        // Fix: Updated model name to 'gemini-flash-lite-latest' to align with documentation for gemini lite.
        : { model: 'gemini-flash-lite-latest' };

    return ai.chats.create(modelConfig);
};

// --- Image Generation Service ---
export const generateImage = async (prompt: string, aspectRatio: "1:1" | "16:9" | "9:16" | "4:3" | "3:4"): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateImages({
        model: 'imagen-4.0-generate-001',
        prompt: prompt,
        config: {
          numberOfImages: 1,
          outputMimeType: 'image/jpeg',
          aspectRatio: aspectRatio,
        },
    });

    const base64ImageBytes = response.generatedImages[0].image.imageBytes;
    if (!base64ImageBytes) {
        throw new Error("No image data returned from API.");
    }
    return base64ImageBytes;
};

// --- Image Editing Service ---
export const editImage = async (imageFile: File, prompt: string): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const imagePart = await fileToGenerativePart(imageFile);
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [ imagePart, { text: prompt } ],
        },
        config: {
            responseModalities: [Modality.IMAGE],
        },
      });
      const inlineData = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData;
      if (!inlineData?.data) {
        throw new Error("No edited image data returned from API.");
      }
      return inlineData.data;
};

// --- Video Generation Service ---
export const generateVideo = async (ai: GoogleGenAI, prompt: string, aspectRatio: '16:9' | '9:16') => {
    return await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        prompt: prompt,
        config: {
          numberOfVideos: 1,
          resolution: '720p',
          aspectRatio: aspectRatio
        }
      });
};

export const pollVideoOperation = async (ai: GoogleGenAI, operation: any) => {
    return await ai.operations.getVideosOperation({ operation: operation });
};